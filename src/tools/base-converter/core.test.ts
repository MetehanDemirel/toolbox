import { describe, expect, it } from 'vitest';
import { bitOp, group, parseBase, toBase, twos } from './core';

describe('base-converter', () => {
  it('parses with prefixes and separators', () => {
    expect(parseBase('0xFF', 16)).toBe(255n);
    expect(parseBase('1111_0000', 2)).toBe(240n);
    expect(parseBase('-777', 8)).toBe(-511n);
    expect(parseBase('12a', 10)).toBeNull();
    expect(toBase(parseBase('18446744073709551615', 10)!, 16)).toBe('ffffffffffffffff');
  });

  it('groups and two’s complement', () => {
    expect(group('11110000', 4)).toBe('1111 0000');
    expect(group('1234567', 3, '.')).toBe('1.234.567');
    expect(twos(-1n, 8)).toBe('11111111');
    expect(bitOp(0b1100n, 0b1010n, 'xor')).toBe(0b0110n);
    expect(bitOp(1n, 0n, 'not', 8)).toBe(254n);
  });
});
