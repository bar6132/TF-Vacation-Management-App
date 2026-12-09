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

export const formatDate = (iso) =>
  fromIso(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatRange = (start, end) => (start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`);

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
