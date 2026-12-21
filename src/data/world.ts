import { fold } from '@/lib/fuzzy';

/** ~34k world cities over 15k people (GeoNames, CC-BY 4.0), loaded on first use. */
export interface City {
  name: string;
  ascii: string;
  cc: string;
  country: string;
  lat: number;
  lon: number;
  pop: number;
  tz: string;
  key: string;
}

let cache: Promise<City[]> | null = null;

export function loadCities(): Promise<City[]> {
  cache ??= fetch('/data/world-cities.tsv')
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((t) => {
      const [head, ...rows] = t.split('\n');
      const countries = new Map(head.split('|').map((p) => p.split('=') as [string, string]));
      return rows.map((l) => {
        const [name, ascii, cc, lat, lon, pop, tz] = l.split('\t');
        const country = countries.get(cc) ?? cc;
        return { name, ascii: ascii || name, cc, country, lat: +lat, lon: +lon, pop: +pop, tz, key: fold(`${name} ${ascii} ${country}`) };
      });
    });
  cache.catch(() => (cache = null));
  return cache;
}

/** Prefix matches first, then substring; bigger cities win ties (rows are sorted by population). */
export function searchCities(cities: City[], q: string, limit = 10): City[] {
  const f = fold(q.trim());
  if (!f) return [];
  const [name, ...rest] = f.split(/\s*,\s*/);
  const country = rest.join(' ');
  const ok = (c: City) => !country || fold(c.country).startsWith(country) || c.cc.toLowerCase() === country;
  const pre: City[] = [];
  const sub: City[] = [];
  for (const c of cities) {
    if (!ok(c)) continue;
    const n = fold(c.name);
    const a = fold(c.ascii);
    if (n.startsWith(name) || a.startsWith(name)) pre.push(c);
    else if (sub.length < limit && c.key.includes(name)) sub.push(c);
    if (pre.length >= limit) break;
  }
  return [...pre, ...sub].slice(0, limit);
}

export const cityLabel = (c: City) => `${c.name}, ${c.country}`;
