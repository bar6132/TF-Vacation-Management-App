import { ref } from 'vue';
import { defineStore } from 'pinia';
import { notificationApi } from '@/api/endpoints.js';

export const useNotificationStore = defineStore('notifications', () => {
  const items = ref([]);
  const unread = ref(0);

  async function load() {
    const result = await notificationApi.list();
    items.value = result.items;
    unread.value = result.unread;
  }

  async function markAllRead() {
    await notificationApi.readAll();
    items.value = items.value.map((n) => ({ ...n, read: true }));
    unread.value = 0;
  }

  function clear() {
    items.value = [];
    unread.value = 0;
  }

  return { items, unread, load, markAllRead, clear };
});
