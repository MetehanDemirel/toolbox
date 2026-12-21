import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

export type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const NAMES: Record<PrayerKey, { tr: string; en: string }> = {
  fajr: { tr: 'İmsak', en: 'Fajr' },
  sunrise: { tr: 'Güneş', en: 'Sunrise' },
  dhuhr: { tr: 'Öğle', en: 'Dhuhr' },
  asr: { tr: 'İkindi', en: 'Asr' },
  maghrib: { tr: 'Akşam', en: 'Maghrib' },
  isha: { tr: 'Yatsı', en: 'Isha' },
};

export type Method = 'Turkey' | 'MuslimWorldLeague' | 'NorthAmerica' | 'Egyptian' | 'UmmAlQura' | 'Karachi' | 'Dubai' | 'Qatar' | 'Kuwait' | 'Singapore' | 'Tehran' | 'MoonsightingCommittee';

export const METHODS: Record<Method, { tr: string; en: string }> = {
  Turkey: { tr: 'Diyanet (Türkiye)', en: 'Diyanet (Turkey)' },
  MuslimWorldLeague: { tr: 'Müslüman Dünya Birliği', en: 'Muslim World League' },
  NorthAmerica: { tr: 'ISNA (Kuzey Amerika)', en: 'ISNA (North America)' },
  Egyptian: { tr: 'Mısır', en: 'Egyptian' },
  UmmAlQura: { tr: 'Ümmü’l-Kurâ (Mekke)', en: 'Umm al-Qura (Makkah)' },
  Karachi: { tr: 'Karaçi', en: 'Karachi' },
  Dubai: { tr: 'Dubai', en: 'Dubai' },
  Qatar: { tr: 'Katar', en: 'Qatar' },
  Kuwait: { tr: 'Kuveyt', en: 'Kuwait' },
  Singapore: { tr: 'Singapur', en: 'Singapore' },
  Tehran: { tr: 'Tahran', en: 'Tehran' },
  MoonsightingCommittee: { tr: 'Hilal Gözlem Komitesi', en: 'Moonsighting Committee' },
};

/** The method people in a country usually follow. */
export function defaultMethod(cc: string): Method {
  const by: Record<string, Method> = {
    TR: 'Turkey', CY: 'Turkey', AZ: 'Turkey', US: 'NorthAmerica', CA: 'NorthAmerica', EG: 'Egyptian', SD: 'Egyptian', LY: 'Egyptian', SA: 'UmmAlQura', YE: 'UmmAlQura',
    PK: 'Karachi', IN: 'Karachi', BD: 'Karachi', AF: 'Karachi', AE: 'Dubai', QA: 'Qatar', KW: 'Kuwait', SG: 'Singapore', MY: 'Singapore', ID: 'Singapore', IR: 'Tehran', GB: 'MoonsightingCommittee',
  };
  return by[cc] ?? 'MuslimWorldLeague';
}

/** Year/month/day as seen in a time zone (the calendar day the times are for). */
export function dayIn(tz: string, d: Date): Date {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d).map((x) => [x.type, x.value]));
  return new Date(+p.year, +p.month - 1, +p.day);
}

/** Prayer times for a place; Diyanet (Turkey method, Shafi asr) by default. */
export function prayerTimes(lat: number, lng: number, date: Date, method: Method = 'Turkey', hanafi = false): Record<PrayerKey, Date> {
  const params = CalculationMethod[method]();
  params.madhab = hanafi ? Madhab.Hanafi : Madhab.Shafi;
  const t = new PrayerTimes(new Coordinates(lat, lng), date, params);
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

export function nextPrayer(times: Record<PrayerKey, Date>, now: Date): PrayerKey | null {
  return (Object.keys(times) as PrayerKey[]).find((k) => times[k] > now) ?? null;
}

const hijriFmt = (lang: 'tr' | 'en') => new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric' });

export const hijriDate = (d: Date, lang: 'tr' | 'en') => hijriFmt(lang).format(d);

const parts = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d).map((p) => [p.type, p.value]));

/** All Gregorian dates of Ramadan in the Hijri year that overlaps the given Gregorian year. */
export function ramadanDays(gYear: number): Date[] {
  const out: Date[] = [];
  for (let d = new Date(gYear, 0, 1); d.getFullYear() === gYear; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (parts(d).month === '9') out.push(d);
  }
  return out;
}
