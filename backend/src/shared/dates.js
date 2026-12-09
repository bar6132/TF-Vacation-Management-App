/**
 * Date helpers. Dates are plain "YYYY-MM-DD" strings everywhere (DB `date` column,
 * API, frontend) so we never suffer timezone shifts. ISO strings sort correctly
 * as text, which keeps comparisons trivial.
 */
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

const toUtc = (iso) => new Date(`${iso}T00:00:00Z`);

export function addDays(iso, n) {
  return new Date(toUtc(iso).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

/** Local calendar date of `now` as YYYY-MM-DD. */
export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Calendar days between two dates, both included. */
export function daysBetween(start, end) {
  return Math.round((toUtc(end) - toUtc(start)) / DAY_MS) + 1;
}

/** Mon-Fri days between two dates, both included. */
export function countWorkingDays(start, end) {
  let count = 0;
  for (let d = toUtc(start); d <= toUtc(end); d = new Date(d.getTime() + DAY_MS)) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart <= bEnd && bStart <= aEnd;

export const yearOf = (iso) => Number(iso.slice(0, 4));

/** Restrict a range to a given calendar year; null when it does not touch it. */
export function clipToYear(start, end, year) {
  const from = start > `${year}-01-01` ? start : `${year}-01-01`;
  const to = end < `${year}-12-31` ? end : `${year}-12-31`;
  return from <= to ? { start: from, end: to } : null;
}
