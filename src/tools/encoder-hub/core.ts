/* ── Base64 ──────────────────────────────────────────────── */

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const b64 = btoa(bin);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function base64ToBytes(s: string): Uint8Array<ArrayBuffer> {
  const clean = s.replace(/^data:[^,]*,/, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean.padEnd(Math.ceil(clean.length / 4) * 4, '=');
  const bin = atob(padded);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const b64EncodeText = (s: string, urlSafe = false) => bytesToBase64(new TextEncoder().encode(s), urlSafe);
export const b64DecodeText = (s: string) => new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(s));

export const looksLikeBase64 = (s: string) => {
  const t = s.trim();
  return t.length >= 12 && t.length % 4 !== 1 && /^[A-Za-z0-9+/_-]+={0,2}$/.test(t) && /[a-z]/.test(t) && /[A-Z0-9]/.test(t);
};

/** Sniff a file type from magic bytes so decoded base64 can be offered as the right download. */
export function sniffMime(b: Uint8Array): { mime: string; ext: string } | null {
  const sig = (...xs: number[]) => xs.every((x, i) => b[i] === x);
  if (sig(0x89, 0x50, 0x4e, 0x47)) return { mime: 'image/png', ext: 'png' };
  if (sig(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', ext: 'jpg' };
  if (sig(0x47, 0x49, 0x46, 0x38)) return { mime: 'image/gif', ext: 'gif' };
  if (sig(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45) return { mime: 'image/webp', ext: 'webp' };
  if (sig(0x25, 0x50, 0x44, 0x46)) return { mime: 'application/pdf', ext: 'pdf' };
  if (sig(0x50, 0x4b, 0x03, 0x04)) return { mime: 'application/zip', ext: 'zip' };
  if (sig(0x3c, 0x73, 0x76, 0x67) || sig(0x3c, 0x3f, 0x78, 0x6d)) return { mime: 'image/svg+xml', ext: 'svg' };
  return null;
}

/* ── URL ─────────────────────────────────────────────────── */

export type UrlMode = 'component' | 'full' | 'form';

export function urlEncode(s: string, mode: UrlMode): string {
  if (mode === 'full') return encodeURI(s);
  const e = encodeURIComponent(s);
  return mode === 'form' ? e.replace(/%20/g, '+') : e;
}

export function urlDecode(s: string): string {
  return decodeURIComponent(s.replace(/\+/g, ' '));
}

export interface ParsedUrl {
  parts: [string, string][];
  params: [string, string][];
}

export function parseUrl(s: string): ParsedUrl | null {
  let u: URL;
  try {
    u = new URL(s.trim());
  } catch {
    // bare query strings: "a=1&b=2" or "?a=1"
    if (!/^[?]?[^\s=&]+=/.test(s.trim())) return null;
    return { parts: [], params: [...new URLSearchParams(s.trim().replace(/^\?/, ''))] };
  }
  return {
    parts: [
      ['protocol', u.protocol],
      ['username', u.username],
      ['host', u.hostname],
      ['port', u.port],
      ['path', decodeURIComponent(u.pathname)],
      ['hash', u.hash],
    ].filter(([, v]) => v) as [string, string][],
    params: [...u.searchParams],
  };
}

export function buildQuery(params: [string, string][]): string {
  return new URLSearchParams(params.filter(([k]) => k)).toString();
}

/* ── HTML entities ───────────────────────────────────────── */

const NAMED: Record<string, string> = { '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot', "'": '#39', ' ': 'nbsp', '©': 'copy', '®': 'reg', '™': 'trade', '€': 'euro', '₺': '#8378' };

export function htmlEncode(s: string, all: boolean): string {
  return [...s]
    .map((c) => {
      if (NAMED[c] && (all || '&<>"\''.includes(c))) return `&${NAMED[c]};`;
      const cp = c.codePointAt(0)!;
      return all && cp > 127 ? `&#${cp};` : c;
    })
    .join('');
}

export function htmlDecode(s: string): string {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${s.replace(/</g, '&lt;')}`, 'text/html');
  return doc.body.textContent ?? '';
}

/* ── Hex / binary / unicode escapes ──────────────────────── */

export const textToHex = (s: string, sep = ' ') => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join(sep);

export function hexToText(s: string): string {
  const clean = s.replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '');
  if (clean.length % 2) throw new Error('Odd number of hex digits');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export const textToBinary = (s: string) => [...new TextEncoder().encode(s)].map((b) => b.toString(2).padStart(8, '0')).join(' ');

export function binaryToText(s: string): string {
  const groups = s.trim().split(/\s+/);
  if (groups.some((g) => !/^[01]{1,8}$/.test(g))) throw new Error('Expected 8-bit groups of 0/1');
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(groups.map((g) => parseInt(g, 2))));
}

export const unicodeEscape = (s: string) =>
  [...s]
    .map((c) => {
      const cp = c.codePointAt(0)!;
      return cp < 128 ? c : cp > 0xffff ? `\\u{${cp.toString(16)}}` : `\\u${cp.toString(16).padStart(4, '0')}`;
    })
    .join('');

export const unicodeUnescape = (s: string) =>
  s
    .replace(/\\u\{([0-9a-f]+)\}/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
