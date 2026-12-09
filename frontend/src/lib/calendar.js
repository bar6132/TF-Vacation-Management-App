import { addDaysIso, fromIso, startOfWeekIso, toIso } from './dates.js';

/** Weeks (arrays of 7 ISO dates, Monday first) covering the month that contains `anchor`. */
export function monthWeeks(anchor) {
  const first = fromIso(anchor);
  first.setDate(1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);

  const weeks = [];
  let cursor = startOfWeekIso(toIso(first));
  while (cursor <= toIso(last)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDaysIso(cursor, i)));
    cursor = addDaysIso(cursor, 7);
  }
  return weeks;
}

export function weekDays(anchor) {
  const monday = startOfWeekIso(anchor);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
}

/** Date range the backend must be asked for, so spill-over days of the grid are filled too. */
export function visibleRange(view, anchor) {
  const days = view === 'week' ? weekDays(anchor) : monthWeeks(anchor).flat();
  return { from: days[0], to: days[days.length - 1] };
}

export const vacationsOnDay = (vacations, iso) =>
  vacations.filter((v) => v.startDate <= iso && iso <= v.endDate);

export const isSameMonth = (iso, anchor) => iso.slice(0, 7) === anchor.slice(0, 7);

export function periodTitle(view, anchor) {
  if (view === 'week') {
    const days = weekDays(anchor);
    const fmt = (iso, withYear) =>
      fromIso(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
    return `${fmt(days[0])} – ${fmt(days[6], true)}`;
  }
  return fromIso(anchor).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
