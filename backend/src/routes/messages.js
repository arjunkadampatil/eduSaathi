const express = require('express');
const { z } = require('zod');
const { query, one } = require('../db/pool');
const { signedIn } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { writeLimiter } = require('../middleware/rateLimit');
const { notFound, forbidden } = require('../middleware/errors');
const { message, id } = require('../schemas');
const { emitToUser } = require('../services/realtime');

const router = express.Router();
router.use(signedIn);

const peerParams = z.object({ peerId: id });

// Anyone may write to a guider or tutor. Everyone else (e.g. a student) can only be messaged
// as a reply, so mentors can't cold-message students and students can't spam each other.
async function canMessage(sender, receiver) {
  if (sender.role === 'admin' || ['guider', 'tutor', 'admin'].includes(receiver.role)) return true;
  return Boolean(await one('SELECT 1 FROM messages WHERE sender_id = $1 AND receiver_id = $2 LIMIT 1', [receiver.id, sender.id]));
}

const findPeer = (peerId) =>
  one("SELECT id, name, role, photo FROM users WHERE id = $1 AND status = 'approved'", [peerId]);

router.get('/conversations', async (req, res) => {
  const { rows } = await query(
    `WITH mine AS (
       SELECT CASE WHEN sender_id = $1 THEN receiver_id ELSE sender_id END AS peer_id, content, created_at, sender_id, id
       FROM messages WHERE sender_id = $1 OR receiver_id = $1
     ), last AS (
       SELECT DISTINCT ON (peer_id) * FROM mine ORDER BY peer_id, created_at DESC, id DESC
     )
     SELECT u.id AS peer_id, u.name, u.role, u.photo, l.content AS last_message, l.created_at AS last_at,
            l.sender_id = $1 AS last_from_me,
            (SELECT count(*)::int FROM messages x WHERE x.sender_id = u.id AND x.receiver_id = $1 AND NOT x.is_read) AS unread
     FROM last l JOIN users u ON u.id = l.peer_id
     ORDER BY l.created_at DESC`,
    [req.user.id],
  );
  res.json(rows);
});

router.get('/:peerId', validate({ params: peerParams }), async (req, res) => {
  const peer = await findPeer(req.params.peerId);
  if (!peer) throw notFound('This person is not available to chat.');
  const { rows } = await query(
    `SELECT * FROM (
       SELECT id, sender_id, receiver_id, content, is_read, created_at FROM messages
       WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)
       ORDER BY created_at DESC, id DESC LIMIT 200
     ) recent ORDER BY created_at, id`,
    [req.user.id, peer.id],
  );
  res.json({ peer, canMessage: await canMessage(req.user, peer), messages: rows });
});

router.post('/', writeLimiter, validate({ body: message }), async (req, res) => {
  const peer = await findPeer(req.body.receiver_id);
  if (!peer || peer.id === req.user.id) throw notFound('This person is not available to chat.');
  if (!(await canMessage(req.user, peer))) throw forbidden('You can reply to students once they message you.');
  const saved = await one(
    `INSERT INTO messages (sender_id, receiver_id, content) VALUES ($1, $2, $3)
     RETURNING id, sender_id, receiver_id, content, is_read, created_at`,
    [req.user.id, peer.id, req.body.content],
  );
  const payload = { ...saved, sender_name: req.user.name };
  emitToUser(peer.id, 'message:new', payload);
  emitToUser(req.user.id, 'message:new', payload);
  res.status(201).json(saved);
});

router.put('/:peerId/read', validate({ params: peerParams }), async (req, res) => {
  const { rowCount } = await query(
    'UPDATE messages SET is_read = true WHERE sender_id = $1 AND receiver_id = $2 AND NOT is_read',
    [req.params.peerId, req.user.id],
  );
  if (rowCount) emitToUser(req.params.peerId, 'message:read', { reader_id: req.user.id });
  res.json({ updated: rowCount });
});

module.exports = router;
