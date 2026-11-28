const env = require('../config/env');
const { one, query, transaction } = require('../db/pool');
const { MENTOR_FIELDS } = require('../schemas');
const supabaseAdmin = require('../services/supabaseAdmin');
const data = require('./data');

const HOUR = 3600 * 1000;
const ago = (hours) => new Date(Date.now() - hours * HOUR);

// Demo logins must exist in Supabase Auth. Without admin credentials (tests, offline dev) the
// app rows are still created, just without a linked login.
async function ensureDemoLogin(account) {
  if (!env.supabaseAdminEnabled) return null;
  const { id, created } = await supabaseAdmin.createAuthUser({
    email: account.email,
    password: env.DEMO_PASSWORD,
    name: account.name,
  });
  if (!created) await supabaseAdmin.setAuthPassword(id, env.DEMO_PASSWORD);
  return id;
}

async function insertUser(client, user, hoursAgo) {
  const { rows } = await client.query(
    `INSERT INTO users (auth_id, name, email, role, status, bio, school, class_level, phone, is_demo, profile_locked, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [
      user.auth_id ?? null,
      user.name,
      user.email,
      user.role,
      user.status ?? 'approved',
      user.bio ?? null,
      user.school ?? null,
      user.class_level ?? null,
      user.phone ?? null,
      user.is_demo ?? false,
      user.profile_locked ?? false,
      ago(hoursAgo),
    ],
  );
  const id = rows[0].id;
  if (user.profile) {
    const profile = { ...user.profile, ...(user.mentor_type ? { mentor_type: user.mentor_type } : {}) };
    for (const k of ['subject', 'experience']) if (user[k]) profile[k] = user[k];
    const cols = MENTOR_FIELDS.filter((f) => profile[f] != null);
    await client.query(
      `INSERT INTO mentor_profiles (user_id, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')})`,
      [id, ...cols.map((c) => profile[c])],
    );
  }
  return id;
}

async function seed({ force = false } = {}) {
  if (!force && (await one('SELECT 1 FROM users WHERE is_demo LIMIT 1'))) return { skipped: true };

  const authIds = {};
  for (const account of data.DEMO_ACCOUNTS) authIds[account.key] = await ensureDemoLogin(account);

  return transaction(async (client) => {
    const ids = {};
    let hours = 24 * 60;
    const next = () => (hours -= 37);

    for (const a of data.DEMO_ACCOUNTS) {
      ids[a.key] = await insertUser(client, { ...a, auth_id: authIds[a.key], is_demo: true }, next());
    }
    for (const g of data.GUIDERS) ids[g.email.split('@')[0]] = await insertUser(client, { ...g, role: 'guider', profile_locked: true }, next());
    for (const t of data.TUTORS) ids[t.email.split('@')[0]] = await insertUser(client, { ...t, role: 'tutor', profile_locked: true }, next());
    for (const s of data.STUDENTS) ids[s.email.split('@')[0]] = await insertUser(client, { ...s, role: 'student' }, next());
    for (const [i, p] of data.PENDING_GUIDERS.entries()) {
      await insertUser(client, { ...p, role: 'guider', status: 'pending' }, 8 + i * 18);
    }

    const resources = [...data.ncertResources(), ...data.OTHER_RESOURCES];
    for (const r of resources) {
      await client.query(
        'INSERT INTO resources (title, category, url, description, subject, class_level, medium) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [r.title, r.category, r.url, r.description ?? null, r.subject ?? null, r.class_level ?? null, r.medium ?? null],
      );
    }

    for (const a of data.ANNOUNCEMENTS) {
      await client.query(
        'INSERT INTO announcements (title, description, link, created_by, created_at) VALUES ($1, $2, $3, $4, $5)',
        [a.title, a.description, a.link ?? null, ids.admin, ago(a.daysAgo * 24)],
      );
    }

    for (const [from, to, content, hoursAgo, read] of data.CONVERSATIONS) {
      await client.query(
        'INSERT INTO messages (sender_id, receiver_id, content, is_read, created_at) VALUES ($1, $2, $3, $4, $5)',
        [ids[from], ids[to], content, read, ago(hoursAgo)],
      );
    }

    return {
      users: Object.keys(ids).length + data.PENDING_GUIDERS.length,
      demoLogins: Object.values(authIds).filter(Boolean).length,
      resources: resources.length,
      announcements: data.ANNOUNCEMENTS.length,
      messages: data.CONVERSATIONS.length,
    };
  });
}

// Runs on every boot in demo mode: a visitor could change a shared demo password through Supabase,
// or the database may point at a new Supabase project, so the four logins are re-created or reset
// and re-linked each time.
async function syncDemoLogins() {
  if (!env.supabaseAdminEnabled) return 0;
  for (const account of data.DEMO_ACCOUNTS) {
    const authId = await ensureDemoLogin(account);
    await query(
      'UPDATE users SET auth_id = $1 WHERE lower(email) = lower($2) AND is_demo AND auth_id IS DISTINCT FROM $1',
      [authId, account.email],
    );
  }
  return data.DEMO_ACCOUNTS.length;
}

module.exports = { seed, syncDemoLogins };
