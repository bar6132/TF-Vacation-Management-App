export const ROLES = Object.freeze({
  REQUESTER: 'REQUESTER',
  VALIDATOR: 'VALIDATOR',
});

export const STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

/** Statuses that occupy calendar days (Rejected requests free their dates). */
export const ACTIVE_STATUSES = Object.freeze([STATUS.PENDING, STATUS.APPROVED]);

/** Domain events published on the bus after something happened. */
export const EVENTS = Object.freeze({
  VACATION_CREATED: 'vacation.created',
  VACATION_UPDATED: 'vacation.updated',
  VACATION_CANCELLED: 'vacation.cancelled',
  VACATION_APPROVED: 'vacation.approved',
  VACATION_REJECTED: 'vacation.rejected',
});
