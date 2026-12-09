import { http } from './http.js';

const data = (promise) => promise.then((res) => res.data);

export const authApi = {
  login: (email, password) => data(http.post('/auth/login', { email, password })),
  me: () => data(http.get('/auth/me')),
};

export const vacationApi = {
  create: (payload) => data(http.post('/vacations', payload)),
  update: (id, payload) => data(http.patch(`/vacations/${id}`, payload)),
  cancel: (id) => http.delete(`/vacations/${id}`),
  mine: (params) => data(http.get('/vacations/mine', { params })),
  balance: () => data(http.get('/vacations/balance')),
  all: (params) => data(http.get('/vacations', { params })),
  approve: (id, comment) => data(http.post(`/vacations/${id}/approve`, { comment })),
  reject: (id, comment) => data(http.post(`/vacations/${id}/reject`, { comment })),
  conflicts: (id) => data(http.get(`/vacations/${id}/conflicts`)),
  history: (id) => data(http.get(`/vacations/${id}/history`)),
};

export const userApi = {
  list: () => data(http.get('/users')),
};

export const calendarApi = {
  list: (from, to) => data(http.get('/calendar', { params: { from, to } })),
  exportIcs: (from, to) => http.get('/calendar/export', { params: { from, to }, responseType: 'blob' }),
};

export const notificationApi = {
  list: () => data(http.get('/notifications')),
  readAll: () => http.post('/notifications/read-all'),
};
