import { AppError } from '../../shared/errors.js';

const CHECK_TIMEOUT_MS = 2000;

/**
 * GET /api/health - 200 when the process is up and the database answers, 503 otherwise.
 * Public on purpose (monitors have no token), so it reveals nothing beyond "ok" /
 * "database unavailable", and a hung database cannot hang the probe (2 s timeout).
 *
 * @param {{ checkDatabase: () => Promise<unknown>, timeoutMs?: number }} deps
 */
export function healthModule({ checkDatabase, timeoutMs = CHECK_TIMEOUT_MS }) {
  async function health() {
    let timer;
    try {
      await Promise.race([
        checkDatabase(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        }),
      ]);
    } catch {
      throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
    } finally {
      clearTimeout(timer);
    }
    return { status: 'ok' };
  }

  return {
    name: 'health',
    handlers: { 'health.check': health },
    routes: [{ method: 'GET', path: '/api/health', request: 'health.check', public: true }],
  };
}
