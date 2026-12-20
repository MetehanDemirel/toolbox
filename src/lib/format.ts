import type { Lang } from './types';

const locale = (lang: Lang) => (lang === 'tr' ? 'tr-TR' : 'en-US');

export function fmtNum(n: number, lang: Lang, maxDigits = 2, minDigits = 0): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString(locale(lang), { maximumFractionDigits: maxDigits, minimumFractionDigits: minDigits });
}

export function fmtMoney(n: number, lang: Lang, currency = 'TRY'): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString(locale(lang), { style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

export const fmtPct = (n: number, lang: Lang, digits = 2) => `%${fmtNum(n, lang, digits)}`.replace(/^%(.*)$/, lang === 'tr' ? '%$1' : '$1%');

/**
 * Parse human numbers in either convention: "1.250,50" (TR), "1,250.50" (EN), "1250,5", "1e3".
 * The last separator wins as the decimal mark when both appear. With lang 'tr', a lone dot
 * followed by exactly three digits ("3.000") is a thousands separator, as Turkish users write it.
 */
export function parseNum(raw: string, lang?: Lang): number {
  let s = raw.trim().replace(/[\s ₺$€£%]/g, '').replace(/^\+/, '');
  if (!s) return NaN;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma > -1) {
    s = /^-?\d{1,3}(,\d{3}){2,}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s) && ((s.match(/\./g) ?? []).length > 1 || lang === 'tr')) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
