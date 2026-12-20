import { describe, expect, it } from 'vitest';
import { hotp, isBase32, parseOtpUri, secondsLeft, toOtpUri, totp } from './otp';

// RFC 6238 test vector secret "12345678901234567890" in base32
const RFC = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('otp', () => {
  it('matches RFC 6238 / 4226 vectors', () => {
    expect(totp({ secret: RFC, algorithm: 'SHA1', digits: 8, period: 30 }, 59_000)).toBe('94287082');
    expect(totp({ secret: RFC, algorithm: 'SHA1', digits: 8, period: 30 }, 1111111109_000)).toBe('07081804');
    expect(hotp(RFC, 0)).toBe('755224');
    expect(hotp(RFC, 1)).toBe('287082');
  });

  it('parses and builds otpauth URIs', () => {
    const a = parseOtpUri('otpauth://totp/GitHub:ayse?secret=JBSWY3DPEHPK3PXP&issuer=GitHub')!;
    expect(a).toMatchObject({ issuer: 'GitHub', label: 'ayse', digits: 6, period: 30, algorithm: 'SHA1' });
    expect(parseOtpUri(toOtpUri(a))).toEqual(a);
    expect(parseOtpUri('https://x')).toBeNull();
  });

  it('helpers', () => {
    expect(isBase32('jbsw y3dp ehpk 3pxp')).toBe(true);
    expect(isBase32('hello')).toBe(false);
    expect(secondsLeft(30, 61_000)).toBe(29);
  });
});
