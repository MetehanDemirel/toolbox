/** Offline map regions: [west, south, east, north]. Sizes are estimated from tile counts. */
export interface Region {
  id: string;
  group: 'tr' | 'europe' | 'america' | 'asia' | 'other';
  tr: string;
  en: string;
  bbox: [number, number, number, number];
}

export const REGIONS: Region[] = [
  { id: 'turkey', group: 'tr', tr: 'Türkiye', en: 'Turkey', bbox: [25.6, 35.8, 44.9, 42.2] },
  { id: 'istanbul', group: 'tr', tr: 'İstanbul ve Marmara', en: 'Istanbul & Marmara', bbox: [26.0, 39.6, 31.0, 41.8] },
  { id: 'eu-west', group: 'europe', tr: 'Batı Avrupa', en: 'Western Europe', bbox: [-10.6, 35.9, 8.3, 59.0] },
  { id: 'eu-central', group: 'europe', tr: 'Orta Avrupa', en: 'Central Europe', bbox: [5.8, 45.7, 24.2, 55.1] },
  { id: 'eu-south', group: 'europe', tr: 'Güney Avrupa ve Balkanlar', en: 'Southern Europe & Balkans', bbox: [6.6, 34.8, 29.7, 47.1] },
  { id: 'eu-north', group: 'europe', tr: 'Kuzey Avrupa', en: 'Northern Europe', bbox: [4.5, 54.5, 31.6, 71.2] },
  { id: 'eu-east', group: 'europe', tr: 'Doğu Avrupa', en: 'Eastern Europe', bbox: [22.0, 44.3, 40.3, 56.2] },
  { id: 'na-usa-east', group: 'america', tr: 'ABD Doğu', en: 'USA East', bbox: [-91.0, 24.4, -66.9, 47.5] },
  { id: 'na-usa-west', group: 'america', tr: 'ABD Batı', en: 'USA West', bbox: [-124.8, 31.3, -91.0, 49.0] },
  { id: 'na-canada', group: 'america', tr: 'Kanada (güney)', en: 'Canada (south)', bbox: [-130.0, 42.0, -52.6, 56.0] },
  { id: 'na-mexico', group: 'america', tr: 'Meksika ve Orta Amerika', en: 'Mexico & Central America', bbox: [-118.4, 7.2, -77.2, 32.7] },
  { id: 'sa', group: 'america', tr: 'Güney Amerika', en: 'South America', bbox: [-81.4, -55.9, -34.8, 12.5] },
  { id: 'as-middle-east', group: 'asia', tr: 'Orta Doğu ve Kafkasya', en: 'Middle East & Caucasus', bbox: [34.0, 12.0, 63.4, 43.6] },
  { id: 'as-central', group: 'asia', tr: 'Orta Asya', en: 'Central Asia', bbox: [46.5, 35.1, 87.4, 55.5] },
  { id: 'as-south', group: 'asia', tr: 'Güney Asya', en: 'South Asia', bbox: [60.8, 5.9, 97.4, 37.1] },
  { id: 'as-east', group: 'asia', tr: 'Doğu Asya', en: 'East Asia', bbox: [97.0, 18.0, 146.0, 46.0] },
  { id: 'as-southeast', group: 'asia', tr: 'Güneydoğu Asya', en: 'Southeast Asia', bbox: [92.0, -11.0, 141.0, 28.5] },
  { id: 'af-north', group: 'other', tr: 'Kuzey Afrika', en: 'North Africa', bbox: [-17.1, 15.0, 37.0, 37.6] },
  { id: 'af-south', group: 'other', tr: 'Sahra altı Afrika', en: 'Sub-Saharan Africa', bbox: [-17.6, -35.0, 51.5, 15.0] },
  { id: 'oceania', group: 'other', tr: 'Avustralya ve Yeni Zelanda', en: 'Australia & New Zealand', bbox: [112.9, -47.3, 178.6, -10.0] },
];

export const DETAIL = [
  { z: 8, tr: 'Genel (şehirler, otoyollar)', en: 'Overview (cities, highways)' },
  { z: 11, tr: 'Yollar (ana ve ara yollar)', en: 'Roads (main & secondary)' },
  { z: 13, tr: 'Sokaklar (çoğu sokak)', en: 'Streets (most streets)' },
  { z: 14, tr: 'Tam ayrıntı (bina, patika)', en: 'Full detail (buildings, paths)' },
];

export function tileCount([w, s, e, n]: Region['bbox'], maxZ: number) {
  let c = 0;
  for (let z = 0; z <= maxZ; z++) {
    const N = 2 ** z;
    const tx = (x: number) => Math.max(0, Math.min(N - 1, Math.floor(((x + 180) / 360) * N)));
    const ty = (y: number) => {
      const r = (y * Math.PI) / 180;
      return Math.max(0, Math.min(N - 1, Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N)));
    };
    c += (tx(e) - tx(w) + 1) * (ty(s) - ty(n) + 1);
  }
  return c;
}

/** Rough size: land tiles average ~22 KB, but many tiles of a box are sea or empty. */
export const estimateBytes = (bbox: Region['bbox'], z: number) => tileCount(bbox, z) * (z >= 13 ? 14_000 : 9_000);
