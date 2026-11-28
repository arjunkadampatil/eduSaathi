const { jwtVerify, createRemoteJWKSet, decodeProtectedHeader } = require('jose');
const env = require('../config/env');
const { one, transaction } = require('../db/pool');
const { mentorProfile, MENTOR_FIELDS } = require('../schemas');
const { unauthorized, forbidden, conflict } = require('./errors');

const issuer = env.SUPABASE_URL ? `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1` : undefined;
let jwks;

// Supabase signs access tokens either with the project's asymmetric signing keys (published as
// JWKS) or, on older projects, with a shared HS256 secret. Both are verified locally, so no
// request makes a round trip to Supabase.
async function verifyAccessToken(token) {
  let alg;
  try {
    ({ alg } = decodeProtectedHeader(token));
  } catch {
    throw unauthorized('Invalid session token.');
  }
  const options = { audience: 'authenticated', ...(issuer ? { issuer } : {}) };
  try {
    if (alg?.startsWith('HS')) {
      if (!env.SUPABASE_JWT_SECRET) throw new Error('SUPABASE_JWT_SECRET is not set');
      return (await jwtVerify(token, new TextEncoder().encode(env.SUPABASE_JWT_SECRET), options)).payload;
    }
    if (!issuer) throw new Error('SUPABASE_URL is not set');
    jwks ??= createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
    return (await jwtVerify(token, jwks, options)).payload;
  } catch (err) {
    if (!env.isTest && !/exp/.test(err.code || '')) console.warn('Token rejected:', err.message);
    throw unauthorized('Your session has expired. Please sign in again.');
  }
}

// Finds the app user for a Supabase account, creating it on first sign-in. The role always
// starts as student; asking to be a guider only files an application an admin must approve.
async function resolveUser(claims) {
  const existing = await one('SELECT * FROM users WHERE auth_id = $1', [claims.sub]);
  if (existing) return existing;
  if (!claims.email) throw unauthorized('This account has no email address.');

  const meta = claims.user_metadata || {};
  const wantsGuider = meta.requested_role === 'guider';
  const name = String(meta.full_name || meta.name || claims.email.split('@')[0])
    .trim()
    .slice(0, 100);

  try {
    return await transaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO users (auth_id, name, email, role, status)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (auth_id) DO NOTHING
         RETURNING *`,
        [claims.sub, name, claims.email, wantsGuider ? 'guider' : 'student', wantsGuider ? 'pending' : 'approved'],
      );
      const user = rows[0] ?? (await client.query('SELECT * FROM users WHERE auth_id = $1', [claims.sub])).rows[0];
      if (rows[0] && wantsGuider) {
        const parsed = mentorProfile.safeParse(meta.mentor || {});
        const profile = parsed.success ? parsed.data : {};
        const cols = MENTOR_FIELDS.filter((f) => profile[f] != null);
        await client.query(
          `INSERT INTO mentor_profiles (user_id${cols.map((c) => `, ${c}`).join('')})
           VALUES ($1${cols.map((_, i) => `, $${i + 2}`).join('')})`,
          [user.id, ...cols.map((c) => profile[c])],
        );
      }
      return user;
    });
  } catch (err) {
    if (err.code === '23505') throw conflict('An account with this email already exists.');
    throw err;
  }
}

function bearer(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function requireAuth(req, _res, next) {
  const token = bearer(req);
  if (!token) throw unauthorized();
  req.claims = await verifyAccessToken(token);
  req.user = await resolveUser(req.claims);
  next();
}

// Pending and rejected accounts can sign in to see their status but cannot use the app.
function requireApproved(req, _res, next) {
  const { status, rejection_reason: reason } = req.user;
  if (status === 'pending') throw forbidden('Your guider application is waiting for admin approval.', 'ACCOUNT_PENDING');
  if (status === 'rejected') {
    throw forbidden(`Your application was not approved.${reason ? ` Reason: ${reason}` : ''}`, 'ACCOUNT_REJECTED');
  }
  next();
}

// Public pages show more (e.g. contact details) to signed-in users; a stale token just means
// the visitor is treated as anonymous.
async function optionalAuth(req, _res, next) {
  const token = bearer(req);
  if (token) {
    try {
      req.claims = await verifyAccessToken(token);
      req.user = await resolveUser(req.claims);
    } catch {
      req.user = null;
    }
  }
  next();
}

const signedIn = [requireAuth, requireApproved];

const requireRole = (...roles) => [
  ...signedIn,
  (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  },
];

module.exports = { verifyAccessToken, resolveUser, requireAuth, requireApproved, optionalAuth, signedIn, requireRole };
