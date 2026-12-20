import { describe, expect, it } from 'vitest';
import { trHolidays } from '@/data/tr/holidays';
import { addMonths, addWorkdays, day, diffYMD, iso, nextBirthday, totalDays, workdaysBetween } from './core';

describe('date-time', () => {
  it('diffs in years/months/days', () => {
    expect(diffYMD(day('1990-05-19'), day('2026-12-20'))).toMatchObject({ years: 36, months: 7, days: 1 });
    expect(diffYMD(day('2026-01-31'), day('2026-03-01'))).toMatchObject({ years: 0, months: 1, days: 1 });
    expect(totalDays(day('2026-01-01'), day('2027-01-01'))).toBe(365);
  });

  it('knows Turkish holidays', () => {
    const h = trHolidays(2026).map((x) => x.date);
    expect(h).toContain('2026-03-20');
    expect(h).toContain('2026-05-27');
    expect(h).toContain('2026-10-29');
  });

  it('counts and adds working days around holidays', () => {
    const o = { saturdayWork: false, holidays: true };
    // 2026-10-26 Mon → 2026-11-02 Mon: 29 Oct is a holiday → 4 working days
    expect(workdaysBetween(day('2026-10-26'), day('2026-11-02'), o)).toBe(4);
    expect(iso(addWorkdays(day('2026-10-28'), 1, o))).toBe('2026-10-30');
  });

  it('adds months clamping to month end, birthdays', () => {
    expect(iso(addMonths(day('2026-01-31'), 1))).toBe('2026-02-28');
    expect(nextBirthday(day('1990-12-25'), day('2026-12-20'))).toMatchObject({ days: 5, age: 36 });
  });
});
