const env = require('../config/env');
const { query, one, transaction } = require('../db/pool');

const CATEGORIES = {
  govt: { label: 'Government jobs', context: 'Indian central and state government job notifications (UPSC, State PSC, central ministries)' },
  jee: { label: 'JEE', context: 'JEE Main and JEE Advanced: registration, exam dates, admit cards, results, JoSAA counselling' },
  neet: { label: 'NEET', context: 'NEET UG: registration, exam date, admit card, result and MCC counselling' },
  railway: { label: 'Railways', context: 'Indian Railways recruitment (RRB NTPC, Group D, ALP, JE, RPF)' },
  ssc: { label: 'SSC', context: 'Staff Selection Commission exams (CGL, CHSL, MTS, GD, JE)' },
  navodaya: { label: 'Navodaya', context: 'Jawahar Navodaya Vidyalaya Selection Test (JNVST) for Class 6 and Class 9' },
  netarhat: { label: 'Netarhat', context: 'Netarhat Vidyalaya (Jharkhand) entrance exam for Class 6 admission' },
  scholarship: { label: 'Scholarships', context: 'Indian scholarships for school and college students (NSP, state and merit scholarships)' },
};

const isCategory = (c) => Object.hasOwn(CATEGORIES, c);
const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
};
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

function buildPrompt(category) {
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  return `Today is ${today}. Search the web for the latest official updates about: ${CATEGORIES[category].context}.

Return up to 6 items that you found in search results from the last 90 days, preferring official sources (.gov.in, .nic.in, nta.ac.in and similar).
Only include items supported by a search result. If you find nothing reliable, return [].

Respond with ONLY a JSON array, no markdown:
[{"title":"headline, max 90 characters","summary":"1-2 sentences with the key dates","published_date":"e.g. 12 November 2026","source_url":"the page the item came from"}]`;
}

function parseItems(text) {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end <= start) return [];
  try {
    const items = JSON.parse(text.slice(start, end + 1));
    return Array.isArray(items) ? items.filter((i) => i && typeof i.title === 'string' && i.title.trim()) : [];
  } catch {
    return [];
  }
}

// Gemini's grounding metadata says which web pages back which parts of the answer. An item
// keeps a link only if a grounding source supports it, so a made-up URL never reaches the UI.
function attachSources(items, metadata = {}) {
  const chunks = (metadata.groundingChunks || []).map((c) => c.web).filter((w) => w?.uri);
  const supports = metadata.groundingSupports || [];
  const sources = [...new Map(chunks.map((c) => [c.uri, { url: c.uri, title: c.title || host(c.uri) }])).values()];

  const enriched = items.slice(0, 8).map((item) => {
    const title = norm(item.title);
    const backing = supports
      .filter((s) => {
        const segment = norm(s.segment?.text);
        return segment && (segment.includes(title.slice(0, 40)) || title.includes(segment.slice(0, 40)));
      })
      .flatMap((s) => s.groundingChunkIndices || [])
      .map((i) => chunks[i])
      .filter(Boolean);

    const claimedHost = host(item.source_url);
    const domainMatch = claimedHost && chunks.find((c) => claimedHost.endsWith(norm(c.title)) || norm(c.title).endsWith(claimedHost));
    let source = null;
    if (domainMatch) source = { url: item.source_url, title: claimedHost };
    else if (backing[0]) source = { url: backing[0].uri, title: backing[0].title || host(backing[0].uri) };

    return {
      title: String(item.title).trim().slice(0, 200),
      summary: item.summary ? String(item.summary).trim().slice(0, 600) : null,
      published_date: item.published_date ? String(item.published_date).trim().slice(0, 40) : null,
      source_url: source?.url ?? null,
      source_title: source?.title ?? null,
    };
  });
  return { items: enriched.filter((i) => i.source_url), sources };
}

async function askGemini(category) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(category) }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const candidate = data.candidates?.[0] || {};
  const text = (candidate.content?.parts || []).map((p) => p.text || '').join('');
  const { items, sources } = attachSources(parseItems(text), candidate.groundingMetadata);
  return { items, sources, searchEntryPoint: candidate.groundingMetadata?.searchEntryPoint?.renderedContent || null };
}

async function recordFailure(category, err) {
  await query(
    `INSERT INTO news_fetches (category, fetched_at, status, error) VALUES ($1, now(), 'error', $2)
     ON CONFLICT (category) DO UPDATE SET fetched_at = now(), status = 'error', error = EXCLUDED.error`,
    [category, String(err.message || err).slice(0, 300)],
  );
}

const inFlight = new Map();

// Fetches fresh news for a category and replaces the cached set. Concurrent callers share one
// Gemini request. A failed fetch keeps the previous items.
function refreshCategory(category) {
  if (!env.geminiEnabled) return Promise.reject(new Error('GEMINI_API_KEY is not configured.'));
  if (inFlight.has(category)) return inFlight.get(category);

  const job = (async () => {
    try {
      const { items, sources, searchEntryPoint } = await askGemini(category);
      await transaction(async (client) => {
        if (items.length) {
          await client.query('DELETE FROM news_items WHERE category = $1', [category]);
          for (const i of items) {
            await client.query(
              `INSERT INTO news_items (category, title, summary, source_url, source_title, published_date)
               VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (category, title) DO NOTHING`,
              [category, i.title, i.summary, i.source_url, i.source_title, i.published_date],
            );
          }
        }
        await client.query(
          `INSERT INTO news_fetches (category, fetched_at, status, item_count, error, sources, search_entry_point)
           VALUES ($1, now(), 'ok', $2, NULL, $3, $4)
           ON CONFLICT (category) DO UPDATE SET fetched_at = now(), status = 'ok', item_count = EXCLUDED.item_count,
             error = NULL, sources = EXCLUDED.sources, search_entry_point = EXCLUDED.search_entry_point`,
          [category, items.length, JSON.stringify(sources.slice(0, 12)), searchEntryPoint],
        );
      });
      return items.length;
    } catch (err) {
      await recordFailure(category, err).catch(() => {});
      throw err;
    } finally {
      inFlight.delete(category);
    }
  })();
  inFlight.set(category, job);
  return job;
}

const FAILURE_COOLDOWN_MS = 30 * 60 * 1000;

function isStale(fetch) {
  if (!fetch) return true;
  const age = Date.now() - new Date(fetch.fetched_at).getTime();
  return fetch.status === 'error' ? age > FAILURE_COOLDOWN_MS : age > env.NEWS_TTL_HOURS * 3600 * 1000;
}

// Serves the cache immediately and, if it is stale, refreshes it in the background so the next
// visitor gets fresh items. Gemini is called at most once per category per TTL.
async function getNews(category) {
  const [itemsRes, fetch] = await Promise.all([
    query('SELECT * FROM news_items WHERE category = $1 ORDER BY id', [category]),
    one('SELECT * FROM news_fetches WHERE category = $1', [category]),
  ]);
  const refreshing = env.geminiEnabled && isStale(fetch);
  if (refreshing) refreshCategory(category).catch((err) => !env.isTest && console.warn(`News refresh (${category}):`, err.message));
  return {
    category,
    items: itemsRes.rows,
    fetchedAt: fetch?.status === 'ok' ? fetch.fetched_at : (itemsRes.rows[0]?.fetched_at ?? null),
    sources: fetch?.sources ?? [],
    searchEntryPoint: fetch?.search_entry_point ?? null,
    refreshing,
    enabled: env.geminiEnabled,
  };
}

async function listCategories() {
  const { rows } = await query(
    `SELECT f.category, f.fetched_at, f.status, (SELECT count(*)::int FROM news_items i WHERE i.category = f.category) AS count
     FROM news_fetches f`,
  );
  const byKey = Object.fromEntries(rows.map((r) => [r.category, r]));
  return Object.entries(CATEGORIES).map(([key, { label }]) => ({
    key,
    label,
    count: byKey[key]?.count ?? 0,
    fetchedAt: byKey[key]?.fetched_at ?? null,
    status: byKey[key]?.status ?? null,
  }));
}

module.exports = { CATEGORIES, isCategory, getNews, listCategories, refreshCategory, attachSources, parseItems };
