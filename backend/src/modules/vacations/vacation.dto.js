import { countWorkingDays, daysBetween } from '../../shared/dates.js';

/** Full view (requester's own list, validator list). */
export function toVacationDto(v) {
  return {
    id: v.id,
    userId: v.userId,
    userName: v.user?.name ?? null,
    startDate: v.startDate,
    endDate: v.endDate,
    days: daysBetween(v.startDate, v.endDate),
    workingDays: countWorkingDays(v.startDate, v.endDate),
    reason: v.reason ?? null,
    status: v.status,
    reviewComment: v.reviewComment ?? null,
    reviewedAt: v.reviewedAt ?? null,
    createdAt: v.createdAt,
  };
}

/** Calendar view: shared with the whole team, so the private `reason` is left out. */
export function toCalendarDto(v) {
  const { reason, reviewComment, reviewedAt, createdAt, ...rest } = toVacationDto(v);
  return rest;
}
