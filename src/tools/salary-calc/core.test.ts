import { describe, expect, it } from 'vitest';
import { RATES_2026 as r } from '@/data/tr/rates';
import { taxOn, yearFromGross, yearFromNet } from './core';

describe('salary-calc', () => {
  it('progressive tax', () => {
    expect(taxOn(100000, r.taxBrackets)).toBe(15000);
    expect(taxOn(200000, r.taxBrackets)).toBe(190000 * 0.15 + 10000 * 0.2);
  });

  it('minimum wage nets to 85% with no income/stamp tax', () => {
    const y = yearFromGross(r.minWageGross, r);
    expect(y[0].net).toBeCloseTo(28075.5, 2);
    expect(y.every((m) => m.incomeTax === 0 && m.stamp === 0)).toBe(true);
  });

  it('higher salaries pay more tax later in the year', () => {
    const y = yearFromGross(100000, r);
    expect(y[11].net).toBeLessThan(y[0].net);
    expect(y[0].incomeTax).toBeGreaterThan(0);
  });

  it('net → gross inverts gross → net', () => {
    const y = yearFromNet(60000, r);
    for (const m of y) expect(m.net).toBeCloseTo(60000, 1);
    expect(y[11].gross).toBeGreaterThan(y[0].gross);
  });
});
