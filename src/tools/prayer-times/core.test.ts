import { describe, expect, it } from 'vitest';
import { prayerTimes, ramadanDays } from './core';

describe('prayer-times', () => {
  it('orders the times sensibly for Istanbul', () => {
    const t = prayerTimes(41.01, 28.98, new Date(2026, 5, 21));
    const seq = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((d) => d.getTime());
    expect([...seq].sort((a, b) => a - b)).toEqual(seq);
    // summer solstice: dhuhr ≈ 13:13 Istanbul time (UTC+3) → 10:13 UTC
    expect(t.dhuhr.getUTCHours()).toBe(10);
  });

  it('finds Ramadan 2026 (starts mid-February)', () => {
    const r = ramadanDays(2026);
    expect(r.length).toBeGreaterThanOrEqual(29);
    expect(r[0].getMonth()).toBe(1);
  });
});

import { dayIn as _dayIn, defaultMethod as _dm, prayerTimes as _pt } from './core';
it('other places use their own time zone and method', () => {
  expect(_dm('SA')).toBe('UmmAlQura');
  expect(_dm('DE')).toBe('MuslimWorldLeague');
  // 23:30 UTC is already the next day in Tokyo
  expect(_dayIn('Asia/Tokyo', new Date(Date.UTC(2026, 0, 1, 23, 30))).getDate()).toBe(2);
  const makkah = _pt(21.42, 39.83, new Date(2026, 5, 1), 'UmmAlQura');
  const h = +makkah.dhuhr.toLocaleTimeString('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', hour12: false });
  expect(h).toBe(12);
});
