import { daysBetween } from '../../shared/dates.js';
import { STATUS } from '../../shared/constants.js';
import { ValidationError } from '../../shared/errors.js';
import { parseIsoDate } from '../../shared/parse.js';
import { Reply } from '../../framework/app.js';
import { toCalendarDto } from '../vacations/vacation.dto.js';
import { buildIcs } from './ics.js';

const MAX_RANGE_DAYS = 400;

function parseRange(query) {
  const from = parseIsoDate(query.from, 'from');
  const to = parseIsoDate(query.to, 'to');
  if (to < from) throw new ValidationError('"to" must be on or after "from"');
  if (daysBetween(from, to) > MAX_RANGE_DAYS) throw new ValidationError(`Range too large (max ${MAX_RANGE_DAYS} days)`);
  return { from, to };
}

export function calendarModule({ vacations }) {
  /** Team calendar: Pending + Approved vacations touching [from, to]. Rejected are never shown. */
  async function list({ query }) {
    const { from, to } = parseRange(query);
    const items = await vacations.findInRange(from, to);
    return items.map(toCalendarDto);
  }

  /** Feature: iCal export of approved team vacations, importable in Google/Outlook/Apple Calendar. */
  async function exportIcs({ query }) {
    const { from, to } = parseRange(query);
    const approved = await vacations.findInRange(from, to, [STATUS.APPROVED]);
    return new Reply(buildIcs(approved), {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="team-vacations.ics"',
      },
    });
  }

  return {
    name: 'calendar',
    handlers: { 'calendar.list': list, 'calendar.exportIcs': exportIcs },
    routes: [
      { method: 'GET', path: '/api/calendar', request: 'calendar.list' },
      { method: 'GET', path: '/api/calendar/export', request: 'calendar.exportIcs' },
    ],
  };
}
