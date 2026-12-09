import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { authApi } from '@/api/endpoints.js';
import { useCalendarStore } from '@/stores/calendar.js';
import { useNotificationStore } from '@/stores/notifications.js';
import { useReviewStore } from '@/stores/review.js';
import { useVacationStore } from '@/stores/vacations.js';

const TOKEN_KEY = 'vacation.token';

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY));
  const user = ref(null);

  const isAuthenticated = computed(() => Boolean(token.value && user.value));
  const isValidator = computed(() => user.value?.role === 'VALIDATOR');
  const homeRoute = computed(() => (isValidator.value ? '/review' : '/requests'));

  async function login(email, password) {
    const result = await authApi.login(email, password);
    token.value = result.token;
    user.value = result.user;
    localStorage.setItem(TOKEN_KEY, result.token);
  }

  /** Ends the session AND wipes every per-user store, so the next login never sees stale data. */
  function logout() {
    token.value = null;
    user.value = null;
    localStorage.removeItem(TOKEN_KEY);
    useVacationStore().reset();
    useReviewStore().reset();
    useCalendarStore().reset();
    useNotificationStore().clear();
  }

  /** On a page reload: verify the stored token with the server and load the user. */
  async function restore() {
    if (!token.value || user.value) return;
    try {
      user.value = await authApi.me();
    } catch (err) {
      // 401 already logged out via the HTTP interceptor; a network blip / 5xx must not drop a valid token.
      if (err?.response?.status === 401) logout();
    }
  }

  return { token, user, isAuthenticated, isValidator, homeRoute, login, logout, restore };
});
