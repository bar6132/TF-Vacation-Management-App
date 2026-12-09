/**
 * Business rules as small PURE functions (no DB, no HTTP, no clock): each one throws
 * a typed error when violated. Handlers call them; tests exercise them directly.
 *
 *  1. end date on/after start date (one-day vacation allowed)
 *  2. no overlapping requests for the same user
 *  3. no requests in the past
 *  4. only Pending requests can be edited / cancelled, and only by their owner
 *  5. a rejection needs a comment
 *  6. only validators approve or reject
 */
import { ROLES, STATUS } from '../../shared/constants.js';
import {
  clipToYear,
  countWorkingDays,
  isIsoDate,
  overlaps,
  yearOf,
} from '../../shared/dates.js';
import {
  ConflictError,
  ForbiddenError,
  RuleError,
  ValidationError,
} from '../../shared/errors.js';

/** Rule 1 (+ format check). */
export function assertValidRange(startDate, endDate) {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw new ValidationError('startDate and endDate are required (YYYY-MM-DD)');
  }
  if (endDate < startDate) {
    throw new RuleError('END_BEFORE_START', 'End date must be on or after the start date');
  }
}

/** Rule 3. `today` is injected so the rule stays deterministic. */
export function assertNotInPast(startDate, today) {
  if (startDate < today) {
    throw new RuleError('DATE_IN_PAST', 'Vacation requests cannot start in the past');
  }
}

/**
 * Rule 2. `existing` = the user's Pending/Approved requests. When editing, pass the
 * edited request's id as `ignoreId` so it does not collide with itself.
 */
export function assertNoOverlap(existing, startDate, endDate, ignoreId = null) {
  const clash = existing.find(
    (v) => v.id !== ignoreId && overlaps(v.startDate, v.endDate, startDate, endDate),
  );
  if (clash) {
    throw new ConflictError(
      `You already have a ${clash.status.toLowerCase()} request from ${clash.startDate} to ${clash.endDate}`,
      'OVERLAPPING_REQUEST',
      { conflictingId: clash.id },
    );
  }
}

/** Rule 4. */
export function assertOwnerCanModify(vacation, user) {
  if (vacation.userId !== user.id) {
    throw new ForbiddenError('Only the owner can change this request');
  }
  if (vacation.status !== STATUS.PENDING) {
    throw new RuleError('NOT_PENDING', 'Only pending requests can be edited or cancelled');
  }
}

/** Rule 5. */
export function assertRejectComment(comment) {
  if (typeof comment !== 'string' || comment.trim() === '') {
    throw new RuleError('COMMENT_REQUIRED', 'A comment is required to reject a request');
  }
}

/** Rule 6. */
export function assertCanReview(user) {
  if (user?.role !== ROLES.VALIDATOR) {
    throw new ForbiddenError('Only validators can approve or reject requests');
  }
}

/** A request can be reviewed once. */
export function assertReviewable(vacation) {
  if (vacation.status !== STATUS.PENDING) {
    throw new ConflictError(`Request is already ${vacation.status.toLowerCase()}`, 'ALREADY_REVIEWED');
  }
}

/* ---------- Feature: vacation balance (working days per year) ---------- */

/** Working days a set of requests uses inside one calendar year. */
export function workingDaysUsed(vacations, year, ignoreId = null) {
  return vacations
    .filter((v) => v.id !== ignoreId)
    .reduce((sum, v) => {
      const range = clipToYear(v.startDate, v.endDate, year);
      return range ? sum + countWorkingDays(range.start, range.end) : sum;
    }, 0);
}

/** A request may not push any touched year over the yearly allowance. */
export function assertWithinAllowance(existing, startDate, endDate, allowance, ignoreId = null) {
  for (let year = yearOf(startDate); year <= yearOf(endDate); year += 1) {
    const range = clipToYear(startDate, endDate, year);
    const requested = countWorkingDays(range.start, range.end);
    const used = workingDaysUsed(existing, year, ignoreId);
    if (used + requested > allowance) {
      throw new RuleError(
        'ALLOWANCE_EXCEEDED',
        `Not enough vacation days left in ${year}: ${allowance - used} left, ${requested} requested`,
        { year, allowance, used, requested },
      );
    }
  }
}
