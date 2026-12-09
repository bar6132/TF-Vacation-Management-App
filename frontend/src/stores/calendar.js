import { ref } from 'vue';
import { defineStore } from 'pinia';
import { calendarApi, vacationApi } from '@/api/endpoints.js';
import { addDaysIso, addMonthsIso, todayIso } from '@/lib/dates.js';
import { visibleRange } from '@/lib/calendar.js';

export const useCalendarStore = defineStore('calendar', () => {
  const view = ref('month'); // 'month' | 'week'
  const anchor = ref(todayIso()); // any date inside the visible period
  const vacations = ref([]);
  const loading = ref(false);
  let latest = 0;

  async function load() {
    const ticket = ++latest;
    loading.value = true;
    try {
      const { from, to } = visibleRange(view.value, anchor.value);
      const result = await calendarApi.list(from, to);
      if (ticket === latest) vacations.value = result;
    } finally {
      if (ticket === latest) loading.value = false;
    }
  }

  const step = (direction) => {
    anchor.value = view.value === 'week' ? addDaysIso(anchor.value, 7 * direction) : addMonthsIso(anchor.value, direction);
    return load();
  };

  const next = () => step(1);
  const prev = () => step(-1);

  function today() {
    anchor.value = todayIso();
    return load();
  }

  function setView(next) {
    view.value = next;
    return load();
  }

  /** Validators can decide straight from the calendar. */
  async function review(id, decision, comment) {
    await (decision === 'approve' ? vacationApi.approve(id, comment) : vacationApi.reject(id, comment));
    await load();
  }

  function reset() {
    latest++;
    view.value = 'month';
    anchor.value = todayIso();
    vacations.value = [];
    loading.value = false;
  }

  return { view, anchor, vacations, loading, load, next, prev, today, setView, review, reset };
});
