import { describe, expect, it } from 'vitest';
import { decodeJwt, expiry, humanDuration } from './core';

// {"alg":"HS256","typ":"JWT"} . {"sub":"42","name":"Çağrı","exp":2000000000}
const token =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsIm5hbWUiOiLDh2HEn3LEsSIsImV4cCI6MjAwMDAwMDAwMH0.sig';

describe('jwt-decoder', () => {
  it('decodes utf-8 payloads and strips Bearer', () => {
    const d = decodeJwt(`Bearer ${token}`);
    expect(d.header.alg).toBe('HS256');
    expect(d.payload.name).toBe('Çağrı');
  });

  it('computes expiry', () => {
    expect(expiry({ exp: 100 }, 50)).toEqual({ state: 'valid', seconds: 50 });
    expect(expiry({ exp: 100 }, 150).state).toBe('expired');
    expect(expiry({ nbf: 100 }, 50).state).toBe('notYet');
    expect(expiry({}, 50).state).toBe('none');
  });

  it('formats durations', () => {
    expect(humanDuration(90061, 'en')).toBe('1d 1h');
    expect(humanDuration(5, 'tr')).toBe('5 sn');
  });

  it('rejects garbage', () => {
    expect(() => decodeJwt('hello')).toThrow();
  });
});
