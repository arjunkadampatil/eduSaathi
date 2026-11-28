const { seed } = require('../src/seed/seed');
const { api, clearDb, closeDb, pool } = require('./helpers');

afterAll(async () => {
  await clearDb();
  await closeDb();
});

it('loads a consistent demo dataset once', async () => {
  const summary = await seed();
  expect(summary).toMatchObject({ demoLogins: 0, announcements: 4, messages: 9 });
  expect(summary.resources).toBeGreaterThan(190);
  expect(await seed()).toEqual({ skipped: true });

  const count = async (sql) => (await pool.query(sql)).rows[0].n;
  expect(await count('SELECT count(*)::int AS n FROM users WHERE is_demo')).toBe(4);
  expect(await count("SELECT count(*)::int AS n FROM users WHERE status = 'pending'")).toBe(2);
  // Every guider and tutor has a profile, and nobody seeded can sign in except demo accounts.
  expect(await count("SELECT count(*)::int AS n FROM users u LEFT JOIN mentor_profiles m ON m.user_id = u.id WHERE u.role IN ('guider','tutor') AND m.user_id IS NULL")).toBe(0);
  expect(await count("SELECT count(*)::int AS n FROM users WHERE NOT is_demo AND email NOT LIKE '%@example.com'")).toBe(0);
  // No duplicate textbook links.
  expect(await count('SELECT count(*)::int AS n FROM (SELECT url FROM resources GROUP BY url HAVING count(*) > 1) d')).toBe(0);
});

it('makes the demo usable through the API', async () => {
  const guiders = await api().get('/api/guiders');
  expect(guiders.body.length).toBeGreaterThanOrEqual(12);
  const tutors = await api().get('/api/tutors');
  expect(tutors.body.map((t) => t.name)).toEqual(expect.arrayContaining(['Rohit Kumar', 'Priya Verma', 'Meena Devi']));
  const ncert = await api().get('/api/resources?category=NCERT&class_level=10');
  expect(ncert.body.map((r) => r.medium)).toEqual(expect.arrayContaining(['english', 'hindi']));
  expect((await api().get('/api/notifications')).body[0].title).toBe('Become a guider');
});
