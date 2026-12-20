export type Unit = 's' | 'ms' | 'us' | 'ns' | 'iso' | 'text';

/** Parse a timestamp in any common shape; numbers are classified by magnitude. */
export function parseAny(raw: string, now = new Date()): { date: Date; unit: Unit } | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^(now|şimdi|simdi)$/i.test(s)) return { date: now, unit: 'text' };
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const n = Number(s);
    const abs = Math.abs(n);
    // seconds until year ~5138, then ms, µs, ns
    if (abs < 1e11) return { date: new Date(n * 1000), unit: 's' };
    if (abs < 1e14) return { date: new Date(n), unit: 'ms' };
    if (abs < 1e17) return { date: new Date(n / 1000), unit: 'us' };
    return { date: new Date(Number(BigInt(s.split('.')[0]) / 1_000_000n)), unit: 'ns' };
  }
  // dd.mm.yyyy with optional hh:mm(:ss), the Turkish everyday format Date() cannot parse
  const tr = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (tr) {
    const d = new Date(+tr[3], +tr[2] - 1, +tr[1], +(tr[4] ?? 0), +(tr[5] ?? 0), +(tr[6] ?? 0));
    return Number.isNaN(d.getTime()) ? null : { date: d, unit: 'text' };
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return { date: d, unit: /^\d{4}-\d{2}-\d{2}T/.test(s) ? 'iso' : 'text' };
}

/** ISO-8601 week number and week-year. */
export function isoWeek(d: Date): { week: number; year: number } {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { week: Math.ceil(((t.getTime() - y0.getTime()) / 86400000 + 1) / 7), year: t.getUTCFullYear() };
}

export function dayOfYear(d: Date): number {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000);
}

export function relative(d: Date, now: Date, lang: 'tr' | 'en'): string {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const s = (d.getTime() - now.getTime()) / 1000;
  const a = Math.abs(s);
  if (a < 60) return rtf.format(Math.round(s), 'second');
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (a < 86400 * 30) return rtf.format(Math.round(s / 86400), 'day');
  if (a < 86400 * 365) return rtf.format(Math.round(s / (86400 * 30.44)), 'month');
  return rtf.format(Math.round(s / (86400 * 365.25)), 'year');
}

export function inZone(d: Date, tz: string, lang: 'tr' | 'en'): string {
  return new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    timeZone: tz,
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(d);
}

/** RFC 2822 / HTTP-date style. */
export const rfc2822 = (d: Date) => d.toUTCString().replace('GMT', '+0000');
