import { describe, expect, it } from 'vitest';
import { bmi, bmiClass, bmr, healthyRange, macros, navyBodyFat } from './core';

describe('health-calc', () => {
  it('bmi', () => {
    expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
    expect(bmiClass(31).en).toBe('Obese');
    expect(healthyRange(170)[0]).toBeCloseTo(53.5, 1);
  });

  it('bmr and macros', () => {
    expect(bmr('m', 80, 180, 30)).toBe(1780);
    expect(bmr('f', 60, 165, 25)).toBeCloseTo(1345.25);
    expect(macros(2000, { p: 0.3, c: 0.4, f: 0.3 }).fat).toBeCloseTo(66.7, 1);
  });

  it('navy body fat in a plausible range', () => {
    expect(navyBodyFat('m', 180, 85, 38)).toBeGreaterThan(10);
    expect(navyBodyFat('m', 180, 85, 38)).toBeLessThan(25);
  });
});
