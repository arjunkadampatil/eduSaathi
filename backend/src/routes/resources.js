const express = require('express');
const { z } = require('zod');
const { query, transaction } = require('../db/pool');
const { requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { notFound } = require('../middleware/errors');
const { resource, idParams } = require('../schemas');

const router = express.Router();
const admin = requireRole('admin');

const listQuery = z.object({
  category: z.string().trim().max(40).optional(),
  class_level: z.coerce.number().int().min(1).max(12).optional(),
  medium: z.enum(['english', 'hindi']).optional(),
  search: z.string().trim().max(80).optional(),
});

router.get('/', validate({ query: listQuery }), async (req, res) => {
  const { category, class_level: classLevel, medium, search } = req.validQuery;
  const where = [];
  const params = [];
  // Each condition uses `?` for its single value; it becomes that value's $n placeholder.
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  if (category && category !== 'All') add('category = ?', category);
  if (classLevel) add('class_level = ?', classLevel);
  if (medium) add('medium = ?', medium);
  if (search) add('(title ILIKE ? OR description ILIKE ? OR subject ILIKE ?)', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
  const { rows } = await query(
    `SELECT * FROM resources ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY category = 'NCERT' DESC, class_level DESC NULLS LAST, subject, medium, title LIMIT 1000`,
    params,
  );
  res.json(rows);
});

router.get('/categories', async (_req, res) => {
  const { rows } = await query('SELECT category AS name, count(*)::int AS count FROM resources GROUP BY category ORDER BY count DESC');
  res.json(rows);
});

const COLUMNS = ['title', 'category', 'url', 'description', 'subject', 'class_level', 'medium'];
const insertResource = (client, r) =>
  client.query(
    `INSERT INTO resources (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    COLUMNS.map((c) => r[c] ?? null),
  );

router.post('/', admin, validate({ body: resource }), async (req, res) => {
  const { rows } = await insertResource({ query }, req.body);
  res.status(201).json(rows[0]);
});

// Bulk import from the admin's spreadsheet upload. All rows are validated before any is saved.
router.post('/bulk', admin, validate({ body: z.object({ resources: z.array(resource).min(1).max(500) }) }), async (req, res) => {
  const created = await transaction(async (client) => {
    const out = [];
    for (const r of req.body.resources) out.push((await insertResource(client, r)).rows[0]);
    return out;
  });
  res.status(201).json({ created: created.length });
});

router.delete('/:id', admin, validate({ params: idParams }), async (req, res) => {
  const { rowCount } = await query('DELETE FROM resources WHERE id = $1', [req.params.id]);
  if (!rowCount) throw notFound('Resource not found.');
  res.status(204).end();
});

module.exports = router;
