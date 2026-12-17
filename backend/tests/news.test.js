const fs = require('node:fs');
const path = require('node:path');
const env = require('../src/config/env');
const news = require('../src/services/news');
const sources = require('../src/services/newsSources');
const { api, auth, makeUser, clearDb, closeDb, pool } = require('./helpers');

// The two pages and the Gemini response were recorded on 2026-12-17 (see tests/fixtures).
// The robots.txt texts below are small synthetic examples: neither real site serves one today.
const fixture = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
const NTA = fixture('nta-home.html');
const NSP = fixture('nsp-home.html');
const GEMINI_SCHOLARSHIP = JSON.parse(fixture('gemini-scholarship.json'));

const reply = (status, body, type = 'text/html') => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => type },
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  json: async () => body,
});
const notFoundPage = () => reply(404, '<html><title>404 - File or directory not found.</title></html>');
const geminiOk = () => reply(200, GEMINI_SCHOLARSHIP, 'application/json');

// Routes every outbound request to a recorded fixture; `over` replaces any of them.
function mockWeb(over = {}) {
  const handlers = {
    'https://nta.ac.in/robots.txt': notFoundPage,
    'https://scholarships.gov.in/robots.txt': notFoundPage,
    'https://nta.ac.in/': () => reply(200, NTA),
    'https://scholarships.gov.in/': () => reply(200, NSP),
    gemini: () => reply(503, { error: { message: 'busy' } }),
    ...over,
  };
  const spy = jest.spyOn(global, 'fetch');
  spy.mockClear();
  return spy.mockImplementation(async (url, opts) => {
    const key = String(url).includes('generativelanguage') ? 'gemini' : String(url);
    if (!handlers[key]) throw new Error(`Unexpected request to ${url}`);
    return handlers[key](url, opts);
  });
}
const calls = (spy, needle) => spy.mock.calls.filter(([u]) => String(u).includes(needle));
const pageCalls = (spy, origin) => spy.mock.calls.filter(([u]) => String(u) === `${origin}/`);

beforeEach(() => {
  env.newsEnabled = true;
  sources.resetCaches();
});
afterEach(async () => {
  await clearDb();
  jest.restoreAllMocks();
  env.newsEnabled = false;
  env.geminiEnabled = false;
});
afterAll(closeDb);

describe('NTA page', () => {
  const items = sources.parseNta(NTA, 'https://nta.ac.in/');

  it('lists the notices newest first, with title, link and the date in the link', () => {
    expect(items.length).toBeGreaterThan(50);
    expect(items[0]).toEqual({
      title: expect.stringContaining('Advisory and Instructions on Updation of Aadhar Card'),
      url: 'https://nta.ac.in/Download/Notice/Notice_20261216132607.pdf',
      date: '2026-12-16',
    });
    expect(items.every((i) => i.title && i.url.startsWith('https://'))).toBe(true);
    expect(items.filter((i) => i.date).length).toBeGreaterThan(items.length * 0.9);
  });

  it('reads dates from either link style and never invents one', () => {
    expect(sources.dateFromUrl('/Download/Notice/Notice_20261119125453.pdf')).toBe('2026-11-19');
    expect(sources.dateFromUrl('http://cdnbbsr.s3waas.gov.in/s3abc/uploads/2026/10/202610161905649093.pdf')).toBe('2026-10-16');
    expect(sources.dateFromUrl('https://nta.ac.in/Download/Notice/Notice_99999999999999.pdf')).toBeNull();
    expect(sources.dateFromUrl('https://nta.ac.in/about')).toBeNull();
  });

  it('decodes entities, resolves relative links, and falls back to the home page without a link', () => {
    const html = `Latest @ NTA<marquee><p><content>Fees &amp; dates&nbsp;for  CUET&ndash;UG</content><a href="/Download/Notice/Notice_20260102030405.pdf">x</a></p>
      <p><content>No link here</content></p><p>not a notice</p></marquee>`;
    expect(sources.parseNta(html, 'https://nta.ac.in/')).toEqual([
      { title: 'Fees & dates for CUET–UG', url: 'https://nta.ac.in/Download/Notice/Notice_20260102030405.pdf', date: '2026-01-02' },
      { title: 'No link here', url: 'https://nta.ac.in/', date: null },
    ]);
  });

  it('returns nothing when the page layout changes', () => {
    expect(sources.parseNta('<html><body>Redesigned</body></html>', 'https://nta.ac.in/')).toEqual([]);
  });
});

describe('National Scholarship Portal page', () => {
  const items = sources.parseNsp(NSP, 'https://scholarships.gov.in/');

  it('lists the announcements with no date and a link to the announcements page', () => {
    expect(items.length).toBeGreaterThanOrEqual(8);
    expect(items[0].title).toMatch(/^The PM-USP/);
    expect(items.every((i) => i.date === null && i.url === 'https://scholarships.gov.in/student-announcements')).toBe(true);
    expect(items.every((i) => i.title.length <= 220 && !/<|&nbsp;/.test(i.title))).toBe(true);
  });

  it('returns nothing when the box is gone', () => {
    expect(sources.parseNsp('<html></html>', 'https://scholarships.gov.in/')).toEqual([]);
  });
});

describe('robots.txt', () => {
  it('uses the group for our name before the * group', () => {
    const own = sources.parseRobots('User-agent: *\nDisallow: /\n\nUser-agent: EduSaathi\nDisallow: /blocked');
    expect(sources.robotsAllows(own, '/blocked/page')).toBe(false);
    expect(sources.robotsAllows(own, '/open')).toBe(true);
  });

  it('applies the longest matching rule, with wildcards and end anchors', () => {
    const rules = sources.parseRobots('User-agent: *\nDisallow: /private/\nAllow: /private/open\nDisallow: /*.json$');
    expect(sources.robotsAllows(rules, '/private/x')).toBe(false);
    expect(sources.robotsAllows(rules, '/private/open')).toBe(true);
    expect(sources.robotsAllows(rules, '/data.json')).toBe(false);
    expect(sources.robotsAllows(rules, '/data.json.txt')).toBe(true);
  });

  it('allows everything when there are no rules', () => {
    expect(sources.robotsAllows(sources.parseRobots(''), '/anything')).toBe(true);
    expect(sources.robotsAllows(sources.parseRobots('User-agent: *\nDisallow:'), '/anything')).toBe(true);
  });
});

describe('summaries', () => {
  const items = [{ title: 'Registration for JEE (Main) 2027 is open until 30-11-2026' }, { title: 'Result declared' }];

  it('keeps a summary that only uses numbers from the headline', () => {
    const text = JSON.stringify([{ n: 1, en: 'JEE Main 2027 registration closes 30-11-2026.', hi: 'जेईई मेन 2027: पंजीकरण 30-11-2026 तक।' }]);
    expect(news.parseSummaries(text, items).get(items[0].title)).toMatchObject({ en: expect.any(String), hi: expect.any(String) });
  });

  it('drops a summary that invents a date or number, per language', () => {
    const text = JSON.stringify([
      { n: 1, en: 'Registration closes 5 December 2026.', hi: 'पंजीकरण 30-11-2026 तक खुला है।' },
      { n: 2, en: 'Result declared on 12-12-2026.', hi: 'परिणाम घोषित हो गया है।' },
    ]);
    const out = news.parseSummaries(text, items);
    expect(out.get(items[0].title)).toEqual({ en: null, hi: 'पंजीकरण 30-11-2026 तक खुला है।' });
    expect(out.get(items[1].title)).toEqual({ en: null, hi: 'परिणाम घोषित हो गया है।' });
  });

  it('catches Devanagari digits and ignores unknown items and broken output', () => {
    const text = JSON.stringify([{ n: 1, en: 'ok', hi: 'आवेदन ३१-१२-२०३१ तक' }, { n: 9, en: 'ghost', hi: 'ghost' }]);
    const out = news.parseSummaries(text, items);
    expect(out.get(items[0].title)).toEqual({ en: 'ok', hi: null });
    expect(out.size).toBe(1);
    expect(news.parseSummaries('not json', items).size).toBe(0);
    expect(news.parseSummaries('{"n":1}', items).size).toBe(0);
  });
});

describe('refreshing a category', () => {
  it('stores only the real items for the category, with source dates and links', async () => {
    const web = mockWeb();
    expect(await news.refreshCategory('jee')).toBeGreaterThan(0);

    const res = await api().get('/api/notifications/ai?category=jee');
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items) {
      expect(item.title).toMatch(/\bJEE\b/);
      expect(item.title).not.toMatch(/Hotel Management/);
      expect(item.source_url).toMatch(/^https:\/\/nta\.ac\.in\/Download\/Notice\/Notice_\d{14}\.pdf$/);
      expect(item.published_date).toBe(sources.dateFromUrl(item.source_url));
      expect(item).toMatchObject({ source_title: 'nta.ac.in', summary: null, summary_hi: null });
    }
    const dates = res.body.items.map((i) => i.published_date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(res.body).toMatchObject({ sources: [{ url: 'https://nta.ac.in/', title: 'nta.ac.in' }], refreshing: false, enabled: true });
    expect(res.body.fetchedAt).toBeTruthy();
    expect(calls(web, 'generativelanguage')).toHaveLength(0);
  });

  it('splits NTA notices between JEE, NEET and the rest', async () => {
    mockWeb();
    for (const c of ['jee', 'neet', 'nta']) await news.refreshCategory(c);
    const titles = async (c) => (await api().get(`/api/notifications/ai?category=${c}`)).body.items.map((i) => i.title);
    const [jee, neet, other] = [await titles('jee'), await titles('neet'), await titles('nta')];
    expect(neet.length).toBeGreaterThan(0);
    expect(neet.every((t) => /\bNEET\b/.test(t))).toBe(true);
    expect(other.some((t) => /CUET/.test(t))).toBe(true);
    expect(new Set([...jee, ...neet, ...other]).size).toBe(jee.length + neet.length + other.length);
  });

  it('keeps the other NTA exams tab free of JEE and NEET notices, but not NCHM JEE', () => {
    const all = sources.parseNta(NTA, 'https://nta.ac.in/').map((i) => i.title);
    const nchm = all.find((t) => /Hotel Management/.test(t));
    expect(nchm).toBeTruthy();
    expect(news.CATEGORIES.jee.match(nchm)).toBe(false);
    expect(news.CATEGORIES.nta.match(nchm)).toBe(true);
  });

  it('fetches each official page once for all the categories that use it', async () => {
    const web = mockWeb();
    await Promise.all(['jee', 'neet', 'nta'].map((c) => news.refreshCategory(c)));
    expect(pageCalls(web, 'https://nta.ac.in')).toHaveLength(1);
    expect(calls(web, 'nta.ac.in/robots.txt')).toHaveLength(1);
  });

  it('identifies itself with a user agent', async () => {
    const web = mockWeb();
    await news.refreshCategory('scholarship');
    expect(web.mock.calls[0][1].headers['User-Agent']).toMatch(/eduSaathi/);
  });

  it('adds English and Hindi summaries from Gemini to real items, without any search tool', async () => {
    env.geminiEnabled = true;
    const web = mockWeb({ gemini: geminiOk });
    await news.refreshCategory('scholarship');

    const res = await api().get('/api/notifications/ai?category=scholarship');
    expect(res.body.items).toHaveLength(8);
    expect(res.body.items[0].title).toMatch(/^The PM-USP/);
    expect(res.body.items[0]).toMatchObject({ summary: expect.stringContaining('31-12-2026'), summary_hi: expect.stringMatching(/[ऀ-ॿ]/), published_date: null });
    expect(res.body.items.every((i) => i.summary && i.summary_hi)).toBe(true);

    const [url, init] = calls(web, 'generativelanguage')[0];
    const body = JSON.parse(init.body);
    expect(url).toMatch(/models\/gemini-flash-latest:generateContent$/);
    expect(body.tools).toBeUndefined();
    expect(body.contents[0].parts[0].text).toContain('The PM-USP');
  });

  it('shows items without summaries when Gemini fails, and retries them next time', async () => {
    env.geminiEnabled = true;
    const web = mockWeb();
    await news.refreshCategory('scholarship');
    expect(calls(web, 'generativelanguage')).toHaveLength(3);
    let res = await api().get('/api/notifications/ai?category=scholarship');
    expect(res.body.items).toHaveLength(8);
    expect(res.body.items.every((i) => i.summary === null && i.summary_hi === null)).toBe(true);

    sources.resetCaches();
    mockWeb({ gemini: geminiOk });
    await news.refreshCategory('scholarship');
    res = await api().get('/api/notifications/ai?category=scholarship');
    expect(res.body.items.every((i) => i.summary && i.summary_hi)).toBe(true);
  });

  it('never stores a summary that invents a date', async () => {
    env.geminiEnabled = true;
    const text = JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ n, en: 'Closes on 14 January 2031.', hi: 'अंतिम तिथि 14-01-2031 है।' })));
    mockWeb({ gemini: () => reply(200, { candidates: [{ content: { parts: [{ text }] } }] }, 'application/json') });
    await news.refreshCategory('scholarship');
    const { rows } = await pool.query('SELECT summary, summary_hi FROM news_items');
    expect(rows).toHaveLength(8);
    expect(rows.every((r) => r.summary === null && r.summary_hi === null)).toBe(true);
  });

  it('retries a model that rejects the thinking setting, then a busy model', async () => {
    env.geminiEnabled = true;
    let n = 0;
    const web = mockWeb({
      gemini: () => {
        n += 1;
        if (n === 1) return reply(400, { error: { message: 'thinking budget is not supported' } });
        if (n === 2) return reply(503, { error: { message: 'busy' } });
        return geminiOk();
      },
    });
    await news.refreshCategory('scholarship');
    const configs = calls(web, 'generativelanguage').map(([, o]) => JSON.parse(o.body).generationConfig);
    expect(configs[0].thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(configs[1].thinkingConfig).toBeUndefined();
    const { rows } = await pool.query('SELECT summary FROM news_items WHERE summary IS NOT NULL');
    expect(rows).toHaveLength(8);
  });

  it('does not summarise items that already have a summary', async () => {
    env.geminiEnabled = true;
    const web = mockWeb({ gemini: geminiOk });
    await news.refreshCategory('scholarship');
    sources.resetCaches();
    await news.refreshCategory('scholarship');
    expect(calls(web, 'generativelanguage')).toHaveLength(1);
  });

  it('drops items that left the official page and keeps summaries of those that stayed', async () => {
    mockWeb();
    await news.refreshCategory('scholarship');
    await pool.query("UPDATE news_items SET summary = 'kept' WHERE title LIKE 'The PM-USP%'");
    await pool.query("INSERT INTO news_items (category, title, source_url, source_title) VALUES ('scholarship', 'Gone from the site', 'https://scholarships.gov.in/', 'scholarships.gov.in')");
    sources.resetCaches();
    await news.refreshCategory('scholarship');
    const { rows } = await pool.query('SELECT title, summary FROM news_items');
    expect(rows.find((r) => r.title === 'Gone from the site')).toBeUndefined();
    expect(rows.find((r) => /^The PM-USP/.test(r.title)).summary).toBe('kept');
  });

  it('refuses a site whose robots.txt disallows us, and keeps the old items', async () => {
    mockWeb();
    await news.refreshCategory('scholarship');
    sources.resetCaches();
    const web = mockWeb({ 'https://scholarships.gov.in/robots.txt': () => reply(200, 'User-agent: *\nDisallow: /', 'text/plain') });
    await expect(news.refreshCategory('scholarship')).rejects.toThrow(/robots\.txt does not allow/);
    expect(pageCalls(web, 'https://scholarships.gov.in')).toHaveLength(0);
    const cats = await api().get('/api/notifications/ai/categories');
    expect(cats.body.find((c) => c.key === 'scholarship')).toMatchObject({ count: 8, status: 'error' });
  });

  it('does not fetch while robots.txt is erroring, but treats a missing one as no rules', async () => {
    mockWeb({ 'https://nta.ac.in/robots.txt': () => reply(503, 'down') });
    await expect(news.refreshCategory('jee')).rejects.toThrow(/robots\.txt is unavailable/);
    sources.resetCaches();
    mockWeb();
    await expect(news.refreshCategory('jee')).resolves.toBeGreaterThan(0);
  });

  it('keeps the previous items and records the error when the site fails or changes', async () => {
    mockWeb();
    await news.refreshCategory('jee');
    const before = (await api().get('/api/notifications/ai?category=jee')).body.items.length;

    sources.resetCaches();
    mockWeb({ 'https://nta.ac.in/': () => reply(500, 'oops') });
    await expect(news.refreshCategory('jee')).rejects.toThrow(/answered 500/);

    sources.resetCaches();
    mockWeb({ 'https://nta.ac.in/': () => reply(200, '<html>New design</html>') });
    await expect(news.refreshCategory('jee')).rejects.toThrow(/layout may have changed/);

    const res = await api().get('/api/notifications/ai?category=jee');
    expect(res.body.items).toHaveLength(before);
    const cats = await api().get('/api/notifications/ai/categories');
    expect(cats.body.find((c) => c.key === 'jee')).toMatchObject({ count: before, status: 'error' });
  });
});

describe('caching and access', () => {
  it('serves a fresh cache without calling the site, and refreshes in the background once stale', async () => {
    const web = mockWeb();
    await news.refreshCategory('scholarship');
    await api().get('/api/notifications/ai?category=scholarship');
    expect(pageCalls(web, 'https://scholarships.gov.in')).toHaveLength(1);

    await pool.query("UPDATE news_fetches SET fetched_at = now() - interval '2 days'");
    sources.resetCaches();
    const res = await api().get('/api/notifications/ai?category=scholarship');
    expect(res.body.refreshing).toBe(true);
    expect(res.body.items).toHaveLength(8);
    await new Promise((r) => setTimeout(r, 100));
    expect(pageCalls(web, 'https://scholarships.gov.in')).toHaveLength(2);
  });

  it('shares one run between concurrent refreshes', async () => {
    const web = mockWeb();
    await Promise.all([news.refreshCategory('neet'), news.refreshCategory('neet'), news.refreshCategory('neet')]);
    expect(pageCalls(web, 'https://nta.ac.in')).toHaveLength(1);
  });

  it('is switched off in tests by default: empty feed, no outbound calls', async () => {
    env.newsEnabled = false;
    const web = jest.spyOn(global, 'fetch');
    const res = await api().get('/api/notifications/ai?category=neet');
    expect(res.body).toMatchObject({ items: [], enabled: false, refreshing: false });
    expect(web).not.toHaveBeenCalled();
    expect((await api().get('/api/notifications/ai?category=cricket')).status).toBe(400);
    expect((await api().get('/api/notifications/ai?category=govt')).status).toBe(400);
  });

  it('lists the categories that have an official source', async () => {
    const res = await api().get('/api/notifications/ai/categories');
    expect(res.body.map((c) => c.key)).toEqual(['jee', 'neet', 'nta', 'scholarship']);
  });

  it('lets only admins force a refresh', async () => {
    mockWeb();
    const student = await makeUser('student');
    expect((await api().post('/api/notifications/ai/refresh').set(await auth(student)).send({ category: 'jee' })).status).toBe(403);
    const admin = await makeUser('admin');
    const ok = await api().post('/api/notifications/ai/refresh').set(await auth(admin)).send({ category: 'scholarship' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ category: 'scholarship', count: 8 });

    env.newsEnabled = false;
    const off = await api().post('/api/notifications/ai/refresh').set(await auth(admin)).send({ category: 'jee' });
    expect(off.status).toBe(400);
    expect(off.body.error.message).toMatch(/switched off/);
  });

  it('answers an admin refresh with a 502 when the site is down', async () => {
    mockWeb({ 'https://nta.ac.in/': () => reply(500, 'oops') });
    const admin = await makeUser('admin');
    const res = await api().post('/api/notifications/ai/refresh').set(await auth(admin)).send({ category: 'jee' });
    expect(res.status).toBe(502);
  });
});

describe('announcements', () => {
  it('lets admins post and delete, and everyone read', async () => {
    const admin = await makeUser('admin', { name: 'Neha' });
    const headers = await auth(admin);
    const created = await api().post('/api/notifications').set(headers).send({ title: 'Doubt session on Sunday', link: '' });
    expect(created.status).toBe(201);
    const list = await api().get('/api/notifications');
    expect(list.body[0]).toMatchObject({ title: 'Doubt session on Sunday', author: 'Neha', link: null });
    expect((await api().delete(`/api/notifications/${created.body.id}`).set(headers)).status).toBe(204);

    const student = await makeUser('student');
    expect((await api().post('/api/notifications').set(await auth(student)).send({ title: 'Spam spam' })).status).toBe(403);
  });
});
