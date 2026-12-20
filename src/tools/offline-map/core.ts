export interface Pt {
  lat: number;
  lon: number;
  name?: string;
}

/** Great-circle distance in km. */
export function haversine(a: Pt, b: Pt): number {
  const R = 6371.0088;
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const pathKm = (pts: Pt[]) => pts.slice(1).reduce((a, p, i) => a + haversine(pts[i], p), 0);

/**
 * Rough road distance from a straight line. Roads wind; ~1.25× is a common average for
 * inter-city trips in Turkey (detour index), so we show both.
 */
export const ROAD_FACTOR = 1.25;

export function tripCost(km: number, litresPer100: number, pricePerLitre: number, people = 1) {
  const litres = (km * litresPer100) / 100;
  const cost = litres * pricePerLitre;
  return { litres, cost, perPerson: cost / Math.max(1, people) };
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function toGpx(pts: Pt[], name = 'toolbox route'): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="toolbox" xmlns="http://www.topografix.com/GPX/1/1">
  <rte><name>${esc(name)}</name>
${pts.map((p, i) => `    <rtept lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><name>${esc(p.name ?? `${i + 1}`)}</name></rtept>`).join('\n')}
  </rte>
</gpx>
`;
}

/** Parse "41.0082, 28.9784" or "41°00'29.5"N 28°58'42.2"E" style coordinates. */
export function parseLatLon(s: string): Pt | null {
  const dec = s.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/);
  const dms = [...s.matchAll(/(\d+)°\s*(\d+)['′]\s*(\d+(?:[.,]\d+)?)?["″]?\s*([NSEWKGDB])/gi)];
  if (dms.length === 2) {
    const v = (m: RegExpMatchArray) => {
      const n = Number(m[1]) + Number(m[2]) / 60 + Number((m[3] ?? '0').replace(',', '.')) / 3600;
      return /[SWGB]/i.test(m[4]) ? -n : n;
    };
    return { lat: v(dms[0]), lon: v(dms[1]) };
  }
  if (dec) {
    const lat = Number(dec[1].replace(',', '.'));
    const lon = Number(dec[2].replace(',', '.'));
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }
  return null;
}
