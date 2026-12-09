import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { authApi } from '@/api/endpoints.js';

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

  function logout() {
    token.value = null;
    user.value = null;
    localStorage.removeItem(TOKEN_KEY);
  }

  /** On a page reload: verify the stored token with the server and load the user. */
  async function restore() {
    if (!token.value || user.value) return;
    try {
      user.value = await authApi.me();
    } catch {
      logout();
    }
  }

  return { token, user, isAuthenticated, isValidator, homeRoute, login, logout, restore };
});
