import { describe, expect, it } from 'vitest';
import { isValidIban, isValidTckn, isValidVkn, luhn, tcknFrom9, trIban } from './validators';

describe('validators', () => {
  it('TCKN', () => {
    expect(isValidTckn('10000000146')).toBe(true);
    expect(isValidTckn('10000000147')).toBe(false);
    expect(isValidTckn('01234567890')).toBe(false);
    expect(isValidTckn(tcknFrom9('123456789'))).toBe(true);
  });

  it('VKN', () => {
    expect(isValidVkn('123456789')).toBe(false);
    // exactly one check digit must validate for any 9-digit prefix
    const valid = Array.from({ length: 10 }, (_, d) => isValidVkn(`001023506${d}`)).filter(Boolean);
    expect(valid).toHaveLength(1);
  });

  it('IBAN', () => {
    expect(isValidIban('TR33 0006 1005 1978 6457 8413 26')).toBe(true);
    expect(isValidIban('TR33 0006 1005 1978 6457 8413 27')).toBe(false);
    expect(isValidIban('DE89370400440532013000')).toBe(true);
    expect(isValidIban(trIban('00062', '0000000012345678'))).toBe(true);
  });

  it('Luhn', () => {
    expect(luhn('4111 1111 1111 1111')).toBe(true);
    expect(luhn('4111 1111 1111 1112')).toBe(false);
  });
});
