import { describe, expect, it } from 'vitest';
import { fmtMoney, parseNum } from './format';

describe('format', () => {
  it('parses both number conventions', () => {
    expect(parseNum('1.250,50')).toBe(1250.5);
    expect(parseNum('1,250.50')).toBe(1250.5);
    expect(parseNum('1250,5')).toBe(1250.5);
    expect(parseNum('12.5')).toBe(12.5);
    expect(parseNum('1.000.000')).toBe(1000000);
    expect(parseNum('₺ 3.000', 'tr')).toBe(3000);
    expect(parseNum('3.000', 'en')).toBe(3);
    expect(parseNum('%18')).toBe(18);
    expect(parseNum('-4,2')).toBe(-4.2);
    expect(parseNum('abc')).toBeNaN();
    expect(parseNum('')).toBeNaN();
  });

  it('formats TRY in Turkish style', () => {
    expect(fmtMoney(1234.5, 'tr')).toBe('₺1.234,50');
  });
});
