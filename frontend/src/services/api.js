import axios from 'axios';

const TOKEN_KEY = 'unieats_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Expired/invalid session: clear it and tell the app so it can log the user out cleanly.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const code = err.response?.data?.error?.code;
    if (err.response?.status === 401 && tokenStore.get() && ['TOKEN_EXPIRED', 'UNAUTHENTICATED'].includes(code)) {
      tokenStore.clear();
      window.dispatchEvent(new CustomEvent('unieats:session-expired', { detail: code }));
    }
    return Promise.reject(err);
  }
);

/** Turns any axios error into { message, fields } for display. */
export function parseError(err) {
  if (!err.response) {
    return { message: 'Cannot reach the server. Check your internet connection and try again.', fields: {} };
  }
  const e = err.response.data?.error || {};
  const fields = {};
  (e.details || []).forEach((d) => { if (d.field && !fields[d.field]) fields[d.field] = d.message; });
  return { message: e.message || 'Something went wrong. Please try again.', fields, code: e.code };
}

export default api;
