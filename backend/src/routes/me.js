const express = require('express');
const multer = require('multer');
const env = require('../config/env');
const { query, one, transaction } = require('../db/pool');
const { requireAuth, signedIn } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { badRequest, forbidden } = require('../middleware/errors');
const { profileUpdate, MENTOR_FIELDS } = require('../schemas');
const { uploadAvatar } = require('../services/supabaseAdmin');

const router = express.Router();
const isMentor = (role) => role === 'guider' || role === 'tutor';

async function loadProfile(userId) {
  const user = await one(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.rejection_reason, u.photo, u.phone, u.bio, u.school,
            u.class_level, u.profile_locked, u.is_demo, u.created_at,
            (SELECT count(*)::int FROM messages x WHERE x.receiver_id = u.id AND NOT x.is_read) AS unread_messages
     FROM users u WHERE u.id = $1`,
    [userId],
  );
  if (isMentor(user.role)) {
    const profile = await one(`SELECT ${MENTOR_FIELDS.join(', ')} FROM mentor_profiles WHERE user_id = $1`, [userId]);
    Object.assign(user, profile || {});
  }
  return user;
}

// Pending and rejected users can call this too, so the app can explain their status.
router.get('/', requireAuth, async (req, res) => {
  res.json(await loadProfile(req.user.id));
});

// Students edit freely. Guiders and tutors get one edit after approval (their details are what
// the admin verified); after that an admin has to unlock the profile.
router.put('/', signedIn, validate({ body: profileUpdate }), async (req, res) => {
  const { role, profile_locked: locked, id } = req.user;
  if (isMentor(role) && locked) {
    throw forbidden('Your profile is locked after its one allowed edit. Ask an admin to unlock it.', 'PROFILE_LOCKED');
  }
  const body = req.body;
  await transaction(async (client) => {
    const account = ['name', 'phone', 'bio', 'school', 'class_level'].filter((f) => f in body);
    if (account.length) {
      await client.query(
        `UPDATE users SET ${account.map((f, i) => `${f} = $${i + 2}`).join(', ')} WHERE id = $1`,
        [id, ...account.map((f) => body[f])],
      );
    }
    if (isMentor(role)) {
      const fields = MENTOR_FIELDS.filter((f) => f in body);
      await client.query(
        `INSERT INTO mentor_profiles (user_id${fields.map((f) => `, ${f}`).join('')})
         VALUES ($1${fields.map((_, i) => `, $${i + 2}`).join('')})
         ON CONFLICT (user_id) DO UPDATE SET updated_at = now()${fields.map((f) => `, ${f} = EXCLUDED.${f}`).join('')}`,
        [id, ...fields.map((f) => body[f])],
      );
      // Shared demo accounts stay editable so every visitor can try the form.
      if (!(env.DEMO_MODE && req.user.is_demo)) {
        await client.query('UPDATE users SET profile_locked = true WHERE id = $1', [id]);
      }
    }
  });
  res.json(await loadProfile(id));
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
      ? cb(null, true)
      : cb(badRequest('Photo must be a JPG, PNG or WebP image.')),
});

router.post('/photo', signedIn, upload.single('photo'), async (req, res) => {
  if (!req.file) throw badRequest('Choose a photo to upload.');
  const url = await uploadAvatar(req.user.id, req.file.buffer, req.file.mimetype);
  await query('UPDATE users SET photo = $2 WHERE id = $1', [req.user.id, url]);
  res.json({ photo: url });
});

module.exports = router;
module.exports.loadProfile = loadProfile;
