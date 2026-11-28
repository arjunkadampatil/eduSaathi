const express = require('express');
const { z } = require('zod');
const env = require('../config/env');
const { query, one, transaction } = require('../db/pool');
const { requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { notFound, forbidden, badRequest, conflict } = require('../middleware/errors');
const { idParams, profileUpdate, createMentor, MENTOR_FIELDS, ROLES } = require('../schemas');
const supabaseAdmin = require('../services/supabaseAdmin');
const { loadProfile } = require('./me');

const router = express.Router();
router.use(requireRole('admin'));

const isMentor = (role) => role === 'guider' || role === 'tutor';

// Loads the target user and refuses changes that would break the public demo or lock the admin out.
async function target(req, { allowSelf = false } = {}) {
  const user = await one('SELECT * FROM users WHERE id = $1', [req.params.id]);
  if (!user) throw notFound('User not found.');
  if (!allowSelf && user.id === req.user.id) throw badRequest("You can't do that to your own account.");
  if (env.DEMO_MODE && user.is_demo) throw forbidden('Demo accounts are read-only so the demo keeps working for everyone.');
  return user;
}

router.get('/stats', async (_req, res) => {
  const row = await one(`SELECT
    (SELECT count(*)::int FROM users WHERE role = 'student') AS students,
    (SELECT count(*)::int FROM users WHERE role = 'guider' AND status = 'approved') AS guiders,
    (SELECT count(*)::int FROM users WHERE role = 'tutor' AND status = 'approved') AS tutors,
    (SELECT count(*)::int FROM users WHERE status = 'pending') AS pending,
    (SELECT count(*)::int FROM resources) AS resources,
    (SELECT count(*)::int FROM announcements) AS announcements,
    (SELECT count(*)::int FROM messages) AS messages,
    (SELECT count(*)::int FROM news_items) AS news`);
  res.json(row);
});

const listQuery = z.object({
  role: z.enum(ROLES).optional(),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  search: z.string().trim().max(80).optional(),
});

router.get('/users', validate({ query: listQuery }), async (req, res) => {
  const { role, status, search } = req.validQuery;
  const where = [];
  const params = [];
  if (role) where.push(`u.role = $${params.push(role)}`);
  if (status) where.push(`u.status = $${params.push(status)}`);
  if (search) {
    const n = params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(u.name ILIKE $${n} OR u.email ILIKE $${n})`);
  }
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.rejection_reason, u.photo, u.profile_locked, u.is_demo,
            u.created_at, u.auth_id IS NOT NULL AS can_sign_in, m.field, m.category, m.city
     FROM users u LEFT JOIN mentor_profiles m ON m.user_id = u.id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY (u.status = 'pending') DESC, u.created_at DESC LIMIT 500`,
    params,
  );
  res.json(rows);
});

router.get('/users/:id', validate({ params: idParams }), async (req, res) => {
  if (!(await one('SELECT 1 FROM users WHERE id = $1', [req.params.id]))) throw notFound('User not found.');
  res.json(await loadProfile(req.params.id));
});

router.put('/users/:id/approve', validate({ params: idParams }), async (req, res) => {
  const user = await target(req);
  if (user.status === 'approved') throw badRequest('This account is already approved.');
  await query("UPDATE users SET status = 'approved', rejection_reason = NULL WHERE id = $1", [user.id]);
  res.json(await loadProfile(user.id));
});

router.put(
  '/users/:id/reject',
  validate({ params: idParams, body: z.object({ reason: z.string().trim().min(3, 'Give the applicant a reason').max(300) }) }),
  async (req, res) => {
    const user = await target(req);
    if (user.role === 'admin') throw badRequest("Admins can't be rejected.");
    await query("UPDATE users SET status = 'rejected', rejection_reason = $2 WHERE id = $1", [user.id, req.body.reason]);
    res.json(await loadProfile(user.id));
  },
);

// Admins can fix any profile, including locked ones.
router.patch('/users/:id', validate({ params: idParams, body: profileUpdate }), async (req, res) => {
  const user = await target(req, { allowSelf: true });
  const body = req.body;
  await transaction(async (client) => {
    const account = ['name', 'phone', 'bio', 'school', 'class_level'].filter((f) => f in body);
    if (account.length) {
      await client.query(`UPDATE users SET ${account.map((f, i) => `${f} = $${i + 2}`).join(', ')} WHERE id = $1`, [
        user.id,
        ...account.map((f) => body[f]),
      ]);
    }
    const fields = MENTOR_FIELDS.filter((f) => f in body);
    if (isMentor(user.role) && fields.length) {
      await client.query(
        `INSERT INTO mentor_profiles (user_id, ${fields.join(', ')}) VALUES ($1, ${fields.map((_, i) => `$${i + 2}`).join(', ')})
         ON CONFLICT (user_id) DO UPDATE SET updated_at = now(), ${fields.map((f) => `${f} = EXCLUDED.${f}`).join(', ')}`,
        [user.id, ...fields.map((f) => body[f])],
      );
    }
  });
  res.json(await loadProfile(user.id));
});

router.put('/users/:id/lock', validate({ params: idParams, body: z.object({ locked: z.boolean() }) }), async (req, res) => {
  const user = await target(req, { allowSelf: true });
  await query('UPDATE users SET profile_locked = $2 WHERE id = $1', [user.id, req.body.locked]);
  res.json(await loadProfile(user.id));
});

router.put('/users/:id/role', validate({ params: idParams, body: z.object({ role: z.enum(ROLES) }) }), async (req, res) => {
  const user = await target(req);
  await transaction(async (client) => {
    await client.query('UPDATE users SET role = $2 WHERE id = $1', [user.id, req.body.role]);
    if (isMentor(req.body.role)) {
      await client.query('INSERT INTO mentor_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.id]);
    }
  });
  res.json(await loadProfile(user.id));
});

router.delete('/users/:id', validate({ params: idParams }), async (req, res) => {
  const user = await target(req);
  if (user.auth_id && env.supabaseAdminEnabled) await supabaseAdmin.deleteAuthUser(user.auth_id);
  await query('DELETE FROM users WHERE id = $1', [user.id]);
  res.status(204).end();
});

// Creates a guider or tutor who can sign in straight away with a one-time password that is
// shown to the admin once and never stored.
router.post('/mentors', validate({ body: createMentor }), async (req, res) => {
  const { email, role, name, phone, bio } = req.body;
  if (await one('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email])) {
    throw conflict('An account with this email already exists.');
  }
  const password = supabaseAdmin.tempPassword();
  const auth = await supabaseAdmin.createAuthUser({ email, password, name });
  if (!auth.created) throw conflict('This email is already registered in Supabase Auth.');

  try {
    const user = await transaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO users (auth_id, name, email, role, status, phone, bio) VALUES ($1, $2, $3, $4, 'approved', $5, $6) RETURNING *`,
        [auth.id, name, email, role, phone ?? null, bio ?? null],
      );
      const fields = MENTOR_FIELDS.filter((f) => req.body[f] != null);
      await client.query(
        `INSERT INTO mentor_profiles (user_id${fields.map((f) => `, ${f}`).join('')})
         VALUES ($1${fields.map((_, i) => `, $${i + 2}`).join('')})`,
        [rows[0].id, ...fields.map((f) => req.body[f])],
      );
      return rows[0];
    });
    res.status(201).json({ user: await loadProfile(user.id), tempPassword: password });
  } catch (err) {
    await supabaseAdmin.deleteAuthUser(auth.id).catch(() => {});
    throw err;
  }
});

module.exports = router;
