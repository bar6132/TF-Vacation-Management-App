import { describe, expect, it } from 'vitest';
import { monthWeeks, periodTitle, vacationsOnDay, visibleRange, weekDays } from '@/lib/calendar.js';
import { addMonthsIso, startOfWeekIso } from '@/lib/dates.js';

describe('calendar math', () => {
  it('builds Monday-first weeks that cover the whole month', () => {
    const weeks = monthWeeks('2030-07-15'); // 1 July 2030 is a Monday, 31 July a Wednesday
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe('2030-07-01');
    expect(weeks.at(-1)[6]).toBe('2030-08-04');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('pads the first week with the previous month', () => {
    const weeks = monthWeeks('2030-08-10'); // 1 Aug 2030 is a Thursday
    expect(weeks[0][0]).toBe('2030-07-29');
    expect(weeks[0][3]).toBe('2030-08-01');
  });

  it('week view starts on Monday', () => {
    expect(weekDays('2030-07-10')[0]).toBe('2030-07-08');
    expect(startOfWeekIso('2030-07-14')).toBe('2030-07-08'); // Sunday belongs to the week before
  });

  it('asks the backend for the whole visible grid, including spill-over days', () => {
    expect(visibleRange('month', '2030-08-10')).toEqual({ from: '2030-07-29', to: '2030-09-01' });
    expect(visibleRange('week', '2030-07-10')).toEqual({ from: '2030-07-08', to: '2030-07-14' });
  });

  it('puts a vacation on every day it covers, inclusive', () => {
    const v = [{ id: 1, startDate: '2030-07-08', endDate: '2030-07-10' }];
    expect(vacationsOnDay(v, '2030-07-07')).toHaveLength(0);
    expect(vacationsOnDay(v, '2030-07-08')).toHaveLength(1);
    expect(vacationsOnDay(v, '2030-07-10')).toHaveLength(1);
    expect(vacationsOnDay(v, '2030-07-11')).toHaveLength(0);
  });

  it('moves months without overflowing (31 Jan + 1 month)', () => {
    expect(addMonthsIso('2030-01-31', 1)).toBe('2030-02-01');
    expect(addMonthsIso('2030-01-15', -1)).toBe('2029-12-01');
  });

  it('formats titles', () => {
    expect(periodTitle('month', '2030-07-10')).toBe('July 2030');
    expect(periodTitle('week', '2030-07-10')).toContain('8 Jul');
  });
});
