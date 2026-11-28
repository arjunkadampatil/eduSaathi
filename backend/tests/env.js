process.env.NODE_ENV = 'test';
process.env.SUPABASE_JWT_SECRET = 'test-only-jwt-secret-that-is-long-enough-1234';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.DEMO_MODE = 'false';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.GEMINI_API_KEY;
