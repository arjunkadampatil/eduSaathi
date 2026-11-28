const crypto = require('node:crypto');
const { api, token, makeUser, clearDb, closeDb, pool } = require('./helpers');

afterEach(clearDb);
afterAll(closeDb);

const bearer = async (opts) => ({ Authorization: `Bearer ${await token(opts)}` });

describe('first sign-in', () => {
  it('creates a student account from the Supabase token', async () => {
    const res = await api()
      .get('/api/me')
      .set(await bearer({ email: 'meera@test.dev', metadata: { full_name: 'Meera Kumari' } }));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Meera Kumari', email: 'meera@test.dev', role: 'student', status: 'approved' });
  });

  it('is idempotent across requests', async () => {
    const sub = crypto.randomUUID();
    const headers = await bearer({ sub });
    const [a, b] = await Promise.all([api().get('/api/me').set(headers), api().get('/api/me').set(headers)]);
    expect(a.body.id).toBe(b.body.id);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM users WHERE auth_id = $1', [sub]);
    expect(rows[0].n).toBe(1);
  });

  it('files a guider application as pending, with the profile from sign-up', async () => {
    const res = await api()
      .get('/api/me')
      .set(
        await bearer({
          metadata: {
            full_name: 'Ravi Teja',
            requested_role: 'guider',
            mentor: { field: 'MBBS', city: 'Patna', category: 'Medical', linkedin: 'javascript:alert(1)' },
          },
        }),
      );
    expect(res.body).toMatchObject({ role: 'guider', status: 'pending' });
    const { rows } = await pool.query('SELECT * FROM mentor_profiles WHERE user_id = $1', [res.body.id]);
    // An invalid field makes the whole profile fall back to empty rather than storing bad data.
    expect(rows).toHaveLength(1);
    expect(rows[0].linkedin).toBeNull();
  });

  it('never lets sign-up metadata grant admin', async () => {
    const res = await api()
      .get('/api/me')
      .set(await bearer({ metadata: { requested_role: 'admin', role: 'admin' } }));
    expect(res.body).toMatchObject({ role: 'student', status: 'approved' });
  });

  it('refuses a second account with an email that is already registered', async () => {
    await makeUser('student', { email: 'taken@test.dev' });
    const res = await api()
      .get('/api/me')
      .set(await bearer({ email: 'Taken@test.dev' }));
    expect(res.status).toBe(409);
  });
});

describe('approval gate', () => {
  it('lets pending guiders see their status but nothing else', async () => {
    const pending = await makeUser('guider', { status: 'pending' });
    const headers = await bearer({ sub: pending.auth_id });
    expect((await api().get('/api/me').set(headers)).body.status).toBe('pending');

    const res = await api().get('/api/messages/conversations').set(headers);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_PENDING');
  });

  it('tells rejected applicants why', async () => {
    const rejected = await makeUser('guider', { status: 'rejected' });
    await pool.query("UPDATE users SET rejection_reason = 'Marksheet unreadable' WHERE id = $1", [rejected.id]);
    const res = await api()
      .put('/api/me')
      .set(await bearer({ sub: rejected.auth_id }))
      .send({ name: 'New name' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'ACCOUNT_REJECTED' });
    expect(res.body.error.message).toMatch(/Marksheet unreadable/);
  });

  it('keeps pending guiders out of the public directory', async () => {
    await makeUser('guider', { status: 'pending', name: 'Hidden Applicant' });
    const res = await api().get('/api/guiders');
    expect(res.body.map((g) => g.name)).not.toContain('Hidden Applicant');
  });
});
