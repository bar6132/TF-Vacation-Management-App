import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/test-app.js';

// Parallel requests on the same vacation must be serialised by the per-owner lock, so the
// "is it still Pending?" check is never stale when the write happens.
describe('concurrent actions on one request', () => {
  async function setup() {
    const t = await startTestApp();
    after(() => t.close());
    const alice = await t.loginAs('alice@test.io');
    const vera = await t.loginAs('vera@test.io');
    const created = await alice.post('/api/vacations', { startDate: '2030-07-01', endDate: '2030-07-03' });
    assert.equal(created.status, 201);
    return { t, alice, vera, id: created.body.id };
  }

  it('approve vs reject at the same time: exactly one wins', async () => {
    const { vera, id } = await setup();
    const [a, b] = await Promise.all([
      vera.post(`/api/vacations/${id}/approve`, {}),
      vera.post(`/api/vacations/${id}/reject`, { comment: 'no' }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]); // loser: "already reviewed"
  });

  it('cancel vs approve at the same time: the outcome is consistent, never an approved ghost', async () => {
    const { t, alice, vera, id } = await setup();
    const [cancel, approve] = await Promise.all([
      alice.delete(`/api/vacations/${id}`),
      vera.post(`/api/vacations/${id}/approve`, {}),
    ]);
    const stillThere = t.repos.vacations.rows.some((v) => v.id === id);
    if (cancel.status === 204) {
      assert.equal(stillThere, false);
      assert.equal(approve.status, 404); // approval arrived after the delete
    } else {
      assert.equal(approve.status, 200);
      assert.equal(stillThere, true);
      assert.ok([409, 422].includes(cancel.status)); // owner may only cancel Pending
    }
  });

  it('edit vs approve at the same time: an approval is never reverted by a stale edit', async () => {
    const { t, alice, vera, id } = await setup();
    const [edit, approve] = await Promise.all([
      alice.patch(`/api/vacations/${id}`, { startDate: '2030-07-08', endDate: '2030-07-10' }),
      vera.post(`/api/vacations/${id}/approve`, {}),
    ]);
    const row = t.repos.vacations.rows.find((v) => v.id === id);
    assert.equal(approve.status, 200);
    assert.equal(row.status, 'APPROVED');
    if (edit.status === 200) assert.equal(row.startDate, '2030-07-08'); // edit ran first, then approved
    else assert.equal(row.startDate, '2030-07-01'); // approval ran first, edit refused (not Pending)
  });
});
