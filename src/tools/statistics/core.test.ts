import { describe, expect, it } from 'vitest';
import { extractNumbers, histogram, summarize } from './core';

describe('statistics', () => {
  it('extracts numbers in both conventions', () => {
    expect(extractNumbers('1.250,5; 3, 7\n-2', 'tr')).toEqual([1250.5, 3, 7, -2]);
    expect(extractNumbers('1,250.5 3 7 -2', 'en')).toEqual([1250.5, 3, 7, -2]);
  });

  it('summarizes', () => {
    const s = summarize([2, 4, 4, 4, 5, 5, 7, 9])!;
    expect(s.mean).toBe(5);
    expect(s.median).toBe(4.5);
    expect(s.modes).toEqual([4]);
    expect(s.sdPop).toBe(2);
    expect(s.sdSample).toBeCloseTo(2.138, 3);
    expect(s.q1).toBe(4);
    expect(summarize([1, 2, 3, 100])!.outliers).toEqual([100]);
    expect(summarize([]))?.toBeNull();
  });

  it('bins', () => {
    expect(histogram([1, 2, 3, 4]).reduce((a, b) => a + b.count, 0)).toBe(4);
  });
});
