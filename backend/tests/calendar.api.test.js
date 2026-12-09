import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/test-app.js';

describe('team calendar endpoint', () => {
  let t, alice, bob, vera;

  before(async () => {
    t = await startTestApp();
    [alice, bob, vera] = await Promise.all([
      t.loginAs('alice@test.io'),
      t.loginAs('bob@test.io'),
      t.loginAs('vera@test.io'),
    ]);
    const a = await alice.post('/api/vacations', { startDate: '2030-07-08', endDate: '2030-07-12', reason: 'private' });
    await vera.post(`/api/vacations/${a.body.id}/approve`);
    await bob.post('/api/vacations', { startDate: '2030-07-10', endDate: '2030-07-11' }); // pending
    const rejected = await bob.post('/api/vacations', { startDate: '2030-07-20', endDate: '2030-07-21' });
    await vera.post(`/api/vacations/${rejected.body.id}/reject`, { comment: 'no' });
    await bob.post('/api/vacations', { startDate: '2030-09-02', endDate: '2030-09-03' }); // outside July
  });
  after(() => t.close());

  it('is available to both roles', async () => {
    for (const who of [alice, vera]) {
      assert.equal((await who.get('/api/calendar?from=2030-07-01&to=2030-07-31')).status, 200);
    }
  });

  it('returns Approved and Pending of everyone, never Rejected', async () => {
    const { body } = await bob.get('/api/calendar?from=2030-07-01&to=2030-07-31');
    assert.deepEqual(body.map((v) => `${v.userName}:${v.status}`).sort(), ['Alice:APPROVED', 'Bob:PENDING']);
  });

  it('filters by date range, including requests that only partly overlap it', async () => {
    const partial = await bob.get('/api/calendar?from=2030-07-12&to=2030-07-31');
    assert.deepEqual(partial.body.map((v) => v.userName), ['Alice']);
    const none = await bob.get('/api/calendar?from=2030-08-01&to=2030-08-31');
    assert.deepEqual(none.body, []);
  });

  it('exposes details for the popup but keeps the private reason out', async () => {
    const { body } = await bob.get('/api/calendar?from=2030-07-01&to=2030-07-31');
    const aliceEntry = body.find((v) => v.userName === 'Alice');
    assert.equal(aliceEntry.days, 5);
    assert.equal(aliceEntry.workingDays, 5);
    assert.equal(aliceEntry.startDate, '2030-07-08');
    assert.ok(!('reason' in aliceEntry));
  });

  it('validates the range', async () => {
    assert.equal((await alice.get('/api/calendar')).status, 400);
    assert.equal((await alice.get('/api/calendar?from=2030-07-31&to=2030-07-01')).status, 400);
    assert.equal((await alice.get('/api/calendar?from=2000-01-01&to=2030-01-01')).status, 400);
    assert.equal((await alice.get('/api/calendar?from=nope&to=2030-01-01')).status, 400);
  });
});
