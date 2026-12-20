import { describe, expect, it } from 'vitest';
import { aspect, physical, ppi, retinaDistanceCm, scaleTo } from './core';

describe('screen-calc', () => {
  it('ratios', () => {
    expect(aspect(1920, 1080)).toBe('16:9');
    expect(aspect(2560, 1080)).toBe('≈21:9');
    expect(aspect(1600, 1200)).toBe('4:3');
    expect(aspect(3440, 1440)).toBe('≈21:9');
    expect(scaleTo(1920, 1080, 1280)).toBe(720);
  });

  it('density and size', () => {
    expect(ppi(2560, 1440, 27)).toBeCloseTo(108.8, 1);
    expect(physical(1920, 1080, 24).w).toBeCloseTo(53.1, 1);
    expect(retinaDistanceCm(108.8)).toBeCloseTo(80.3, 0);
  });
});
