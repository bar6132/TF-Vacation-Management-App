import { ref } from 'vue';
import { defineStore } from 'pinia';
import { vacationApi } from '@/api/endpoints.js';

/** Requester side: my requests + my vacation balance. */
export const useVacationStore = defineStore('vacations', () => {
  const mine = ref([]);
  const balance = ref(null);
  const loading = ref(false);

  async function load() {
    loading.value = true;
    try {
      [mine.value, balance.value] = await Promise.all([vacationApi.mine(), vacationApi.balance()]);
    } finally {
      loading.value = false;
    }
  }

  // Mutations reload from the server: the balance and statuses are computed there.
  async function create(payload) {
    await vacationApi.create(payload);
    await load();
  }

  async function update(id, payload) {
    await vacationApi.update(id, payload);
    await load();
  }

  async function cancel(id) {
    await vacationApi.cancel(id);
    await load();
  }

  function reset() {
    mine.value = [];
    balance.value = null;
    loading.value = false;
  }

  return { mine, balance, loading, load, create, update, cancel, reset };
});
