import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { PASSWORD, startTestApp } from './helpers/test-app.js';

describe('authentication', () => {
  let t;
  before(async () => (t = await startTestApp()));
  after(() => t.close());

  it('logs in with valid credentials and returns a JWT + public user', async () => {
    const res = await t.api().post('/api/auth/login', { email: 'ALICE@test.io', password: PASSWORD });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.deepEqual(Object.keys(res.body.user).sort(), ['email', 'id', 'name', 'role']);
    assert.equal(res.body.user.role, 'REQUESTER');
  });

  it('rejects wrong password and unknown user with the same 401', async () => {
    const wrong = await t.api().post('/api/auth/login', { email: 'alice@test.io', password: 'nope' });
    const unknown = await t.api().post('/api/auth/login', { email: 'ghost@test.io', password: PASSWORD });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error.message, unknown.body.error.message);
  });

  it('validates login input', async () => {
    assert.equal((await t.api().post('/api/auth/login', {})).status, 400);
  });

  it('no endpoint is reachable without a token', async () => {
    const anon = t.api();
    for (const path of ['/api/auth/me', '/api/vacations/mine', '/api/vacations', '/api/calendar?from=2030-01-01&to=2030-01-31', '/api/users', '/api/notifications']) {
      assert.equal((await anon.get(path)).status, 401, path);
    }
  });

  it('rejects garbage, wrong-secret and expired tokens', async () => {
    const forged = jwt.sign({}, 'another-secret', { subject: String(t.users.alice.id) });
    const expired = jwt.sign({}, 'test-secret', { subject: String(t.users.alice.id), expiresIn: -10 });
    for (const token of ['garbage', forged, expired]) {
      assert.equal((await t.api(token).get('/api/auth/me')).status, 401);
    }
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const ghost = jwt.sign({}, 'test-secret', { subject: '999999' });
    assert.equal((await t.api(ghost).get('/api/auth/me')).status, 401);
  });

  it('/me returns the current user', async () => {
    const vera = await t.loginAs('vera@test.io');
    const me = await vera.get('/api/auth/me');
    assert.equal(me.body.role, 'VALIDATOR');
  });

  it('answers unknown routes with 404 and wrong methods with 405', async () => {
    const alice = await t.loginAs('alice@test.io');
    assert.equal((await alice.get('/api/nope')).status, 404);
    assert.equal((await alice.delete('/api/auth/me')).status, 405);
  });
});
