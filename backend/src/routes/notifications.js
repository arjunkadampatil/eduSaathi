const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db/pool');
const { requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { newsRefreshLimiter } = require('../middleware/rateLimit');
const { notFound, badRequest, AppError } = require('../middleware/errors');
const { announcement, idParams } = require('../schemas');
const news = require('../services/news');

const router = express.Router();
const admin = requireRole('admin');

// Pinned announcements written by admins.
router.get('/', async (_req, res) => {
  const { rows } = await query(
    `SELECT a.id, a.title, a.description, a.link, a.created_at, u.name AS author
     FROM announcements a LEFT JOIN users u ON u.id = a.created_by ORDER BY a.created_at DESC LIMIT 50`,
  );
  res.json(rows);
});

router.post('/', admin, validate({ body: announcement }), async (req, res) => {
  const row = await one(
    'INSERT INTO announcements (title, description, link, created_by) VALUES ($1, $2, $3, $4) RETURNING *',
    [req.body.title, req.body.description ?? null, req.body.link ?? null, req.user.id],
  );
  res.status(201).json(row);
});

router.delete('/:id', admin, validate({ params: idParams }), async (req, res) => {
  const { rowCount } = await query('DELETE FROM announcements WHERE id = $1', [req.params.id]);
  if (!rowCount) throw notFound('Announcement not found.');
  res.status(204).end();
});

// Exam and scholarship news copied from official sites; Gemini only writes the summaries.
const category = z.string().refine(news.isCategory, 'Unknown news category');

router.get('/ai/categories', async (_req, res) => {
  res.json(await news.listCategories());
});

router.get('/ai', validate({ query: z.object({ category }) }), async (req, res) => {
  res.json(await news.getNews(req.validQuery.category));
});

router.post('/ai/refresh', newsRefreshLimiter, admin, validate({ body: z.object({ category }) }), async (req, res) => {
  try {
    const count = await news.refreshCategory(req.body.category);
    res.json({ category: req.body.category, count });
  } catch (err) {
    if (/switched off/.test(err.message)) throw badRequest('News fetching is switched off on this server.');
    throw new AppError(502, `Could not fetch news right now: ${err.message.slice(0, 120)}`);
  }
});

router.delete('/ai/:id', admin, validate({ params: idParams }), async (req, res) => {
  const { rowCount } = await query('DELETE FROM news_items WHERE id = $1', [req.params.id]);
  if (!rowCount) throw notFound('News item not found.');
  res.status(204).end();
});

module.exports = router;
