import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/test-app.js';

/** The 5 extra features, tested through the public API. */
describe('own features', () => {
  let t, alice, bob, vera;

  before(async () => {
    t = await startTestApp();
    [alice, bob, vera] = await Promise.all([
      t.loginAs('alice@test.io'),
      t.loginAs('bob@test.io'),
      t.loginAs('vera@test.io'),
    ]);
  });
  after(() => t.close());

  it('1. audit trail records create / reject, visible to owner and validator only', async () => {
    const v = await alice.post('/api/vacations', { startDate: '2030-07-01', endDate: '2030-07-02' });
    await vera.post(`/api/vacations/${v.body.id}/reject`, { comment: 'Too busy' });

    const history = await alice.get(`/api/vacations/${v.body.id}/history`);
    assert.deepEqual(history.body.map((h) => `${h.action}:${h.actorName}`), ['CREATED:Alice', 'REJECTED:Vera Validator']);
    assert.equal(history.body[1].comment, 'Too busy');
    assert.equal((await vera.get(`/api/vacations/${v.body.id}/history`)).status, 200);
    assert.equal((await bob.get(`/api/vacations/${v.body.id}/history`)).status, 403);
  });

  it('2. notifications: validators hear about new requests, requester about the decision', async () => {
    const v = await bob.post('/api/vacations', { startDate: '2030-08-05', endDate: '2030-08-06' });
    const forValidator = await vera.get('/api/notifications');
    assert.ok(forValidator.body.items.some((n) => n.message.includes('Bob requested vacation 2030-08-05')));

    await vera.post(`/api/vacations/${v.body.id}/approve`, { comment: 'Enjoy' });
    const forBob = await bob.get('/api/notifications');
    assert.equal(forBob.body.unread, 1);
    assert.match(forBob.body.items[0].message, /approved: Enjoy/);

    await bob.post('/api/notifications/read-all');
    assert.equal((await bob.get('/api/notifications')).body.unread, 0);
    assert.equal((await alice.get('/api/notifications')).body.items.some((n) => n.message.includes('Bob')), false);
  });

  it('3. balance counts working days and blocks requests over the allowance', async () => {
    // Alice: 2030-09-02 (Mon) .. 2030-09-27 (Fri) = 20 working days = whole allowance
    const big = await alice.post('/api/vacations', { startDate: '2030-09-02', endDate: '2030-09-27' });
    assert.equal(big.status, 201);
    assert.equal(big.body.workingDays, 20);

    const balance = await alice.get('/api/vacations/balance?year=2030');
    assert.equal(balance.body.allowance, 20);
    assert.equal(balance.body.pending + balance.body.approved >= 20, true);
    assert.equal(balance.body.remaining <= 0, true);

    const over = await alice.post('/api/vacations', { startDate: '2030-11-04', endDate: '2030-11-04' });
    assert.equal(over.status, 422);
    assert.equal(over.body.error.code, 'ALLOWANCE_EXCEEDED');
  });

  it('4. conflicts: validator sees colleagues off in the same period', async () => {
    const a = await alice.post('/api/vacations', { startDate: '2031-03-03', endDate: '2031-03-07' });
    await bob.post('/api/vacations', { startDate: '2031-03-05', endDate: '2031-03-06' });

    const res = await vera.get(`/api/vacations/${a.body.id}/conflicts`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.map((c) => c.userName), ['Bob']);
    assert.equal((await alice.get(`/api/vacations/${a.body.id}/conflicts`)).status, 403);
  });

  it('5. iCal export contains approved vacations only, as all-day events', async () => {
    const approved = await alice.post('/api/vacations', { startDate: '2031-05-05', endDate: '2031-05-07' });
    await vera.post(`/api/vacations/${approved.body.id}/approve`);
    await bob.post('/api/vacations', { startDate: '2031-05-12', endDate: '2031-05-13' }); // stays pending

    const res = await alice.get('/api/calendar/export?from=2031-05-01&to=2031-05-31');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/calendar/);
    assert.match(res.headers.get('content-disposition'), /attachment/);
    assert.match(res.body, /BEGIN:VCALENDAR/);
    assert.match(res.body, /DTSTART;VALUE=DATE:20310505/);
    assert.match(res.body, /DTEND;VALUE=DATE:20310508/); // exclusive end = last day + 1
    assert.match(res.body, /SUMMARY:Alice - vacation/);
    assert.equal((res.body.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  });
});
