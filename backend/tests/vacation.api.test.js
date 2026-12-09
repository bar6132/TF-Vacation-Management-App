import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/test-app.js';

/** Business rules enforced end to end: HTTP -> bus -> handler -> rules -> repository. */
describe('vacation API business rules', () => {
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

  const request = (startDate, endDate, reason) => ({ startDate, endDate, reason });

  it('creates a pending request (reason optional)', async () => {
    const res = await alice.post('/api/vacations', request('2030-07-01', '2030-07-03'));
    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'PENDING');
    assert.equal(res.body.days, 3);
    assert.equal(res.body.userName, 'Alice');
  });

  it('rule 1: end before start -> 422, one-day vacation -> 201', async () => {
    const bad = await alice.post('/api/vacations', request('2030-08-05', '2030-08-01'));
    assert.equal(bad.status, 422);
    assert.equal(bad.body.error.code, 'END_BEFORE_START');
    const oneDay = await alice.post('/api/vacations', request('2030-08-05', '2030-08-05'));
    assert.equal(oneDay.status, 201);
  });

  it('rule 2: overlap for the same user -> 409, but another user may overlap', async () => {
    const overlap = await alice.post('/api/vacations', request('2030-07-02', '2030-07-10'));
    assert.equal(overlap.status, 409);
    assert.equal(overlap.body.error.code, 'OVERLAPPING_REQUEST');
    const other = await bob.post('/api/vacations', request('2030-07-02', '2030-07-10'));
    assert.equal(other.status, 201);
  });

  it('rule 3: request in the past -> 422', async () => {
    const res = await alice.post('/api/vacations', request('2030-06-09', '2030-06-12'));
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'DATE_IN_PAST');
  });

  it('rule 4: owner edits and cancels while pending', async () => {
    const created = await alice.post('/api/vacations', request('2030-09-02', '2030-09-03'));
    const edited = await alice.patch(`/api/vacations/${created.body.id}`, request('2030-09-02', '2030-09-04', 'Longer'));
    assert.equal(edited.status, 200);
    assert.equal(edited.body.endDate, '2030-09-04');
    const cancelled = await alice.delete(`/api/vacations/${created.body.id}`);
    assert.equal(cancelled.status, 204);
  });

  it('rule 4: editing may keep its own dates (no self-overlap)', async () => {
    const created = await alice.post('/api/vacations', request('2030-10-01', '2030-10-03'));
    const res = await alice.patch(`/api/vacations/${created.body.id}`, request('2030-10-01', '2030-10-03', 'same dates'));
    assert.equal(res.status, 200);
  });

  it('rule 4: nobody else can edit or cancel', async () => {
    const created = await alice.post('/api/vacations', request('2030-11-04', '2030-11-05'));
    const edit = await bob.patch(`/api/vacations/${created.body.id}`, request('2030-11-04', '2030-11-06'));
    const del = await bob.delete(`/api/vacations/${created.body.id}`);
    assert.equal(edit.status, 403);
    assert.equal(del.status, 403);
  });

  it('rule 4: approved or rejected requests cannot be edited or cancelled', async () => {
    const approved = await alice.post('/api/vacations', request('2030-12-02', '2030-12-03'));
    await vera.post(`/api/vacations/${approved.body.id}/approve`);
    const edit = await alice.patch(`/api/vacations/${approved.body.id}`, request('2030-12-02', '2030-12-04'));
    const del = await alice.delete(`/api/vacations/${approved.body.id}`);
    assert.equal(edit.status, 422);
    assert.equal(edit.body.error.code, 'NOT_PENDING');
    assert.equal(del.status, 422);
  });

  it('rule 5: rejecting without a comment -> 422; with a comment -> 200', async () => {
    const created = await bob.post('/api/vacations', request('2031-02-03', '2031-02-04'));
    const none = await vera.post(`/api/vacations/${created.body.id}/reject`, {});
    const blank = await vera.post(`/api/vacations/${created.body.id}/reject`, { comment: '   ' });
    assert.equal(none.status, 422);
    assert.equal(none.body.error.code, 'COMMENT_REQUIRED');
    assert.equal(blank.status, 422);
    const ok = await vera.post(`/api/vacations/${created.body.id}/reject`, { comment: 'Release week' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.status, 'REJECTED');
    assert.equal(ok.body.reviewComment, 'Release week');
  });

  it('rule 6: requesters cannot approve or reject', async () => {
    const created = await bob.post('/api/vacations', request('2031-03-03', '2031-03-04'));
    const approve = await alice.post(`/api/vacations/${created.body.id}/approve`);
    const reject = await bob.post(`/api/vacations/${created.body.id}/reject`, { comment: 'self' });
    assert.equal(approve.status, 403);
    assert.equal(reject.status, 403);
  });

  it('rejected requests free their dates for a new request', async () => {
    const created = await bob.post('/api/vacations', request('2031-04-07', '2031-04-08'));
    await vera.post(`/api/vacations/${created.body.id}/reject`, { comment: 'No' });
    const again = await bob.post('/api/vacations', request('2031-04-07', '2031-04-08'));
    assert.equal(again.status, 201);
  });

  it('a reviewed request cannot be reviewed twice', async () => {
    const created = await bob.post('/api/vacations', request('2031-05-05', '2031-05-06'));
    await vera.post(`/api/vacations/${created.body.id}/approve`);
    const twice = await vera.post(`/api/vacations/${created.body.id}/reject`, { comment: 'late' });
    assert.equal(twice.status, 409);
  });

  it('validators do not submit requests; requesters do not list everyone', async () => {
    assert.equal((await vera.post('/api/vacations', request('2031-06-02', '2031-06-03'))).status, 403);
    assert.equal((await alice.get('/api/vacations')).status, 403);
  });

  it('requester lists only own requests, filtered by status', async () => {
    const mine = await alice.get('/api/vacations/mine');
    assert.ok(mine.body.length > 0);
    assert.ok(mine.body.every((v) => v.userName === 'Alice'));
    const pending = await alice.get('/api/vacations/mine?status=PENDING');
    assert.ok(pending.body.every((v) => v.status === 'PENDING'));
  });

  it('validator lists everything with status/user filters and pagination', async () => {
    const all = await vera.get('/api/vacations?pageSize=3');
    assert.equal(all.status, 200);
    assert.equal(all.body.items.length, 3);
    assert.ok(all.body.total > 3);
    assert.equal(all.body.pageSize, 3);

    const page2 = await vera.get('/api/vacations?pageSize=3&page=2');
    assert.notDeepEqual(page2.body.items.map((v) => v.id), all.body.items.map((v) => v.id));

    const rejected = await vera.get('/api/vacations?status=REJECTED');
    assert.ok(rejected.body.items.every((v) => v.status === 'REJECTED'));

    const bobOnly = await vera.get(`/api/vacations?userId=${t.users.bob.id}`);
    assert.ok(bobOnly.body.items.every((v) => v.userId === t.users.bob.id));

    assert.equal((await vera.get('/api/vacations?status=NOPE')).status, 400);
    assert.equal((await vera.get('/api/vacations?pageSize=1000')).status, 400);
  });
});
