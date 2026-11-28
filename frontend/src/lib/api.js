import { supabase } from './supabase';

export class ApiError extends Error {
  constructor(status, message, body) {
    super(message);
    this.status = status;
    this.code = body?.error?.code;
    this.details = body?.error?.details ?? [];
  }

  // { "class_level": "Number must be ...", "resources.1.url": "..." }
  get fieldErrors() {
    return Object.fromEntries(this.details.map((d) => [d.path, d.message]));
  }
}

async function request(method, path, body, { form = false } = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers = {};
  if (session) headers.Authorization = `Bearer ${session.access_token}`;
  let payload;
  if (form) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Could not reach the server. It may be waking up, so try again in a few seconds.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? `Request failed (${res.status})`, data);
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
  upload: (path, formData) => request('POST', path, formData, { form: true }),
};

export function qs(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'All') search.set(k, v);
  });
  const s = search.toString();
  return s ? `?${s}` : '';
}
