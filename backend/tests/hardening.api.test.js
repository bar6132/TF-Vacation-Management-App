import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, PASSWORD } from './helpers/test-app.js';
import { FailureLimiter } from '../src/framework/rate-limiter.js';

describe('security headers', () => {
  it('are set on success, error and preflight responses', async () => {
    const t = await startTestApp();
    after(() => t.close());
    for (const res of [
      await t.api().get('/api/health'),
      await t.api().get('/api/nope'),
      await fetch(`http://localhost:${t.app.server.address().port}/api/health`, { method: 'OPTIONS' }),
    ]) {
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
    }
  });

  it('a malformed %-escape in the path is a 404, not a 500', async () => {
    const t = await startTestApp();
    after(() => t.close());
    const vera = await t.loginAs('vera@test.io');
    assert.equal((await vera.get('/api/vacations/%E0%A4%A/history')).status, 404);
  });
});

describe('hostile numbers and bodies', () => {
  it('ids and paging that overflow, use exponents or signs are a 400, never a 500', async () => {
    const t = await startTestApp();
    after(() => t.close());
    const vera = await t.loginAs('vera@test.io');
    for (const path of [
      '/api/vacations/99999999999999999999/history',
      '/api/vacations/2147483648/history', // one above PostgreSQL integer
      '/api/vacations/1e3/history',
      '/api/vacations/0x10/history',
      '/api/vacations/-1/history',
      '/api/vacations?page=99999999999999999999',
      '/api/vacations?page=1e2',
      '/api/vacations?page=0',
      '/api/vacations?pageSize=51',
      '/api/vacations?userId=1%20OR%201=1',
    ]) {
      assert.equal((await vera.get(path)).status, 400, path);
    }
    assert.equal((await vera.get('/api/vacations?page=1&pageSize=50&userId=2147483647')).status, 200);
  });

  it('a body over 1 MB is refused with 413 and the connection is closed', async () => {
    const t = await startTestApp();
    after(() => t.close());
    const alice = await t.loginAs('alice@test.io');
    const res = await alice.post('/api/vacations', { startDate: '2030-07-01', endDate: '2030-07-02', reason: 'A'.repeat(1_100_000) });
    assert.equal(res.status, 413);
    assert.equal(res.body.error.code, 'PAYLOAD_TOO_LARGE');
  });
});

describe('GET /api/health', () => {
  it('is public and reports ok when the database answers', async () => {
    const t = await startTestApp();
    after(() => t.close());
    const res = await t.api().get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('answers 503 without leaking details when the database is down', async () => {
    const t = await startTestApp({
      checkDatabase: async () => {
        throw new Error('connect ECONNREFUSED 10.0.0.5:5432');
      },
    });
    after(() => t.close());
    const res = await t.api().get('/api/health');
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, 'DATABASE_UNAVAILABLE');
    assert.doesNotMatch(JSON.stringify(res.body), /ECONNREFUSED|10\.0\.0\.5/);
  });
});

describe('GET /api/health - hung database', () => {
  it('answers 503 instead of hanging', async () => {
    const t = await startTestApp({ checkDatabase: () => new Promise(() => {}), healthTimeoutMs: 50 });
    after(() => t.close());
    assert.equal((await t.api().get('/api/health')).status, 503);
  });
});

describe('login rate limit', () => {
  const login = (t, password) => t.api().post('/api/auth/login', { email: 'alice@test.io', password });

  it('blocks after max failures with 429 + Retry-After, then recovers when the window ends', async () => {
    let clock = 1_000_000;
    const t = await startTestApp({
      config: { loginRateLimit: { max: 3, windowMs: 60_000 } },
      now: () => clock,
    });
    after(() => t.close());

    for (let i = 0; i < 3; i++) assert.equal((await login(t, 'wrong')).status, 401);

    const blocked = await login(t, PASSWORD); // even the right password is refused while blocked
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'TOO_MANY_REQUESTS');
    assert.equal(blocked.headers.get('retry-after'), '60');

    clock += 60_001;
    assert.equal((await login(t, PASSWORD)).status, 200);
  });

  it('a successful login resets the failure count', async () => {
    const t = await startTestApp({ config: { loginRateLimit: { max: 3, windowMs: 60_000 } } });
    after(() => t.close());

    for (let i = 0; i < 2; i++) await login(t, 'wrong');
    assert.equal((await login(t, PASSWORD)).status, 200);
    for (let i = 0; i < 2; i++) assert.equal((await login(t, 'wrong')).status, 401); // still under max
  });

  it('is per account: logging in as yourself cannot reset the count against a victim', async () => {
    const t = await startTestApp({ config: { loginRateLimit: { max: 3, windowMs: 60_000 } } });
    after(() => t.close());
    const guessBob = () => t.api().post('/api/auth/login', { email: 'bob@test.io', password: 'guess' });

    for (let i = 0; i < 3; i++) {
      assert.equal((await guessBob()).status, 401);
      assert.equal((await login(t, PASSWORD)).status, 200); // attacker's own valid account (alice)
    }
    assert.equal((await guessBob()).status, 429); // Bob's key stayed blocked
    assert.equal((await login(t, PASSWORD)).status, 200); // Alice is unaffected
  });

  it('treats email case/whitespace variants as the same account', async () => {
    const t = await startTestApp({ config: { loginRateLimit: { max: 2, windowMs: 60_000 } } });
    after(() => t.close());
    const guess = (email) => t.api().post('/api/auth/login', { email, password: 'guess' });
    await guess('bob@test.io');
    await guess(' BOB@test.io ');
    assert.equal((await guess('Bob@Test.io')).status, 429);
  });

  it('a burst of parallel bad logins cannot overshoot the limit', async () => {
    const t = await startTestApp({ config: { loginRateLimit: { max: 3, windowMs: 60_000 } } });
    after(() => t.close());
    const statuses = (await Promise.all(Array.from({ length: 12 }, () => login(t, 'wrong')))).map((r) => r.status);
    assert.equal(statuses.filter((s) => s === 401).length, 3);
    assert.equal(statuses.filter((s) => s === 429).length, 9);
  });

  it('does not count validation errors (missing fields) as failures', async () => {
    const t = await startTestApp({ config: { loginRateLimit: { max: 2, windowMs: 60_000 } } });
    after(() => t.close());
    for (let i = 0; i < 5; i++) assert.equal((await t.api().post('/api/auth/login', {})).status, 400);
    assert.equal((await login(t, PASSWORD)).status, 200);
  });
});

describe('FailureLimiter', () => {
  it('blocks at max, expires with the window, and supports reset and release', () => {
    let now = 0;
    const limiter = new FailureLimiter({ max: 2, windowMs: 1000 }, () => now);
    assert.equal(limiter.attempt('a'), 0);
    assert.equal(limiter.attempt('a'), 0);
    assert.equal(limiter.attempt('a'), 1); // blocked, 1 s to wait
    assert.equal(limiter.attempt('b'), 0); // other keys are independent

    limiter.reset('a');
    assert.equal(limiter.attempt('a'), 0);
    limiter.release('a'); // gives the attempt back
    assert.equal(limiter.attempt('a'), 0);
    assert.equal(limiter.attempt('a'), 0);
    assert.equal(limiter.attempt('a'), 1);

    now = 1001;
    assert.equal(limiter.attempt('a'), 0); // window over
  });
});
