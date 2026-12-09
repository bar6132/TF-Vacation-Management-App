import { addDays } from '../../shared/dates.js';

const compact = (iso) => iso.replaceAll('-', '');
const escapeText = (text) => String(text).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** Build an RFC 5545 calendar: one all-day event per approved vacation. */
export function buildIcs(vacations, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vacation Manager//EN', 'CALSCALE:GREGORIAN'];

  for (const v of vacations) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:vacation-${v.id}@vacation-manager`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(v.startDate)}`,
      // All-day DTEND is exclusive, so add one day.
      `DTEND;VALUE=DATE:${compact(addDays(v.endDate, 1))}`,
      `SUMMARY:${escapeText(`${v.user?.name ?? 'Employee'} - vacation`)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
