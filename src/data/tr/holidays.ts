/**
 * Turkish public holidays for any year. Fixed-date holidays are listed; Ramazan and Kurban
 * Bayramı are derived from the Umm al-Qura Hijri calendar via Intl, which matches the Diyanet
 * dates for 2024–2028 (checked); a one-day drift is possible in rare years.
 */
export interface Holiday {
  date: string; // YYYY-MM-DD
  tr: string;
  en: string;
  half?: boolean; // afternoon off (arife, 28 Ekim)
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const add = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });

function findHijri(year: number, month: number, day: number): Date | null {
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d = add(d, 1)) {
    const p = Object.fromEntries(hijri.formatToParts(d).map((x) => [x.type, x.value]));
    if (+p.month === month && +p.day === day) return d;
  }
  return null;
}

const cache = new Map<number, Holiday[]>();

export function trHolidays(year: number): Holiday[] {
  const hit = cache.get(year);
  if (hit) return hit;
  const fixed: Holiday[] = [
    { date: `${year}-01-01`, tr: 'Yılbaşı', en: 'New Year’s Day' },
    { date: `${year}-04-23`, tr: 'Ulusal Egemenlik ve Çocuk Bayramı', en: 'National Sovereignty and Children’s Day' },
    { date: `${year}-05-01`, tr: 'Emek ve Dayanışma Günü', en: 'Labour Day' },
    { date: `${year}-05-19`, tr: 'Atatürk’ü Anma, Gençlik ve Spor Bayramı', en: 'Youth and Sports Day' },
    { date: `${year}-07-15`, tr: 'Demokrasi ve Milli Birlik Günü', en: 'Democracy and National Unity Day' },
    { date: `${year}-08-30`, tr: 'Zafer Bayramı', en: 'Victory Day' },
    { date: `${year}-10-28`, tr: 'Cumhuriyet Bayramı arifesi', en: 'Republic Day eve', half: true },
    { date: `${year}-10-29`, tr: 'Cumhuriyet Bayramı', en: 'Republic Day' },
  ];
  const out = [...fixed];
  const ramazan = findHijri(year, 10, 1);
  if (ramazan) {
    out.push({ date: iso(add(ramazan, -1)), tr: 'Ramazan Bayramı arifesi', en: 'Eid al-Fitr eve', half: true });
    for (let i = 0; i < 3; i++) out.push({ date: iso(add(ramazan, i)), tr: `Ramazan Bayramı ${i + 1}. gün`, en: `Eid al-Fitr day ${i + 1}` });
  }
  const kurban = findHijri(year, 12, 10);
  if (kurban) {
    out.push({ date: iso(add(kurban, -1)), tr: 'Kurban Bayramı arifesi', en: 'Eid al-Adha eve', half: true });
    for (let i = 0; i < 4; i++) out.push({ date: iso(add(kurban, i)), tr: `Kurban Bayramı ${i + 1}. gün`, en: `Eid al-Adha day ${i + 1}` });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  cache.set(year, out);
  return out;
}

/** Full-day holidays as a lookup set over a year range. */
export function holidaySet(fromYear: number, toYear: number): Set<string> {
  const s = new Set<string>();
  for (let y = fromYear; y <= toYear; y++) for (const h of trHolidays(y)) if (!h.half) s.add(h.date);
  return s;
}
