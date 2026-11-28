jest.mock('../src/services/supabaseAdmin', () => ({
  createAuthUser: jest.fn(),
  setAuthPassword: jest.fn(async () => {}),
}));

const crypto = require('node:crypto');
const env = require('../src/config/env');
const supabaseAdmin = require('../src/services/supabaseAdmin');
const { seed, syncDemoLogins } = require('../src/seed/seed');
const { clearDb, closeDb, pool } = require('./helpers');

afterAll(async () => {
  await clearDb();
  await closeDb();
});

it('creates demo logins on first seed, then resets their passwords and links on every boot', async () => {
  const ids = {};
  supabaseAdmin.createAuthUser.mockImplementation(async ({ email }) => {
    ids[email] ??= crypto.randomUUID();
    return { id: ids[email], created: true };
  });
  env.supabaseAdminEnabled = true;
  try {
    expect((await seed()).demoLogins).toBe(4);
    expect(supabaseAdmin.createAuthUser).toHaveBeenCalledWith(expect.objectContaining({ email: 'admin@edusaathi.dev', password: 'Demo@1234' }));

    // Next boot: the accounts already exist in Supabase (e.g. someone changed a password).
    supabaseAdmin.createAuthUser.mockImplementation(async ({ email }) => ({ id: ids[email], created: false }));
    expect(await syncDemoLogins()).toBe(4);
    expect(supabaseAdmin.setAuthPassword).toHaveBeenCalledTimes(4);

    // Pointing at a new Supabase project gives new auth ids; the app rows follow.
    const fresh = crypto.randomUUID();
    supabaseAdmin.createAuthUser.mockImplementation(async ({ email }) => ({ id: email.startsWith('student') ? fresh : ids[email], created: true }));
    await syncDemoLogins();
    const { rows } = await pool.query("SELECT auth_id FROM users WHERE email = 'student@edusaathi.dev'");
    expect(rows[0].auth_id).toBe(fresh);
  } finally {
    env.supabaseAdminEnabled = false;
  }
});
