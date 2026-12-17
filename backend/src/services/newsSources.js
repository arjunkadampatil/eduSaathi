// Fetches and parses the official pages exam news comes from. Nothing here calls an AI model:
// every title, date and link is copied from the source page itself.

const USER_AGENT = 'Mozilla/5.0 (compatible; eduSaathi/1.0; +https://github.com/arjunkadampatil/eduSaathi)';
const ROBOTS_TOKEN = 'edusaathi';
const MAX_PAGE_BYTES = 4 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const ROBOTS_TTL_MS = 12 * 3600 * 1000;
const PAGE_TTL_MS = 60 * 1000;

const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘' };

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[e.toLowerCase()] ?? match;
  });
}

const clean = (html) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

function clip(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : cut.length).trimEnd()}…`;
}

function resolve(href, base) {
  try {
    const url = new URL(decode(href), base);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

// NTA names its notice files after the upload time (Notice_20261119125453.pdf), so the date is
// read from the link itself. No such stamp means no date, never a guessed one.
function dateFromUrl(url) {
  const m = /[/_](20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{6}/.exec(url);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

// "Latest @ NTA" on the home page, newest first.
function parseNta(html, base) {
  const start = html.indexOf('Latest @ NTA');
  const marquee = /<marquee[\s\S]*?<\/marquee>/i.exec(start === -1 ? '' : html.slice(start));
  if (!marquee) return [];
  const items = [];
  for (const [, block] of marquee[0].matchAll(/<p>([\s\S]*?)<\/p>/gi)) {
    const title = /<content[^>]*>([\s\S]*?)<\/content>/i.exec(block);
    if (!title) continue;
    const text = clean(title[1]);
    if (!text) continue;
    const href = /<a\s[^>]*href="([^"]+)"/i.exec(block);
    const url = (href && resolve(href[1], base)) || base;
    items.push({ title: clip(text, 300), url, date: dateFromUrl(url) });
  }
  return items;
}

// "Announcements" box on the National Scholarship Portal home page. The portal does not date
// them or give each one a page, so every item links to the announcements page.
function parseNsp(html, base) {
  const start = html.indexOf('announcement-wrap');
  if (start === -1) return [];
  const end = html.indexOf('View more', start);
  const section = html.slice(start, end === -1 ? undefined : end);
  const announcements = resolve('student-announcements', base);
  const items = [];
  for (const [, block] of section.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)) {
    const text = clean(block);
    if (text.length < 20) continue;
    items.push({ title: clip(text, 220), url: announcements, date: null });
  }
  return items;
}

const SOURCES = {
  nta: { name: 'nta.ac.in', url: 'https://nta.ac.in/', parse: parseNta },
  nsp: { name: 'scholarships.gov.in', url: 'https://scholarships.gov.in/', parse: parseNsp },
};

// robots.txt: the group for our token, else the `*` group. Longest matching rule wins, Allow
// beats Disallow on a tie.
function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const field = m[1].toLowerCase();
    if (field === 'user-agent') {
      if (!lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(m[2].toLowerCase());
      lastWasAgent = true;
    } else if (current && (field === 'allow' || field === 'disallow')) {
      lastWasAgent = false;
      if (m[2]) current.rules.push({ allow: field === 'allow', pattern: m[2] });
    } else {
      lastWasAgent = false;
    }
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== '*' && ROBOTS_TOKEN.includes(a)));
  const chosen = own.length ? own : groups.filter((g) => g.agents.includes('*'));
  return chosen.flatMap((g) => g.rules);
}

function robotsAllows(rules, path) {
  let best = null;
  for (const rule of rules) {
    const source = rule.pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$');
    if (!new RegExp(`^${source}`).test(path)) continue;
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}

const robotsCache = new Map();

async function isAllowed(urlString) {
  const url = new URL(urlString);
  const cached = robotsCache.get(url.origin);
  let rules = cached && cached.at > Date.now() - ROBOTS_TTL_MS ? cached.rules : undefined;
  if (!rules) {
    const res = await fetch(`${url.origin}/robots.txt`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status >= 500) throw new Error(`${url.hostname} robots.txt is unavailable (${res.status}), so it was not fetched.`);
    // A missing robots.txt, or an HTML error page in its place, means no restrictions.
    const type = res.headers?.get?.('content-type') ?? '';
    const body = res.ok ? await res.text() : '';
    rules = res.ok && !/html/i.test(type) && !/<html/i.test(body.slice(0, 500)) ? parseRobots(body) : [];
    robotsCache.set(url.origin, { at: Date.now(), rules });
  }
  return robotsAllows(rules, url.pathname + url.search);
}

const pages = new Map();

// One request per page per minute, however many categories need it.
function fetchPage(urlString) {
  const cached = pages.get(urlString);
  if (cached && cached.at > Date.now() - PAGE_TTL_MS) return cached.promise;
  const promise = (async () => {
    if (!(await isAllowed(urlString))) throw new Error(`${new URL(urlString).hostname} robots.txt does not allow fetching ${urlString}`);
    const res = await fetch(urlString, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`${new URL(urlString).hostname} answered ${res.status}`);
    const html = await res.text();
    if (html.length > MAX_PAGE_BYTES) throw new Error(`${new URL(urlString).hostname} page is too large`);
    return html;
  })();
  pages.set(urlString, { at: Date.now(), promise });
  promise.catch(() => pages.delete(urlString));
  return promise;
}

async function fetchSource(key) {
  const source = SOURCES[key];
  const html = await fetchPage(source.url);
  return { source: { url: source.url, title: source.name }, items: source.parse(html, source.url) };
}

function resetCaches() {
  robotsCache.clear();
  pages.clear();
}

module.exports = { SOURCES, fetchSource, parseNta, parseNsp, parseRobots, robotsAllows, dateFromUrl, resetCaches, USER_AGENT };
