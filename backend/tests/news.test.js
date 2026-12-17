const env = require('../src/config/env');
const news = require('../src/services/news');
const { api, auth, makeUser, clearDb, closeDb, pool } = require('./helpers');

afterEach(async () => {
  await clearDb();
  jest.restoreAllMocks();
  env.geminiEnabled = false;
});
afterAll(closeDb);

const grounding = {
  groundingChunks: [
    { web: { uri: 'https://vertexaisearch.cloud.google.com/redirect/abc', title: 'nta.ac.in' } },
    { web: { uri: 'https://vertexaisearch.cloud.google.com/redirect/def', title: 'jeemain.nta.nic.in' } },
  ],
  groundingSupports: [
    { segment: { text: 'JEE Main 2027 session 1 registration opens' }, groundingChunkIndices: [1] },
    { segment: { text: 'NEET UG 2027 dates announced' }, groundingChunkIndices: [0] },
  ],
  searchEntryPoint: { renderedContent: '<div class="chip">Search</div>' },
};

function geminiReply(items, metadata = grounding) {
  return {
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: `\`\`\`json\n${JSON.stringify(items)}\n\`\`\`` }] }, groundingMetadata: metadata }],
    }),
  };
}

describe('grounded sources', () => {
  it('keeps the claimed URL when its domain is one of the grounding sources', () => {
    const { items } = news.attachSources(
      [{ title: 'NEET UG 2027 dates announced', source_url: 'https://www.nta.ac.in/neet-notice', summary: 'x' }],
      grounding,
    );
    expect(items[0]).toMatchObject({ source_url: 'https://www.nta.ac.in/neet-notice', source_title: 'nta.ac.in' });
  });

  it('falls back to the grounding link that supports the item', () => {
    const { items } = news.attachSources(
      [{ title: 'JEE Main 2027 session 1 registration opens', source_url: 'https://made-up.example/jee' }],
      grounding,
    );
    expect(items[0]).toMatchObject({ source_url: grounding.groundingChunks[1].web.uri, source_title: 'jeemain.nta.nic.in' });
  });

  it('drops items no search result supports', () => {
    const { items, sources } = news.attachSources([{ title: 'Exam cancelled forever', source_url: 'https://fake.example' }], grounding);
    expect(items).toEqual([]);
    expect(sources).toHaveLength(2);
  });

  it('tolerates prose or broken JSON from the model', () => {
    expect(news.parseItems('Sorry, nothing found.')).toEqual([]);
    expect(news.parseItems('[{"title": "ok"}, {"nope": 1}]')).toEqual([{ title: 'ok' }]);
    expect(news.parseItems('[{"title": ')).toEqual([]);
  });
});

describe('caching', () => {
  const items = [
    { title: 'JEE Main 2027 session 1 registration opens', summary: 'Apply by 30 Nov.', published_date: '1 Nov 2026', source_url: 'https://jeemain.nta.nic.in/' },
  ];

  it('calls Gemini with Google Search grounding and stores the result', async () => {
    env.geminiEnabled = true;
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(geminiReply(items));
    expect(await news.refreshCategory('jee')).toBe(1);

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.tools).toEqual([{ google_search: {} }]);
    expect(fetchSpy.mock.calls[0][0]).toMatch(/models\/gemini-flash-latest:generateContent$/);

    const res = await api().get('/api/notifications/ai?category=jee');
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ title: items[0].title, source_title: 'jeemain.nta.nic.in' });
    expect(res.body.fetchedAt).toBeTruthy();
    expect(res.body.searchEntryPoint).toContain('chip');
    expect(res.body.refreshing).toBe(false);
  });

  it('serves fresh cache without calling Gemini, and refreshes in the background once stale', async () => {
    env.geminiEnabled = true;
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(geminiReply(items));
    await news.refreshCategory('jee');
    await api().get('/api/notifications/ai?category=jee');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await pool.query("UPDATE news_fetches SET fetched_at = now() - interval '2 days'");
    const res = await api().get('/api/notifications/ai?category=jee');
    expect(res.body.refreshing).toBe(true);
    expect(res.body.items).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 50));
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('shares one Gemini call between concurrent refreshes', async () => {
    env.geminiEnabled = true;
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(geminiReply(items));
    await Promise.all([news.refreshCategory('jee'), news.refreshCategory('jee'), news.refreshCategory('jee')]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps the previous items when Gemini fails, and records the error', async () => {
    env.geminiEnabled = true;
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(geminiReply(items));
    await news.refreshCategory('jee');
    jest.spyOn(global, 'fetch').mockResolvedValueOnce({ ok: false, status: 429, text: async () => 'quota' });
    await expect(news.refreshCategory('jee')).rejects.toThrow(/429/);

    const res = await api().get('/api/notifications/ai?category=jee');
    expect(res.body.items).toHaveLength(1);
    const cats = await api().get('/api/notifications/ai/categories');
    expect(cats.body.find((c) => c.key === 'jee')).toMatchObject({ count: 1, status: 'error' });
  });

  it('works without a Gemini key: empty feed, no outbound calls', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const res = await api().get('/api/notifications/ai?category=neet');
    expect(res.body).toMatchObject({ items: [], enabled: false, refreshing: false });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((await api().get('/api/notifications/ai?category=cricket')).status).toBe(400);
  });

  it('lets only admins force a refresh', async () => {
    const student = await makeUser('student');
    const res = await api().post('/api/notifications/ai/refresh').set(await auth(student)).send({ category: 'jee' });
    expect(res.status).toBe(403);
    const admin = await makeUser('admin');
    const noKey = await api().post('/api/notifications/ai/refresh').set(await auth(admin)).send({ category: 'jee' });
    expect(noKey.status).toBe(400);
    expect(noKey.body.error.message).toMatch(/GEMINI_API_KEY/);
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
