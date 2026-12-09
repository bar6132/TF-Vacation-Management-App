import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

vi.mock('@/api/endpoints.js', () => ({ authApi: { me: vi.fn(), login: vi.fn() } }));

import { authGuard } from '@/router/index.js';
import { useAuthStore } from '@/stores/auth.js';

const route = (path, meta = {}) => ({ path, fullPath: path, meta });

describe('route guard', () => {
  let auth;
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    auth = useAuthStore();
  });

  it('sends anonymous visitors to the login page, remembering where they wanted to go', async () => {
    expect(await authGuard(route('/calendar'))).toEqual({ name: 'login', query: { redirect: '/calendar' } });
    expect(await authGuard(route('/'))).toEqual({ name: 'login', query: {} });
  });

  it('lets anonymous visitors see the login page only', async () => {
    expect(await authGuard(route('/login', { public: true }))).toBe(true);
  });

  it('keeps requesters out of validator pages and vice versa', async () => {
    auth.token = 't';
    auth.user = { id: 1, role: 'REQUESTER' };
    expect(await authGuard(route('/review', { role: 'VALIDATOR' }))).toBe('/requests');
    expect(await authGuard(route('/requests', { role: 'REQUESTER' }))).toBe(true);
    expect(await authGuard(route('/calendar'))).toBe(true);

    auth.user = { id: 2, role: 'VALIDATOR' };
    expect(await authGuard(route('/requests', { role: 'REQUESTER' }))).toBe('/review');
  });

  it('redirects a logged-in user away from /login', async () => {
    auth.token = 't';
    auth.user = { id: 2, role: 'VALIDATOR' };
    expect(await authGuard(route('/login', { public: true }))).toBe('/review');
  });
});
