const { api, auth, makeUser, clearDb, closeDb, pool } = require('./helpers');

afterEach(clearDb);
afterAll(closeDb);

const book = (overrides) => ({
  title: 'Mathematics Part I',
  category: 'NCERT',
  url: 'https://ncert.nic.in/textbook/pdf/kemh1dd.zip',
  subject: 'Mathematics',
  class_level: 11,
  medium: 'english',
  ...overrides,
});

async function insert(...rows) {
  for (const r of rows) {
    await pool.query(
      'INSERT INTO resources (title, category, url, subject, class_level, medium) VALUES ($1, $2, $3, $4, $5, $6)',
      [r.title, r.category, r.url, r.subject ?? null, r.class_level ?? null, r.medium ?? null],
    );
  }
}

describe('browsing', () => {
  beforeEach(() =>
    insert(
      book(),
      book({ title: 'Ganit Bhag 1', medium: 'hindi' }),
      book({ title: 'Science', subject: 'Science', class_level: 9 }),
      book({ title: 'NTA Abhyas', category: 'JEE', subject: null, class_level: null, medium: null }),
    ),
  );

  it('filters by category, class, medium and search', async () => {
    const titles = async (q) => (await api().get(`/api/resources${q}`)).body.map((r) => r.title).sort();
    expect(await titles('?category=JEE')).toEqual(['NTA Abhyas']);
    expect(await titles('?class_level=11&medium=hindi')).toEqual(['Ganit Bhag 1']);
    expect(await titles('?search=science')).toEqual(['Science']);
    expect((await api().get('/api/resources')).body).toHaveLength(4);
  });

  it('lists NCERT books first, newest class first', async () => {
    const res = await api().get('/api/resources');
    expect(res.body.map((r) => r.category)).toEqual(['NCERT', 'NCERT', 'NCERT', 'JEE']);
    expect(res.body[0].class_level).toBe(11);
  });

  it('counts categories', async () => {
    expect((await api().get('/api/resources/categories')).body).toEqual([
      { name: 'NCERT', count: 3 },
      { name: 'JEE', count: 1 },
    ]);
  });

  it('rejects invalid filters', async () => {
    expect((await api().get('/api/resources?class_level=13')).status).toBe(400);
    expect((await api().get('/api/resources?medium=french')).status).toBe(400);
  });
});

describe('managing (admin only)', () => {
  it('creates, bulk-imports and deletes resources', async () => {
    const admin = await makeUser('admin');
    const headers = await auth(admin);
    const created = await api().post('/api/resources').set(headers).send(book());
    expect(created.status).toBe(201);

    const bulk = await api()
      .post('/api/resources/bulk')
      .set(headers)
      .send({ resources: [book({ title: 'Book A' }), book({ title: 'Book B', class_level: '' })] });
    expect(bulk.body).toEqual({ created: 2 });

    expect((await api().delete(`/api/resources/${created.body.id}`).set(headers)).status).toBe(204);
    expect((await api().delete(`/api/resources/${created.body.id}`).set(headers)).status).toBe(404);
  });

  it('imports nothing if any spreadsheet row is invalid', async () => {
    const admin = await makeUser('admin');
    const res = await api()
      .post('/api/resources/bulk')
      .set(await auth(admin))
      .send({ resources: [book({ title: 'Good' }), book({ url: 'ftp://bad' })] });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('resources.1.url');
    expect((await pool.query('SELECT count(*)::int AS n FROM resources')).rows[0].n).toBe(0);
  });

  it('refuses students', async () => {
    const student = await makeUser('student');
    expect((await api().post('/api/resources').set(await auth(student)).send(book())).status).toBe(403);
  });
});
