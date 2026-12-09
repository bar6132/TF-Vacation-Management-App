import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth.js';

export const routes = [
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('@/components/AppLayout.vue'),
    children: [
      { path: '', name: 'home', redirect: () => useAuthStore().homeRoute },
      { path: 'requests', name: 'requests', component: () => import('@/views/MyRequestsView.vue'), meta: { role: 'REQUESTER' } },
      { path: 'review', name: 'review', component: () => import('@/views/ReviewView.vue'), meta: { role: 'VALIDATOR' } },
      { path: 'calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue') },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

/**
 * Global guard: nothing but /login is reachable without a session, and each page is
 * limited to its role. (The backend enforces the same rules - this is only UX.)
 */
export async function authGuard(to) {
  const auth = useAuthStore();
  await auth.restore();

  if (to.meta.public) return auth.isAuthenticated ? auth.homeRoute : true;
  if (!auth.isAuthenticated) return { name: 'login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } };
  if (to.meta.role && to.meta.role !== auth.user.role) return auth.homeRoute;
  return true;
}

export function createAppRouter() {
  const router = createRouter({ history: createWebHistory(), routes });
  router.beforeEach(authGuard);
  return router;
}
