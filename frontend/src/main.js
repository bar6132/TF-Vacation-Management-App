import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { createAppRouter } from './router/index.js';
import { setAuthHandlers } from './api/http.js';
import { useAuthStore } from './stores/auth.js';
import './style.css';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);

const router = createAppRouter();
const auth = useAuthStore();

// Axios needs the token, and must send the user back to /login when it expires.
setAuthHandlers({
  getToken: () => auth.token,
  onUnauthorized: () => {
    auth.logout();
    if (router.currentRoute.value.name !== 'login') router.push({ name: 'login' });
  },
});

app.use(router);
app.mount('#app');
