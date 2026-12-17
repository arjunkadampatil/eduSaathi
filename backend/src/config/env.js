const path = require('node:path');
const { z } = require('zod');

require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });

const bool = (fallback) =>
  z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === 'true' || v === '1'));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default(''),

  SUPABASE_URL: z.string().url().optional().or(z.literal('').transform(() => undefined)),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  // Only needed for projects still on the legacy HS256 JWT secret; newer projects use JWKS.
  SUPABASE_JWT_SECRET: z.string().optional(),
  AVATAR_BUCKET: z.string().default('avatars'),

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-flash-latest'),
  NEWS_TTL_HOURS: z.coerce.number().positive().default(12),
  NEWS_FETCH_ENABLED: bool(true),

  DEMO_MODE: bool(false),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${issues}\nSee backend/.env.example.`);
  process.exit(1);
}

const env = parsed.data;
const corsOrigins = [env.CLIENT_URL, ...env.CORS_ORIGINS.split(',')]
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

module.exports = {
  ...env,
  corsOrigins,
  isProd: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  supabaseAdminEnabled: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
  newsEnabled: env.NEWS_FETCH_ENABLED,
  geminiEnabled: Boolean(env.GEMINI_API_KEY),
  DEMO_PASSWORD: 'Demo@1234',
};
