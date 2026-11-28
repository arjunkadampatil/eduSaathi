jest.mock('../src/services/supabaseAdmin', () => ({
  createAuthUser: jest.fn(async () => ({ id: '11111111-2222-3333-4444-555555555555', created: true })),
  deleteAuthUser: jest.fn(async () => {}),
  tempPassword: jest.fn(() => 'Es-temporary1'),
}));

const env = require('../src/config/env');
const supabaseAdmin = require('../src/services/supabaseAdmin');
const { api, auth, makeUser, clearDb, closeDb, pool } = require('./helpers');

let admin;
let headers;
beforeEach(async () => {
  admin = await makeUser('admin');
  headers = await auth(admin);
});
afterEach(async () => {
  await clearDb();
  jest.clearAllMocks();
});
afterAll(closeDb);

it('refuses every admin endpoint to students, guiders and anonymous visitors', async () => {
  const student = await makeUser('student');
  const guider = await makeUser('guider');
  const calls = [
    ['get', '/api/admin/stats'],
    ['get', '/api/admin/users'],
    ['put', `/api/admin/users/${student.id}/approve`],
    ['put', `/api/admin/users/${student.id}/role`],
    ['delete', `/api/admin/users/${student.id}`],
    ['post', '/api/admin/mentors'],
  ];
  for (const [method, path] of calls) {
    expect((await api()[method](path)).status).toBe(401);
    expect((await api()[method](path).set(await auth(student))).status).toBe(403);
    expect((await api()[method](path).set(await auth(guider))).status).toBe(403);
  }
});

it('summarises the platform', async () => {
  await makeUser('student');
  await makeUser('guider');
  await makeUser('guider', { status: 'pending' });
  const res = await api().get('/api/admin/stats').set(headers);
  expect(res.body).toMatchObject({ students: 1, guiders: 1, pending: 1 });
});

it('lists users with pending applications first and filters them', async () => {
  await makeUser('student', { name: 'Old Student' });
  await makeUser('guider', { name: 'New Applicant', status: 'pending' });
  const all = await api().get('/api/admin/users').set(headers);
  expect(all.body[0].name).toBe('New Applicant');
  const pending = await api().get('/api/admin/users?status=pending').set(headers);
  expect(pending.body.map((u) => u.name)).toEqual(['New Applicant']);
  const search = await api().get('/api/admin/users?search=old').set(headers);
  expect(search.body.map((u) => u.name)).toEqual(['Old Student']);
});

describe('applications', () => {
  it('approves a pending guider, who then appears in the directory', async () => {
    const applicant = await makeUser('guider', { status: 'pending', name: 'Ritu' });
    const res = await api().put(`/api/admin/users/${applicant.id}/approve`).set(headers);
    expect(res.body.status).toBe('approved');
    expect((await api().get('/api/guiders')).body.map((g) => g.name)).toContain('Ritu');
  });

  it('requires a reason to reject', async () => {
    const applicant = await makeUser('guider', { status: 'pending' });
    expect((await api().put(`/api/admin/users/${applicant.id}/reject`).set(headers).send({})).status).toBe(400);
    const res = await api().put(`/api/admin/users/${applicant.id}/reject`).set(headers).send({ reason: 'Documents missing' });
    expect(res.body).toMatchObject({ status: 'rejected', rejection_reason: 'Documents missing' });
  });
});

describe('managing users', () => {
  it('edits a locked profile and toggles the lock', async () => {
    const guider = await makeUser('guider', { profile_locked: true });
    const edit = await api().patch(`/api/admin/users/${guider.id}`).set(headers).send({ city: 'Bhopal', name: 'Fixed Name' });
    expect(edit.body).toMatchObject({ city: 'Bhopal', name: 'Fixed Name' });
    const unlock = await api().put(`/api/admin/users/${guider.id}/lock`).set(headers).send({ locked: false });
    expect(unlock.body.profile_locked).toBe(false);
  });

  it('changes roles and creates a profile for new mentors', async () => {
    const student = await makeUser('student');
    const res = await api().put(`/api/admin/users/${student.id}/role`).set(headers).send({ role: 'tutor' });
    expect(res.body.role).toBe('tutor');
    const { rows } = await pool.query('SELECT 1 FROM mentor_profiles WHERE user_id = $1', [student.id]);
    expect(rows).toHaveLength(1);
    expect((await api().put(`/api/admin/users/${student.id}/role`).set(headers).send({ role: 'king' })).status).toBe(400);
  });

  it('deletes a user and their Supabase login', async () => {
    const student = await makeUser('student');
    const original = env.supabaseAdminEnabled;
    env.supabaseAdminEnabled = true;
    try {
      expect((await api().delete(`/api/admin/users/${student.id}`).set(headers)).status).toBe(204);
    } finally {
      env.supabaseAdminEnabled = original;
    }
    expect(supabaseAdmin.deleteAuthUser).toHaveBeenCalledWith(student.auth_id);
    expect((await pool.query('SELECT 1 FROM users WHERE id = $1', [student.id])).rows).toHaveLength(0);
  });

  it("won't let an admin demote or delete themselves", async () => {
    expect((await api().put(`/api/admin/users/${admin.id}/role`).set(headers).send({ role: 'student' })).status).toBe(400);
    expect((await api().delete(`/api/admin/users/${admin.id}`).set(headers)).status).toBe(400);
  });

  it('protects demo accounts in demo mode', async () => {
    const demo = await makeUser('student', { is_demo: true });
    env.DEMO_MODE = true;
    try {
      expect((await api().delete(`/api/admin/users/${demo.id}`).set(headers)).status).toBe(403);
      expect((await api().put(`/api/admin/users/${demo.id}/role`).set(headers).send({ role: 'admin' })).status).toBe(403);
    } finally {
      env.DEMO_MODE = false;
    }
  });
});

describe('adding guiders and tutors', () => {
  const tutor = { email: 'New.Tutor@Test.dev', name: 'Meena Devi', role: 'tutor', subject: 'Hindi', city: 'Patna' };

  it('creates a Supabase login and returns a one-time password', async () => {
    const res = await api().post('/api/admin/mentors').set(headers).send(tutor);
    expect(res.status).toBe(201);
    expect(res.body.tempPassword).toBe('Es-temporary1');
    expect(res.body.user).toMatchObject({ email: 'new.tutor@test.dev', role: 'tutor', status: 'approved', subject: 'Hindi' });
    expect(supabaseAdmin.createAuthUser).toHaveBeenCalledWith({ email: 'new.tutor@test.dev', password: 'Es-temporary1', name: 'Meena Devi' });
    expect((await api().get('/api/tutors')).body.map((t) => t.name)).toContain('Meena Devi');
  });

  it('refuses emails that already have an account', async () => {
    await makeUser('student', { email: 'new.tutor@test.dev' });
    expect((await api().post('/api/admin/mentors').set(headers).send(tutor)).status).toBe(409);
    supabaseAdmin.createAuthUser.mockResolvedValueOnce({ id: 'x', created: false });
    const res = await api().post('/api/admin/mentors').set(headers).send({ ...tutor, email: 'other@test.dev' });
    expect(res.status).toBe(409);
  });
});
