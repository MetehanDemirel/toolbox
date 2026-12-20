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

/** Diyanet-style times (adhan's Turkey method, Shafi asr). */
export function prayerTimes(lat: number, lng: number, date: Date): Record<PrayerKey, Date> {
  const params = CalculationMethod.Turkey();
  params.madhab = Madhab.Shafi;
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
