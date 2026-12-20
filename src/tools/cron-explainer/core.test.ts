import { describe, expect, it } from 'vitest';
import { describeCron, join, looksLikeCron, nextRuns, split } from './core';

describe('cron-explainer', () => {
  it('detects cron', () => {
    expect(looksLikeCron('*/5 * * * *')).toBe(true);
    expect(looksLikeCron('0 9 * * MON-FRI')).toBe(true);
    expect(looksLikeCron('@daily')).toBe(true);
    expect(looksLikeCron('hello there my friend ok')).toBe(false);
  });

  it('describes in Turkish and English', () => {
    expect(describeCron('0 9 * * 1-5', 'en')).toBe('At 09:00, Monday through Friday');
    expect(describeCron('0 9 * * 1-5', 'tr')).toContain('Pazartesi');
  });

  it('computes next runs in a time zone', () => {
    const runs = nextRuns('0 9 * * *', 2, new Date('2026-12-20T10:00:00Z'), 'Europe/Istanbul');
    expect(runs.map((d) => d.toISOString())).toEqual(['2026-12-21T06:00:00.000Z', '2026-12-22T06:00:00.000Z']);
  });

  it('splits and joins fields', () => {
    expect(join(split('1 2 3 4 5')!)).toBe('1 2 3 4 5');
    expect(split('1 2 3')).toBeNull();
  });
});
