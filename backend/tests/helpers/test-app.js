import bcrypt from 'bcryptjs';
import { buildApp } from '../../src/compose.js';
import { ROLES } from '../../src/shared/constants.js';
import { MemoryAudit, MemoryNotifications, MemoryUsers, MemoryVacations } from './memory-repos.js';

export const TODAY = '2030-06-10'; // fixed clock: tests never depend on the real date
export const PASSWORD = 'Password123!';

const config = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  corsOrigin: '*',
  annualAllowanceDays: 20,
};

const silentLogger = { error() {}, warn() {}, log() {} };

/** Boots the real app on an ephemeral port with in-memory repositories. */
export async function startTestApp({ config: overrides = {}, now, checkDatabase, healthTimeoutMs } = {}) {
  const users = new MemoryUsers();
  const vacations = new MemoryVacations(users);
  const audit = new MemoryAudit();
  const notifications = new MemoryNotifications();

  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const seeded = {
    validator: users.add({ name: 'Vera Validator', email: 'vera@test.io', role: ROLES.VALIDATOR, passwordHash }),
    alice: users.add({ name: 'Alice', email: 'alice@test.io', role: ROLES.REQUESTER, passwordHash }),
    bob: users.add({ name: 'Bob', email: 'bob@test.io', role: ROLES.REQUESTER, passwordHash }),
  };

  const app = buildApp({
    config: { ...config, ...overrides },
    now,
    checkDatabase,
    healthTimeoutMs,
    clock: { today: () => TODAY },
    logger: silentLogger,
    repos: { users, vacations, audit, notifications },
  });
  const port = await app.listen(0);
  const baseUrl = `http://localhost:${port}`;

  /** Tiny HTTP client: `api(token).post('/api/x', body)` -> { status, body, headers }. */
  const api = (token) => {
    const call = async (method, path, body) => {
      const res = await fetch(baseUrl + path, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      const isJson = res.headers.get('content-type')?.includes('json');
      return { status: res.status, headers: res.headers, body: isJson && text ? JSON.parse(text) : text };
    };
    return {
      get: (p) => call('GET', p),
      post: (p, b = {}) => call('POST', p, b),
      patch: (p, b) => call('PATCH', p, b),
      delete: (p) => call('DELETE', p),
    };
  };

  const loginAs = async (email) => {
    const res = await api().post('/api/auth/login', { email, password: PASSWORD });
    return api(res.body.token);
  };

  return { app, api, loginAs, users: seeded, repos: { users, vacations, audit, notifications }, close: () => app.close() };
}
