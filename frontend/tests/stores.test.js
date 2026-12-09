import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

vi.mock('@/api/endpoints.js', () => ({
  authApi: { me: vi.fn(), login: vi.fn() },
  vacationApi: { all: vi.fn(), mine: vi.fn(), balance: vi.fn(), approve: vi.fn(), reject: vi.fn() },
  userApi: { list: vi.fn() },
  calendarApi: { list: vi.fn() },
  notificationApi: { list: vi.fn(), readAll: vi.fn() },
}));

import { authApi, vacationApi } from '@/api/endpoints.js';
import { useAuthStore } from '@/stores/auth.js';
import { useCalendarStore } from '@/stores/calendar.js';
import { useNotificationStore } from '@/stores/notifications.js';
import { useReviewStore } from '@/stores/review.js';
import { useVacationStore } from '@/stores/vacations.js';

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
  vi.clearAllMocks();
});

describe('review store pagination', () => {
  it('steps back to the last page when the last row of the last page is actioned', async () => {
    const review = useReviewStore();
    review.filters.page = 2;
    vacationApi.all
      .mockResolvedValueOnce({ items: [], total: 10 }) // page 2 is empty now: 10 rows / 10 per page
      .mockResolvedValueOnce({ items: [{ id: 1 }], total: 10 });

    await review.load();

    expect(review.filters.page).toBe(1);
    expect(vacationApi.all).toHaveBeenLastCalledWith({ page: 1, pageSize: 10 });
    expect(review.items).toEqual([{ id: 1 }]);
  });

  it('shows the empty state (page 1, no items) when nothing is left at all', async () => {
    const review = useReviewStore();
    vacationApi.all.mockResolvedValue({ items: [], total: 0 });
    await review.load();
    expect(review.filters.page).toBe(1);
    expect(vacationApi.all).toHaveBeenCalledTimes(1); // no reload loop
    expect(review.items).toEqual([]);
  });

  it('ignores a slow response that was overtaken by a newer one', async () => {
    const review = useReviewStore();
    let releaseSlow;
    vacationApi.all
      .mockImplementationOnce(() => new Promise((r) => (releaseSlow = () => r({ items: [{ id: 'old' }], total: 1 }))))
      .mockResolvedValueOnce({ items: [{ id: 'new' }], total: 1 });
    const slow = review.load();
    await review.load();
    releaseSlow();
    await slow;
    expect(review.items).toEqual([{ id: 'new' }]);
  });
});

describe('logout', () => {
  it('wipes every per-user store so the next account never sees the previous one', () => {
    const auth = useAuthStore();
    const vacations = useVacationStore();
    const review = useReviewStore();
    const calendar = useCalendarStore();
    const notifications = useNotificationStore();

    auth.token = 't';
    auth.user = { id: 1, role: 'REQUESTER' };
    vacations.mine = [{ id: 1 }];
    vacations.balance = { remaining: 3 };
    review.items = [{ id: 2 }];
    review.filters.status = 'PENDING';
    calendar.vacations = [{ id: 3 }];
    notifications.items = [{ id: 4 }];
    notifications.unread = 1;

    auth.logout();

    expect(auth.user).toBeNull();
    expect(localStorage.getItem('vacation.token')).toBeNull();
    expect(vacations.mine).toEqual([]);
    expect(vacations.balance).toBeNull();
    expect(review.items).toEqual([]);
    expect(review.filters.status).toBe('ALL');
    expect(calendar.vacations).toEqual([]);
    expect(notifications.items).toEqual([]);
    expect(notifications.unread).toBe(0);
  });
});

describe('auth.restore', () => {
  it('keeps the token when the server is just unreachable', async () => {
    localStorage.setItem('vacation.token', 'valid');
    setActivePinia(createPinia());
    const auth = useAuthStore();
    authApi.me.mockRejectedValue(Object.assign(new Error('Network Error'), { response: undefined }));
    await auth.restore();
    expect(auth.token).toBe('valid');
    expect(localStorage.getItem('vacation.token')).toBe('valid');
  });

  it('drops the token on a 401', async () => {
    localStorage.setItem('vacation.token', 'expired');
    setActivePinia(createPinia());
    const auth = useAuthStore();
    authApi.me.mockRejectedValue(Object.assign(new Error('401'), { response: { status: 401 } }));
    await auth.restore();
    expect(auth.token).toBeNull();
    expect(localStorage.getItem('vacation.token')).toBeNull();
  });
});
