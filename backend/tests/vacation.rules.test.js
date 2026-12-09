import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertCanReview,
  assertNoOverlap,
  assertNotInPast,
  assertOwnerCanModify,
  assertRejectComment,
  assertValidRange,
  assertWithinAllowance,
  workingDaysUsed,
} from '../src/modules/vacations/vacation.rules.js';

const rejects = (fn, code) => assert.throws(fn, (err) => err.code === code);

describe('rule 1 - end date on or after start date', () => {
  it('accepts a multi-day range', () => assert.doesNotThrow(() => assertValidRange('2030-07-01', '2030-07-05')));
  it('accepts a one-day vacation', () => assert.doesNotThrow(() => assertValidRange('2030-07-01', '2030-07-01')));
  it('rejects end before start', () => rejects(() => assertValidRange('2030-07-05', '2030-07-01'), 'END_BEFORE_START'));
  it('rejects missing or malformed dates', () => {
    rejects(() => assertValidRange(undefined, '2030-07-01'), 'VALIDATION_ERROR');
    rejects(() => assertValidRange('2030-02-30', '2030-03-01'), 'VALIDATION_ERROR');
    rejects(() => assertValidRange('07/01/2030', '2030-07-02'), 'VALIDATION_ERROR');
  });
});

describe('rule 2 - no overlapping requests for the same user', () => {
  const existing = [{ id: 1, status: 'APPROVED', startDate: '2030-07-10', endDate: '2030-07-15' }];

  it('rejects a full overlap, partial overlaps and touching days', () => {
    rejects(() => assertNoOverlap(existing, '2030-07-11', '2030-07-12'), 'OVERLAPPING_REQUEST');
    rejects(() => assertNoOverlap(existing, '2030-07-08', '2030-07-10'), 'OVERLAPPING_REQUEST');
    rejects(() => assertNoOverlap(existing, '2030-07-15', '2030-07-20'), 'OVERLAPPING_REQUEST');
  });
  it('accepts the day before and the day after', () => {
    assert.doesNotThrow(() => assertNoOverlap(existing, '2030-07-01', '2030-07-09'));
    assert.doesNotThrow(() => assertNoOverlap(existing, '2030-07-16', '2030-07-20'));
  });
  it('ignores the request being edited', () => {
    assert.doesNotThrow(() => assertNoOverlap(existing, '2030-07-11', '2030-07-12', 1));
  });
});

describe('rule 3 - no requests in the past', () => {
  it('rejects a start date before today', () => rejects(() => assertNotInPast('2030-06-09', '2030-06-10'), 'DATE_IN_PAST'));
  it('accepts today and the future', () => {
    assert.doesNotThrow(() => assertNotInPast('2030-06-10', '2030-06-10'));
    assert.doesNotThrow(() => assertNotInPast('2030-06-11', '2030-06-10'));
  });
});

describe('rule 4 - only the owner can edit/cancel, only while Pending', () => {
  const owner = { id: 1 };
  it('allows the owner on a pending request', () => {
    assert.doesNotThrow(() => assertOwnerCanModify({ userId: 1, status: 'PENDING' }, owner));
  });
  it('blocks approved and rejected requests', () => {
    rejects(() => assertOwnerCanModify({ userId: 1, status: 'APPROVED' }, owner), 'NOT_PENDING');
    rejects(() => assertOwnerCanModify({ userId: 1, status: 'REJECTED' }, owner), 'NOT_PENDING');
  });
  it('blocks other users', () => {
    rejects(() => assertOwnerCanModify({ userId: 2, status: 'PENDING' }, owner), 'FORBIDDEN');
  });
});

describe('rule 5 - a rejection needs a comment', () => {
  it('rejects missing, empty and blank comments', () => {
    for (const c of [undefined, null, '', '   ']) rejects(() => assertRejectComment(c), 'COMMENT_REQUIRED');
  });
  it('accepts a real comment', () => assert.doesNotThrow(() => assertRejectComment('Busy period')));
});

describe('rule 6 - only validators approve or reject', () => {
  it('allows validators', () => assert.doesNotThrow(() => assertCanReview({ role: 'VALIDATOR' })));
  it('blocks requesters and anonymous', () => {
    rejects(() => assertCanReview({ role: 'REQUESTER' }), 'FORBIDDEN');
    rejects(() => assertCanReview(null), 'FORBIDDEN');
  });
});

describe('feature - yearly allowance in working days', () => {
  it('counts Mon-Fri only (2030-07-01 is a Monday)', () => {
    // Mon 1st .. Sun 7th -> 5 working days
    assert.equal(workingDaysUsed([{ id: 1, startDate: '2030-07-01', endDate: '2030-07-07' }], 2030), 5);
  });
  it('only counts the part inside the requested year', () => {
    const v = [{ id: 1, startDate: '2030-12-30', endDate: '2031-01-03' }];
    assert.equal(workingDaysUsed(v, 2030), 2); // Mon 30, Tue 31
    assert.equal(workingDaysUsed(v, 2031), 3); // Wed 1, Thu 2, Fri 3
  });
  it('rejects a request over the allowance', () => {
    const existing = [{ id: 1, startDate: '2030-07-01', endDate: '2030-07-26' }]; // 20 working days
    rejects(() => assertWithinAllowance(existing, '2030-09-02', '2030-09-02', 20), 'ALLOWANCE_EXCEEDED');
  });
  it('accepts a request that exactly uses the allowance', () => {
    const existing = [{ id: 1, startDate: '2030-07-01', endDate: '2030-07-25' }]; // 19 working days
    assert.doesNotThrow(() => assertWithinAllowance(existing, '2030-09-02', '2030-09-02', 20));
  });
});
