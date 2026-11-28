import { io } from 'socket.io-client';
import { supabase } from './supabase';

// WebSockets can't go through Vercel's /api rewrite, so production connects to the API host
// directly. Locally the Vite dev server proxies /socket.io.
const URL = import.meta.env.VITE_SOCKET_URL || undefined;

let socket = null;

export function connectSocket() {
  if (socket) return socket;
  socket = io(URL, {
    // Called on every (re)connect, so a refreshed Supabase token is picked up automatically.
    auth: (cb) => supabase.auth.getSession().then(({ data }) => cb({ token: data.session?.access_token })),
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export const getSocket = () => socket;

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
