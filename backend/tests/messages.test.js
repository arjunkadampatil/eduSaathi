const http = require('node:http');
const { io: connect } = require('socket.io-client');
const { createApp } = require('../src/app');
const { initRealtime, getIo } = require('../src/services/realtime');
const { api, auth, token, makeUser, clearDb, closeDb } = require('./helpers');

afterEach(clearDb);
afterAll(closeDb);

const send = async (from, to, content) =>
  api()
    .post('/api/messages')
    .set(await auth(from))
    .send({ receiver_id: to.id, content });

describe('who can message whom', () => {
  it('lets a student message a guider, and the guider reply', async () => {
    const student = await makeUser('student');
    const guider = await makeUser('guider');
    const first = await send(student, guider, 'Namaste didi');
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ sender_id: student.id, receiver_id: guider.id, is_read: false });
    expect((await send(guider, student, 'Hello!')).status).toBe(201);
  });

  it('stops mentors cold-messaging students and students messaging each other', async () => {
    const [a, b] = [await makeUser('student'), await makeUser('student')];
    const guider = await makeUser('guider');
    expect((await send(a, b, 'hi')).status).toBe(403);
    expect((await send(guider, a, 'join my paid course')).status).toBe(403);
  });

  it('refuses pending accounts, unknown people and yourself', async () => {
    const student = await makeUser('student');
    const pending = await makeUser('guider', { status: 'pending' });
    expect((await send(student, pending, 'hi')).status).toBe(404);
    expect((await send(student, { id: 99999 }, 'hi')).status).toBe(404);
    expect((await send(student, student, 'hi')).status).toBe(404);
  });

  it('validates message content', async () => {
    const student = await makeUser('student');
    const guider = await makeUser('guider');
    expect((await send(student, guider, '   ')).status).toBe(400);
    expect((await send(student, guider, 'x'.repeat(2001))).status).toBe(400);
  });

  it('takes the sender from the token, not the request body', async () => {
    const [student, victim] = [await makeUser('student'), await makeUser('student')];
    const guider = await makeUser('guider');
    const res = await api()
      .post('/api/messages')
      .set(await auth(student))
      .send({ sender_id: victim.id, receiver_id: guider.id, content: 'spoofed?' });
    expect(res.body.sender_id).toBe(student.id);
  });
});

describe('conversations', () => {
  it('lists each conversation once with the last message and unread count', async () => {
    const student = await makeUser('student', { name: 'Aarav' });
    const guider = await makeUser('guider', { name: 'Priya' });
    const tutor = await makeUser('tutor', { name: 'Rohit' });
    await send(student, guider, 'q1');
    await send(guider, student, 'a1');
    await send(guider, student, 'a2');
    await send(student, tutor, 'hello sir');

    const res = await api().get('/api/messages/conversations').set(await auth(student));
    expect(res.body).toHaveLength(2);
    const priya = res.body.find((c) => c.name === 'Priya');
    expect(priya).toMatchObject({ last_message: 'a2', last_from_me: false, unread: 2 });
    expect(res.body.find((c) => c.name === 'Rohit')).toMatchObject({ unread: 0, last_from_me: true });
  });

  it("only returns the signed-in user's own messages", async () => {
    const [student, other] = [await makeUser('student'), await makeUser('student')];
    const guider = await makeUser('guider');
    await send(student, guider, 'private question');
    const res = await api().get(`/api/messages/${guider.id}`).set(await auth(other));
    expect(res.status).toBe(200);
    expect(res.body.messages).toEqual([]);
  });

  it('marks messages read and reports how many changed', async () => {
    const student = await makeUser('student');
    const guider = await makeUser('guider');
    await send(student, guider, 'one');
    await send(student, guider, 'two');
    const headers = await auth(guider);
    expect((await api().put(`/api/messages/${student.id}/read`).set(headers)).body).toEqual({ updated: 2 });
    expect((await api().put(`/api/messages/${student.id}/read`).set(headers)).body).toEqual({ updated: 0 });
    const me = await api().get('/api/me').set(headers);
    expect(me.body.unread_messages).toBe(0);
  });
});

describe('real-time delivery', () => {
  let server;
  let url;
  beforeAll(async () => {
    server = http.createServer(createApp());
    initRealtime(server);
    await new Promise((resolve) => server.listen(0, resolve));
    url = `http://localhost:${server.address().port}`;
  });
  afterAll(async () => {
    getIo().close();
    await new Promise((resolve) => server.close(resolve));
  });

  const open = (accessToken) =>
    new Promise((resolve, reject) => {
      const socket = connect(url, { auth: { token: accessToken }, transports: ['websocket'], reconnection: false });
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', (err) => {
        socket.close();
        reject(err);
      });
    });

  it('pushes a saved message to the receiver', async () => {
    const student = await makeUser('student', { name: 'Aarav' });
    const guider = await makeUser('guider');
    const socket = await open(await token({ sub: guider.auth_id, email: guider.email }));
    try {
      const received = new Promise((resolve) => socket.once('message:new', resolve));
      await send(student, guider, 'Are you free on Sunday?');
      expect(await received).toMatchObject({ content: 'Are you free on Sunday?', sender_id: student.id, sender_name: 'Aarav' });
    } finally {
      socket.close();
    }
  });

  it('refuses sockets without a valid token or from pending accounts', async () => {
    await expect(open('nope')).rejects.toThrow(/Unauthorized/);
    const pending = await makeUser('guider', { status: 'pending' });
    await expect(open(await token({ sub: pending.auth_id, email: pending.email }))).rejects.toThrow(/not approved/);
  });
});
