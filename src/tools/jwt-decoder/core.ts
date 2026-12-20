export const JWT_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;

export function b64urlDecode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

export function decodeJwt(token: string): DecodedJwt {
  const t = token.trim().replace(/^Bearer\s+/i, '');
  if (!JWT_RE.test(t)) throw new Error('Not a JWT (expected header.payload.signature)');
  const [h, p, sig] = t.split('.');
  return { header: JSON.parse(b64urlDecode(h)), payload: JSON.parse(b64urlDecode(p)), signature: sig };
}

export type ExpiryState = { state: 'none' } | { state: 'valid' | 'expired' | 'notYet'; seconds: number };

export function expiry(payload: Record<string, unknown>, nowSec = Date.now() / 1000): ExpiryState {
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : null;
  const exp = typeof payload.exp === 'number' ? payload.exp : null;
  if (nbf !== null && nowSec < nbf) return { state: 'notYet', seconds: nbf - nowSec };
  if (exp === null) return { state: 'none' };
  return exp > nowSec ? { state: 'valid', seconds: exp - nowSec } : { state: 'expired', seconds: nowSec - exp };
}

export function humanDuration(sec: number, lang: 'tr' | 'en'): string {
  const units: [number, string, string][] = [
    [86400, 'g', 'd'],
    [3600, 'sa', 'h'],
    [60, 'dk', 'm'],
    [1, 'sn', 's'],
  ];
  const parts: string[] = [];
  let s = Math.floor(sec);
  for (const [n, tr, en] of units) {
    if (s >= n || (n === 1 && !parts.length)) {
      parts.push(`${Math.floor(s / n)}${lang === 'tr' ? ` ${tr}` : en}`);
      s %= n;
    }
    if (parts.length === 2) break;
  }
  return parts.join(' ');
}
