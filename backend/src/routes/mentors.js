const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db/pool');
const { optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { notFound } = require('../middleware/errors');
const { idParams } = require('../schemas');

const PUBLIC_COLUMNS = `u.id, u.name, u.photo, u.role, u.bio, u.created_at,
  m.field, m.designation, m.city, m.category, m.subject, m.experience, m.mentor_type,
  m.tenth_marks, m.tenth_board, m.twelfth_marks, m.twelfth_board, m.achievements`;
// Phone numbers and emails are only shown to signed-in, approved users.
const CONTACT_COLUMNS = 'u.email, u.phone, m.whatsapp, m.linkedin';

const listQuery = z.object({
  search: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
});

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

// Guiders and tutors share one profile table; `scope` is the SQL that picks who is listed.
function directory({ scope, searchColumns }) {
  const router = express.Router();

  router.get('/', validate({ query: listQuery }), async (req, res) => {
    const { search, category } = req.validQuery;
    const where = [scope, "u.status = 'approved'"];
    const params = [];
    if (category && category !== 'All') {
      params.push(category);
      where.push(`m.category ILIKE $${params.length}`);
    }
    if (search) {
      params.push(`%${escapeLike(search)}%`);
      where.push(`(${searchColumns.map((c) => `${c} ILIKE $${params.length}`).join(' OR ')})`);
    }
    const { rows } = await query(
      `SELECT ${PUBLIC_COLUMNS} FROM users u LEFT JOIN mentor_profiles m ON m.user_id = u.id
       WHERE ${where.join(' AND ')} ORDER BY u.created_at DESC, u.name LIMIT 200`,
      params,
    );
    res.json(rows);
  });

  router.get('/categories', async (_req, res) => {
    const { rows } = await query(
      `SELECT m.category AS name, count(*)::int AS count FROM users u JOIN mentor_profiles m ON m.user_id = u.id
       WHERE ${scope} AND u.status = 'approved' AND m.category IS NOT NULL
       GROUP BY m.category ORDER BY count DESC, name`,
    );
    res.json(rows);
  });

  router.get('/:id', optionalAuth, validate({ params: idParams }), async (req, res) => {
    const canSeeContact = req.user?.status === 'approved';
    const person = await one(
      `SELECT ${PUBLIC_COLUMNS}${canSeeContact ? `, ${CONTACT_COLUMNS}` : ''}
       FROM users u LEFT JOIN mentor_profiles m ON m.user_id = u.id
       WHERE u.id = $1 AND ${scope} AND u.status = 'approved'`,
      [req.params.id],
    );
    if (!person) throw notFound('This profile does not exist or is no longer listed.');
    res.json({ ...person, contactHidden: !canSeeContact });
  });

  return router;
}

const guiders = directory({
  scope: "u.role = 'guider'",
  searchColumns: ['u.name', 'm.field', 'm.city', 'm.designation', 'm.category'],
});

const tutors = directory({
  scope: "(u.role = 'tutor' OR (u.role = 'guider' AND m.mentor_type = 'tutor_mentor'))",
  searchColumns: ['u.name', 'm.subject', 'm.field', 'm.city'],
});

module.exports = { guiders, tutors };
