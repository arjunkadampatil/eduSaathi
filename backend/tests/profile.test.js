jest.mock('../src/services/supabaseAdmin', () => ({
  uploadAvatar: jest.fn(async (userId) => `https://storage.test/avatars/${userId}/photo.jpg`),
}));

const { uploadAvatar } = require('../src/services/supabaseAdmin');
const { api, auth, makeUser, clearDb, closeDb } = require('./helpers');

afterEach(clearDb);
afterAll(closeDb);

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('editing your profile', () => {
  it('lets students update their details as often as they like', async () => {
    const student = await makeUser('student');
    const headers = await auth(student);
    const first = await api().put('/api/me').set(headers).send({ name: 'Aarav S', school: 'JNV Gaya', class_level: '11' });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ name: 'Aarav S', school: 'JNV Gaya', class_level: 11, profile_locked: false });
    const second = await api().put('/api/me').set(headers).send({ class_level: 12 });
    expect(second.body.class_level).toBe(12);
  });

  it('gives guiders one edit, then locks the profile', async () => {
    const guider = await makeUser('guider');
    const headers = await auth(guider);
    const first = await api().put('/api/me').set(headers).send({ city: 'Gaya', achievements: 'JEE AIR 900' });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ city: 'Gaya', achievements: 'JEE AIR 900', profile_locked: true });

    const second = await api().put('/api/me').set(headers).send({ city: 'Delhi' });
    expect(second.status).toBe(403);
    expect(second.body.error.code).toBe('PROFILE_LOCKED');
  });

  it('keeps shared demo accounts editable in demo mode', async () => {
    const env = require('../src/config/env');
    const demo = await makeUser('guider', { is_demo: true });
    env.DEMO_MODE = true;
    try {
      const headers = await auth(demo);
      expect((await api().put('/api/me').set(headers).send({ city: 'Gaya' })).body.profile_locked).toBe(false);
      expect((await api().put('/api/me').set(headers).send({ city: 'Delhi' })).status).toBe(200);
    } finally {
      env.DEMO_MODE = false;
    }
  });

  it('validates fields and reports them by name', async () => {
    const guider = await makeUser('guider');
    const res = await api()
      .put('/api/me')
      .set(await auth(guider))
      .send({ name: 'A', linkedin: 'javascript:alert(1)', class_level: 14, whatsapp: 'call me' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.path).sort()).toEqual(['class_level', 'linkedin', 'name', 'whatsapp']);
  });

  it('ignores fields users must not set on themselves', async () => {
    const student = await makeUser('student');
    const res = await api()
      .put('/api/me')
      .set(await auth(student))
      .send({ role: 'admin', status: 'approved', profile_locked: true, email: 'x@evil.dev' });
    expect(res.body).toMatchObject({ role: 'student', email: student.email });
  });
});

describe('profile photos', () => {
  it('uploads an image and saves its URL', async () => {
    const student = await makeUser('student');
    const res = await api()
      .post('/api/me/photo')
      .set(await auth(student))
      .attach('photo', PNG, { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body.photo).toBe(`https://storage.test/avatars/${student.id}/photo.jpg`);
    expect(uploadAvatar).toHaveBeenCalledWith(student.id, expect.any(Buffer), 'image/png');
    expect((await api().get('/api/me').set(await auth(student))).body.photo).toBe(res.body.photo);
  });

  it('rejects files that are not images', async () => {
    const student = await makeUser('student');
    const res = await api()
      .post('/api/me/photo')
      .set(await auth(student))
      .attach('photo', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/octet-stream' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/JPG, PNG or WebP/);
  });
});
