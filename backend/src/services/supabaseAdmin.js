const crypto = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const env = require('../config/env');
const { AppError } = require('../middleware/errors');

let client;

function admin() {
  if (!env.supabaseAdminEnabled) {
    throw new AppError(503, 'Supabase admin access is not configured on this server.');
  }
  client ??= createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

async function findAuthUserByEmail(email) {
  const target = email.toLowerCase();
  for (let page = 1; page < 50; page += 1) {
    const { data, error } = await admin().auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((u) => u.email?.toLowerCase() === target);
    if (match) return match;
    if (data.users.length < 200) return null;
  }
  return null;
}

// Creates a confirmed Supabase Auth account. Returns { id, created } so callers can tell a new
// account from one that already existed.
async function createAuthUser({ email, password, name }) {
  const { data, error } = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (!error) return { id: data.user.id, created: true };
  if (error.status === 422 || /already/i.test(error.message)) {
    const existing = await findAuthUserByEmail(email);
    if (existing) return { id: existing.id, created: false };
  }
  throw error;
}

async function setAuthPassword(authId, password) {
  const { error } = await admin().auth.admin.updateUserById(authId, { password });
  if (error) throw error;
}

async function deleteAuthUser(authId) {
  const { error } = await admin().auth.admin.deleteUser(authId);
  if (error && error.status !== 404) throw error;
}

const tempPassword = () => `Es-${crypto.randomBytes(6).toString('base64url')}`;

let bucketReady;
async function uploadAvatar(userId, buffer, contentType) {
  const storage = admin().storage;
  bucketReady ??= storage
    .createBucket(env.AVATAR_BUCKET, { public: true, fileSizeLimit: '2MB', allowedMimeTypes: ['image/*'] })
    .then(({ error }) => {
      if (error && !/exist/i.test(error.message)) throw error;
    })
    .catch((err) => {
      bucketReady = undefined;
      throw err;
    });
  await bucketReady;

  const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await storage.from(env.AVATAR_BUCKET).upload(path, buffer, { contentType, upsert: false });
  if (error) throw error;
  return storage.from(env.AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}

module.exports = { createAuthUser, setAuthPassword, deleteAuthUser, findAuthUserByEmail, tempPassword, uploadAvatar };
