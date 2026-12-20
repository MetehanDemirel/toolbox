import { describe, expect, it } from 'vitest';
import { dayOfYear, isoWeek, parseAny } from './core';

describe('epoch-converter', () => {
  it('classifies numeric units by magnitude', () => {
    expect(parseAny('1798761600')).toEqual({ date: new Date('2027-01-01T00:00:00Z'), unit: 's' });
    expect(parseAny('1798761600000')?.unit).toBe('ms');
    expect(parseAny('1798761600000000')?.unit).toBe('us');
    expect(parseAny('1798761600000000000')?.date.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('parses ISO and Turkish dates', () => {
    expect(parseAny('2027-01-01T03:00:00+03:00')?.date.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    const tr = parseAny('05.01.2027 14:30')!.date;
    expect([tr.getFullYear(), tr.getMonth(), tr.getDate(), tr.getHours(), tr.getMinutes()]).toEqual([2027, 0, 5, 14, 30]);
    expect(parseAny('nope')).toBeNull();
  });

  it('computes ISO week and day of year', () => {
    expect(isoWeek(new Date(2027, 0, 1))).toEqual({ week: 53, year: 2026 });
    expect(isoWeek(new Date(2026, 11, 21))).toEqual({ week: 52, year: 2026 });
    expect(dayOfYear(new Date(2026, 11, 31))).toBe(365);
  });
});
