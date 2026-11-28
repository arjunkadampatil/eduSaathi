import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('./supabase', () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: 'tok-123' } } })) } },
}));

const { api, ApiError, qs } = await import('./api');
const { chatStamp, timeAgo } = await import('./format');

describe('api client', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('sends the Supabase access token and JSON body', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201 }));
    await expect(api.post('/api/messages', { content: 'hi' })).resolves.toEqual({ ok: true });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/messages');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok-123', 'Content-Type': 'application/json' });
    expect(init.body).toBe('{"content":"hi"}');
  });

  it('turns API errors into ApiError with field errors and codes', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Please check the highlighted fields.', code: 'X', details: [{ path: 'name', message: 'Too short' }] } }), { status: 400 }),
    );
    const err = await api.put('/api/me', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, code: 'X', message: 'Please check the highlighted fields.' });
    expect(err.fieldErrors).toEqual({ name: 'Too short' });
  });

  it('explains network failures (e.g. a sleeping free-tier API)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api.get('/api/guiders')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/waking up/) });
  });

  it('returns null for 204 responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api.delete('/api/resources/1')).resolves.toBeNull();
  });

  it('builds query strings without empty or "All" values', () => {
    expect(qs({ search: 'jee main', category: 'All', class_level: '', medium: 'hindi' })).toBe('?search=jee+main&medium=hindi');
    expect(qs({})).toBe('');
  });
});

describe('formatting', () => {
  const now = new Date('2026-11-28T12:00:00Z').getTime();

  it('describes relative times in English and Hindi', () => {
    expect(timeAgo('2026-11-28T11:55:00Z', 'en', now)).toBe('5 minutes ago');
    expect(timeAgo('2026-11-26T12:00:00Z', 'en', now)).toBe('2 days ago');
    expect(timeAgo('2026-11-25T12:00:00Z', 'hi', now)).toMatch(/3 दिन/);
  });

  it('shows a time for today and a date for older messages', () => {
    const today = new Date('2026-11-28T09:30:00');
    expect(chatStamp('2026-11-28T08:00:00', 'en', today)).toMatch(/8:00/);
    expect(chatStamp('2026-11-20T08:00:00', 'en', today)).toMatch(/20 Nov/);
  });
});
