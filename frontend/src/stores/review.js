import { reactive, ref } from 'vue';
import { defineStore } from 'pinia';
import { userApi, vacationApi } from '@/api/endpoints.js';

/** Validator side: all requests with status/user filters and pagination. */
export const useReviewStore = defineStore('review', () => {
  const items = ref([]);
  const total = ref(0);
  const users = ref([]);
  const loading = ref(false);
  const filters = reactive({ status: 'ALL', userId: 'ALL', page: 1, pageSize: 10 });
  let latest = 0; // ignore out-of-order responses when filters change quickly

  async function load() {
    const ticket = ++latest;
    loading.value = true;
    try {
      const params = { page: filters.page, pageSize: filters.pageSize };
      if (filters.status !== 'ALL') params.status = filters.status;
      if (filters.userId !== 'ALL') params.userId = filters.userId;
      const result = await vacationApi.all(params);
      if (ticket !== latest) return;
      // The last row of the last page was just actioned: step back to the new last page.
      const lastPage = Math.max(1, Math.ceil(result.total / filters.pageSize));
      if (!result.items.length && filters.page > lastPage) {
        filters.page = lastPage;
        return load();
      }
      items.value = result.items;
      total.value = result.total;
    } finally {
      if (ticket === latest) loading.value = false;
    }
  }

  function reset() {
    latest++; // drop any response still in flight
    items.value = [];
    total.value = 0;
    users.value = [];
    loading.value = false;
    Object.assign(filters, { status: 'ALL', userId: 'ALL', page: 1 });
  }

  async function loadUsers() {
    if (users.value.length) return;
    users.value = (await userApi.list()).filter((u) => u.role === 'REQUESTER');
  }

  /** Changing a filter always returns to page 1. */
  function setFilter(key, value) {
    filters[key] = value;
    filters.page = 1;
    return load();
  }

  function setPage(page) {
    filters.page = page;
    return load();
  }

  const approve = async (id, comment) => {
    await vacationApi.approve(id, comment);
    await load();
  };

  const reject = async (id, comment) => {
    await vacationApi.reject(id, comment);
    await load();
  };

  return { items, total, users, loading, filters, load, loadUsers, setFilter, setPage, approve, reject, reset };
});
