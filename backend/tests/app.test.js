const { api, token, clearDb, closeDb, pool } = require('./helpers');

afterAll(async () => {
  await clearDb();
  await closeDb();
});

it('reports health and database status', async () => {
  const res = await api().get('/api/health');
  expect(res.body).toEqual({ status: 'ok', database: 'connected' });
});

it('returns JSON errors for unknown routes and malformed bodies', async () => {
  const missing = await api().get('/api/nope');
  expect(missing.status).toBe(404);
  expect(missing.body.error.message).toMatch(/No route/);

  const bad = await api()
    .post('/api/messages')
    .set('Authorization', `Bearer ${await token()}`)
    .set('Content-Type', 'application/json')
    .send('{"content":');
  expect(bad.status).toBe(400);
  expect(bad.body.error.message).toBe('Malformed JSON body.');
});

it('sets security headers and hides the framework', async () => {
  const res = await api().get('/api/health');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['x-powered-by']).toBeUndefined();
});

it('allows CORS only from configured origins', async () => {
  const allowed = await api().get('/api/health').set('Origin', 'http://localhost:5173');
  expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  const blocked = await api().get('/api/health').set('Origin', 'https://evil.example');
  expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
});

describe('authentication', () => {
  it('rejects requests without, with forged, or with expired tokens', async () => {
    expect((await api().get('/api/me')).status).toBe(401);
    expect((await api().get('/api/me').set('Authorization', 'Bearer not-a-jwt')).status).toBe(401);

    const [h, p, sig] = (await token()).split('.');
    const forged = [h, p, (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1)].join('.');
    expect((await api().get('/api/me').set('Authorization', `Bearer ${forged}`)).status).toBe(401);

    const expired = await token({ expiresIn: '-1m' });
    const res = await api().get('/api/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/expired/);
  });

  it('rejects tokens signed with a different secret', async () => {
    const { SignJWT } = require('jose');
    const other = await new SignJWT({ email: 'x@test.dev' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('00000000-0000-0000-0000-000000000001')
      .setAudience('authenticated')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('some-other-secret-that-is-also-long-enough'));
    expect((await api().get('/api/me').set('Authorization', `Bearer ${other}`)).status).toBe(401);
  });
});

it('keeps row-level security on for every table so the public Supabase key reads nothing', async () => {
  const { rows } = await pool.query(
    "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'",
  );
  expect(rows.length).toBeGreaterThanOrEqual(8);
  expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
});
