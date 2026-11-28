const { api, auth, makeUser, clearDb, closeDb } = require('./helpers');

afterEach(clearDb);
afterAll(closeDb);

describe('guider directory', () => {
  it('lists approved guiders without contact details', async () => {
    await makeUser('guider', { name: 'Priya', profile: { category: 'Engineering', whatsapp: '+91 90000 00000' } });
    const res = await api().get('/api/guiders');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ name: 'Priya', category: 'Engineering' });
    expect(res.body[0]).not.toHaveProperty('email');
    expect(res.body[0]).not.toHaveProperty('whatsapp');
  });

  it('filters by category and searches name, field and city (with LIKE wildcards escaped)', async () => {
    await makeUser('guider', { name: 'Sana', profile: { category: 'Medical', field: 'MBBS', city: 'Patna' } });
    await makeUser('guider', { name: 'Ankit', profile: { category: 'Engineering', field: 'Mechanical', city: 'Ranchi' } });
    const names = async (q) => (await api().get(`/api/guiders${q}`)).body.map((g) => g.name).sort();
    expect(await names('?category=Medical')).toEqual(['Sana']);
    expect(await names('?search=ranchi')).toEqual(['Ankit']);
    expect(await names('?search=mbbs')).toEqual(['Sana']);
    expect(await names('?search=%25')).toEqual([]);
    expect(await names('?category=All')).toEqual(['Ankit', 'Sana']);
  });

  it('counts categories for the filter chips', async () => {
    await makeUser('guider', { profile: { category: 'Medical' } });
    await makeUser('guider', { profile: { category: 'Medical' } });
    await makeUser('guider', { profile: { category: 'Law' } });
    const res = await api().get('/api/guiders/categories');
    expect(res.body).toEqual([
      { name: 'Medical', count: 2 },
      { name: 'Law', count: 1 },
    ]);
  });

  it('shows contact details on a profile only to signed-in users', async () => {
    const guider = await makeUser('guider', { email: 'mentor@test.dev', profile: { whatsapp: '+91 98765 43210' } });
    const anon = await api().get(`/api/guiders/${guider.id}`);
    expect(anon.body).toMatchObject({ contactHidden: true });
    expect(anon.body).not.toHaveProperty('email');

    const student = await makeUser('student');
    const signedIn = await api().get(`/api/guiders/${guider.id}`).set(await auth(student));
    expect(signedIn.body).toMatchObject({ contactHidden: false, email: 'mentor@test.dev', whatsapp: '+91 98765 43210' });
  });

  it('404s for students, tutors and unknown ids on the guider route', async () => {
    const student = await makeUser('student');
    const tutor = await makeUser('tutor');
    expect((await api().get(`/api/guiders/${student.id}`)).status).toBe(404);
    expect((await api().get(`/api/guiders/${tutor.id}`)).status).toBe(404);
    expect((await api().get('/api/guiders/999999')).status).toBe(404);
    expect((await api().get('/api/guiders/abc')).status).toBe(400);
  });
});

describe('tutor directory', () => {
  it('includes tutors and guiders who also tutor', async () => {
    await makeUser('tutor', { name: 'Meena', profile: { subject: 'Hindi' } });
    await makeUser('guider', { name: 'Rahul', profile: { mentor_type: 'tutor_mentor', subject: 'Physics' } });
    await makeUser('guider', { name: 'Only Mentor' });
    const res = await api().get('/api/tutors');
    expect(res.body.map((t) => t.name).sort()).toEqual(['Meena', 'Rahul']);
    expect((await api().get('/api/tutors?search=physics')).body.map((t) => t.name)).toEqual(['Rahul']);
  });
});
