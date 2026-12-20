import { describe, expect, it } from 'vitest';
import { applyUmask, fromOctal, fromSymbolic, toOctal, toSymbolic, toUgo } from './core';

describe('chmod', () => {
  it('round-trips octal and symbolic', () => {
    expect(toSymbolic(fromOctal('755')!)).toBe('rwxr-xr-x');
    expect(toSymbolic(fromOctal('644')!)).toBe('rw-r--r--');
    expect(toOctal(fromSymbolic('rwxr-x---')!)).toBe('750');
    expect(toOctal(fromSymbolic('-rw-r--r--')!)).toBe('644');
  });

  it('handles special bits', () => {
    expect(toSymbolic(fromOctal('4755')!)).toBe('rwsr-xr-x');
    expect(toSymbolic(fromOctal('1777')!)).toBe('rwxrwxrwt');
    expect(toSymbolic(fromOctal('2644')!)).toBe('rw-r-Sr--');
    expect(toOctal(fromSymbolic('rwsr-xr-x')!)).toBe('4755');
    expect(toOctal(fromSymbolic('rw-r-Sr--')!)).toBe('2644');
  });

  it('formats ugo and umask', () => {
    expect(toUgo(0o750)).toBe('u=rwx,g=rx,o=');
    expect(toOctal(applyUmask(0o022, false))).toBe('644');
    expect(toOctal(applyUmask(0o022, true))).toBe('755');
    expect(fromOctal('9')).toBeNull();
  });
});
