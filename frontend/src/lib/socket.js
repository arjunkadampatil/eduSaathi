import { useSyncExternalStore } from 'react';
import { getAccessToken } from './supabase';

// WebSockets can't go through Vercel's /api rewrite, so production connects to the API host
// directly. Locally the Vite dev server proxies /socket.io.
const URL = import.meta.env.VITE_SOCKET_URL || undefined;

let socket = null;
let connecting = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

// socket.io-client loads only for signed-in users.
export function connectSocket() {
  if (socket || connecting) return;
  connecting = import('socket.io-client').then(({ io }) => {
    if (!connecting) return;
    socket = io(URL, {
      // Called on every (re)connect, so a refreshed Supabase token is picked up automatically.
      auth: (cb) => getAccessToken().then((token) => cb({ token })),
      transports: ['websocket', 'polling'],
    });
    connecting = null;
    notify();
  });
}

export function disconnectSocket() {
  connecting = null;
  socket?.disconnect();
  socket = null;
  notify();
}

export const getSocket = () => socket;

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Re-renders when the socket connects or goes away.
export function useSocket() {
  return useSyncExternalStore(subscribe, getSocket, () => null);
}
