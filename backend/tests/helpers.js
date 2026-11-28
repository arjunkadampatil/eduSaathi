const crypto = require('node:crypto');
const request = require('supertest');
const { SignJWT } = require('jose');
const { createApp } = require('../src/app');
const { pool, one } = require('../src/db/pool');

let app;
const api = () => request((app ??= createApp()));

const secret = new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET);

// Signs an access token shaped like Supabase's.
function token({ sub = crypto.randomUUID(), email = `${sub.slice(0, 8)}@test.dev`, metadata = {}, expiresIn = '1h' } = {}) {
  return new SignJWT({ email, role: 'authenticated', user_metadata: metadata })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secret);
}

async function auth(user) {
  return { Authorization: `Bearer ${await token({ sub: user.auth_id, email: user.email })}` };
}

let counter = 0;
async function makeUser(role = 'student', overrides = {}) {
  counter += 1;
  const { profile, ...fields } = overrides;
  const user = await one(
    `INSERT INTO users (auth_id, name, email, role, status, is_demo, profile_locked)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      fields.auth_id ?? crypto.randomUUID(),
      fields.name ?? `${role} ${counter}`,
      fields.email ?? `${role}${counter}@test.dev`,
      role,
      fields.status ?? 'approved',
      fields.is_demo ?? false,
      fields.profile_locked ?? false,
    ],
  );
  if (role === 'guider' || role === 'tutor' || profile) {
    const p = { category: 'Engineering', field: 'B.Tech', city: 'Patna', ...profile };
    const cols = Object.keys(p);
    await pool.query(
      `INSERT INTO mentor_profiles (user_id, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')})`,
      [user.id, ...Object.values(p)],
    );
  }
  return user;
}

const clearDb = () =>
  pool.query('TRUNCATE users, resources, announcements, news_items, news_fetches RESTART IDENTITY CASCADE');

const closeDb = () => pool.end();

module.exports = { api, token, auth, makeUser, clearDb, closeDb, pool };
