import { holidaySet } from '@/data/tr/holidays';

/** Work in UTC midnights so DST never shifts a day. */
export const day = (s: string) => new Date(`${s}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
const DAY = 86400000;

export function diffYMD(a: Date, b: Date): { years: number; months: number; days: number; sign: 1 | -1 } {
  const [x, y, sign] = a <= b ? [a, b, 1 as const] : [b, a, -1 as const];
  // whole months first (with end-of-month clamping), then the leftover days
  let months = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth());
  if (addMonths(x, months) > y) months--;
  const days = totalDays(addMonths(x, months), y);
  return { years: Math.floor(months / 12), months: months % 12, days, sign };
}

export const totalDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);

const isWeekend = (d: Date, saturdayWork: boolean) => d.getUTCDay() === 0 || (!saturdayWork && d.getUTCDay() === 6);

/** Working days in [a, b) — excluding weekends and, optionally, Turkish public holidays. */
export function workdaysBetween(a: Date, b: Date, opts: { saturdayWork: boolean; holidays: boolean }): number {
  const [x, y] = a <= b ? [a, b] : [b, a];
  const hs = opts.holidays ? holidaySet(x.getUTCFullYear(), y.getUTCFullYear()) : new Set<string>();
  let n = 0;
  for (let d = x; d < y; d = new Date(d.getTime() + DAY)) if (!isWeekend(d, opts.saturdayWork) && !hs.has(iso(d))) n++;
  return n;
}

export function addWorkdays(start: Date, n: number, opts: { saturdayWork: boolean; holidays: boolean }): Date {
  const step = n < 0 ? -1 : 1;
  const hs = opts.holidays ? holidaySet(start.getUTCFullYear() - 1, start.getUTCFullYear() + 3) : new Set<string>();
  let d = start;
  let left = Math.abs(n);
  while (left > 0) {
    d = new Date(d.getTime() + step * DAY);
    if (!isWeekend(d, opts.saturdayWork) && !hs.has(iso(d))) left--;
  }
  return d;
}

export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

export function addMonths(d: Date, n: number): Date {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d.getUTCDate(), last)));
}

export function nextBirthday(birth: Date, today: Date): { date: Date; days: number; age: number } {
  let y = today.getUTCFullYear();
  let next = new Date(Date.UTC(y, birth.getUTCMonth(), birth.getUTCDate()));
  if (next < today) next = new Date(Date.UTC(++y, birth.getUTCMonth(), birth.getUTCDate()));
  return { date: next, days: totalDays(today, next), age: y - birth.getUTCFullYear() };
}
