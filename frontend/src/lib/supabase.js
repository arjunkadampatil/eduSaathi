const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(url && key);

const STORAGE_KEY = 'edusaathi-auth';

// supabase-js is ~60 KB gzipped, so anonymous visitors never download it: it loads only when a
// session is stored, an auth link was opened, or someone starts to sign in.
export function hasStoredSession() {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

export function isAuthRedirect() {
  const { hash, search } = window.location;
  return /access_token=|type=recovery|error_description=/.test(hash) || /[?&]code=/.test(search);
}

let clientPromise;

// The client is only used for sign-in, sign-up and password flows. All data goes through the
// API, and the database refuses direct reads with this public key.
export function getSupabase() {
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url || 'http://localhost:54321', key || 'not-configured', {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: STORAGE_KEY },
    }),
  );
  return clientPromise;
}

export async function getAccessToken() {
  if (!clientPromise && !hasStoredSession()) return null;
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
