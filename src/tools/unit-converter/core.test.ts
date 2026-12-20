import { describe, expect, it } from 'vitest';
import { convert, QUANTITIES } from './core';

const q = (id: string) => QUANTITIES.find((x) => x.id === id)!;

describe('unit-converter', () => {
  it('converts linear units', () => {
    expect(convert(q('length'), 'mi', 'km', 1)).toBeCloseTo(1.609344);
    expect(convert(q('area'), 'donum', 'm2', 2)).toBe(2000);
    expect(convert(q('data'), 'GiB', 'MB', 1)).toBeCloseTo(1073.741824);
  });

  it('converts non-linear units', () => {
    expect(convert(q('temp'), 'c', 'f', 100)).toBeCloseTo(212);
    expect(convert(q('temp'), 'k', 'c', 0)).toBeCloseTo(-273.15);
    expect(convert(q('fuel'), 'l100', 'kml', 5)).toBeCloseTo(20);
    expect(convert(q('fuel'), 'mpg', 'l100', 30)).toBeCloseTo(7.84, 2);
  });
});
