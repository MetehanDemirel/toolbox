import { HOTP, Secret, TOTP, URI } from 'otpauth';

export type OtpAlgo = 'SHA1' | 'SHA256' | 'SHA512';

export interface OtpAccount {
  id: string;
  issuer: string;
  label: string;
  secret: string; // base32
  algorithm: OtpAlgo;
  digits: number;
  period: number;
}

const clean = (s: string) => s.replace(/[\s-]/g, '').toUpperCase();

export const isBase32 = (s: string) => /^[A-Z2-7]+=*$/.test(clean(s)) && clean(s).length >= 16;

export function totp(a: Pick<OtpAccount, 'secret' | 'algorithm' | 'digits' | 'period'>, timestamp = Date.now()): string {
  return new TOTP({ secret: Secret.fromBase32(clean(a.secret)), algorithm: a.algorithm, digits: a.digits, period: a.period }).generate({ timestamp });
}

export function hotp(secret: string, counter: number, digits = 6, algorithm: OtpAlgo = 'SHA1'): string {
  return new HOTP({ secret: Secret.fromBase32(clean(secret)), algorithm, digits }).generate({ counter });
}

export function parseOtpUri(uri: string): Omit<OtpAccount, 'id'> | null {
  try {
    const o = URI.parse(uri.trim());
    if (!(o instanceof TOTP)) return null;
    return { issuer: o.issuer, label: o.label, secret: o.secret.base32, algorithm: o.algorithm as OtpAlgo, digits: o.digits, period: o.period };
  } catch {
    return null;
  }
}

export function toOtpUri(a: Omit<OtpAccount, 'id'>): string {
  return new TOTP({ issuer: a.issuer, label: a.label, secret: Secret.fromBase32(clean(a.secret)), algorithm: a.algorithm, digits: a.digits, period: a.period }).toString();
}

export const secondsLeft = (period: number, now = Date.now()) => period - (Math.floor(now / 1000) % period);
