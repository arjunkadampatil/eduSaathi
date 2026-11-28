import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabase, hasStoredSession, isAuthRedirect } from '../lib/supabase';
import { api, ApiError } from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';

const AuthContext = createContext(null);

export const homeFor = (role) => ({ admin: '/admin', guider: '/messages', tutor: '/messages' })[role] ?? '/';

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(() => (hasStoredSession() || isAuthRedirect() ? undefined : null));
  const subscribed = useRef(null);

  // Loads Supabase and follows its session. On start this only happens if there is a session to restore.
  const ensureAuth = useCallback(async () => {
    const supabase = await getSupabase();
    if (!subscribed.current) {
      subscribed.current = supabase.auth.onAuthStateChange((_event, next) => setSession(next)).data.subscription;
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
    }
    return supabase;
  }, []);

  useEffect(() => {
    if (hasStoredSession() || isAuthRedirect()) ensureAuth();
    return () => {
      subscribed.current?.unsubscribe();
      subscribed.current = null;
    };
  }, [ensureAuth]);

  const userId = session?.user?.id;
  const me = useQuery({
    queryKey: ['me', userId],
    queryFn: () => api.get('/api/me'),
    enabled: Boolean(userId),
    staleTime: 60_000,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });

  const user = me.data?.status === 'approved' ? me.data : null;

  useEffect(() => {
    if (user) connectSocket();
    else disconnectSocket();
  }, [user]);

  // A pending or rejected account can authenticate with Supabase but not use the app.
  useEffect(() => {
    if (me.data && me.data.status !== 'approved') getSupabase().then((supabase) => supabase.auth.signOut());
  }, [me.data]);

  const signIn = useCallback(
    async (email, password) => {
      const supabase = await ensureAuth();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new ApiError(400, error.message);
      const profile = await queryClient.fetchQuery({
        queryKey: ['me', data.user.id],
        queryFn: () => api.get('/api/me'),
      });
      if (profile.status !== 'approved') {
        await supabase.auth.signOut();
        const reason = profile.rejection_reason ? ` (${profile.rejection_reason})` : '';
        throw new ApiError(403, profile.status === 'pending' ? 'pending' : `rejected${reason}`, {
          error: { code: profile.status === 'pending' ? 'ACCOUNT_PENDING' : 'ACCOUNT_REJECTED' },
        });
      }
      return profile;
    },
    [queryClient, ensureAuth],
  );

  // Returns whether the account still has to confirm its email before it can sign in.
  const signUp = useCallback(async ({ name, email, password, asGuider, mentor }) => {
    const supabase = await ensureAuth();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: { full_name: name, ...(asGuider ? { requested_role: 'guider', mentor } : {}) },
      },
    });
    if (error) throw new ApiError(400, error.message);
    if (data.session) {
      // Email confirmation is off: create the app account now so the application is filed.
      await api.get('/api/me');
      if (asGuider) await supabase.auth.signOut();
    }
    return { needsConfirmation: !data.session };
  }, [ensureAuth]);

  const signOut = useCallback(async () => {
    await (await getSupabase()).auth.signOut();
    queryClient.removeQueries({ queryKey: ['me'] });
    queryClient.removeQueries({ queryKey: ['conversations'] });
  }, [queryClient]);

  const value = useMemo(() => {
    let status = 'loading';
    if (session === null) status = 'anonymous';
    else if (session && me.isError) status = 'error';
    else if (session && me.data) status = user ? 'authenticated' : 'anonymous';
    return {
      user,
      status,
      error: me.error,
      signIn,
      signUp,
      signOut,
      getClient: ensureAuth,
      refreshUser: () => me.refetch(),
      isAdmin: user?.role === 'admin',
    };
  }, [session, me, user, signIn, signUp, signOut, ensureAuth]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
