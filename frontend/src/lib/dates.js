/**
 * Date helpers. Like the backend, dates travel as "YYYY-MM-DD" strings and are only
 * turned into Date objects at LOCAL midnight for calendar math (no timezone shifts).
 */
const pad = (n) => String(n).padStart(2, '0');

export const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayIso = () => toIso(new Date());

export function addDaysIso(iso, n) {
  const d = fromIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

export function addMonthsIso(iso, n) {
  const d = fromIso(iso);
  d.setDate(1); // avoid overflow (31 Jan + 1 month)
  d.setMonth(d.getMonth() + n);
  return toIso(d);
}

/** Monday of the week containing `iso`. */
export function startOfWeekIso(iso) {
  const d = fromIso(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toIso(d);
}

export const daysInclusive = (start, end) => Math.round((fromIso(end) - fromIso(start)) / 86_400_000) + 1;

// Non-breaking spaces keep "9 Dec 2026" together: ranges may only wrap at the dash.
export const formatDate = (iso) =>
  fromIso(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' ', ' ');

export const formatRange = (start, end) => (start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`);

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Mon-Fri days between two dates, both included (mirrors the backend rule). */
export function countWorkingDays(start, end) {
  let count = 0;
  for (let d = fromIso(start); toIso(d) <= end; d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
