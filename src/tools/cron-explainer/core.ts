import { CronExpressionParser } from 'cron-parser';
import cronstrue from 'cronstrue';
import 'cronstrue/locales/tr';

export { looksLikeCron } from './detect';

export function describeCron(expr: string, lang: 'tr' | 'en'): string {
  return cronstrue.toString(expr.trim(), { locale: lang, use24HourTimeFormat: true, verbose: false });
}

export function nextRuns(expr: string, count: number, from: Date, tz: string): Date[] {
  return CronExpressionParser.parse(expr.trim(), { currentDate: from, tz })
    .take(count)
    .map((d) => d.toDate());
}

export interface CronFields {
  minute: string;
  hour: string;
  dom: string;
  month: string;
  dow: string;
}

export const split = (expr: string): CronFields | null => {
  const p = expr.trim().split(/\s+/);
  if (p.length !== 5) return null;
  return { minute: p[0], hour: p[1], dom: p[2], month: p[3], dow: p[4] };
};

export const join = (f: CronFields) => [f.minute, f.hour, f.dom, f.month, f.dow].join(' ');

export const PRESETS: { expr: string; tr: string; en: string }[] = [
  { expr: '* * * * *', tr: 'Her dakika', en: 'Every minute' },
  { expr: '*/5 * * * *', tr: 'Her 5 dakikada', en: 'Every 5 minutes' },
  { expr: '0 * * * *', tr: 'Her saat başı', en: 'Hourly' },
  { expr: '0 9 * * 1-5', tr: 'Hafta içi 09:00', en: 'Weekdays 09:00' },
  { expr: '30 2 * * *', tr: 'Her gece 02:30', en: 'Nightly 02:30' },
  { expr: '0 0 1 * *', tr: 'Her ayın 1’i', en: 'Monthly on the 1st' },
  { expr: '0 18 * * 5', tr: 'Cuma 18:00', en: 'Fridays 18:00' },
  { expr: '0 0 1 1 *', tr: 'Yılbaşı', en: 'New Year' },
];
