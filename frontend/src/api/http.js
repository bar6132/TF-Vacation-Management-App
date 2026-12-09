import axios from 'axios';

export const http = axios.create({ baseURL: '/api' });

/**
 * The auth store registers itself here (see main.js). This keeps the HTTP layer free of
 * a circular import on the store.
 */
let handlers = { getToken: () => null, onUnauthorized: () => {} };
export const setAuthHandlers = (next) => (handlers = next);

http.interceptors.request.use((config) => {
  const token = handlers.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin) handlers.onUnauthorized();
    return Promise.reject(error);
  },
);

/** Human readable message from an Axios error (API errors look like { error: { message } }). */
export function errorMessage(error) {
  if (error.response) return error.response.data?.error?.message ?? 'Request failed';
  return 'Cannot reach the server. Is the backend running?';
}
