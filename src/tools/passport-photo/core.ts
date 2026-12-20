export interface PhotoSpec {
  id: string;
  name: { tr: string; en: string };
  wMm: number;
  hMm: number;
  /** chin-to-crown height range as a fraction of photo height */
  head: [number, number];
}

export const SPECS: PhotoSpec[] = [
  { id: 'tr-bio', name: { tr: 'Türkiye biyometrik (kimlik, pasaport, ehliyet)', en: 'Turkey biometric (ID, passport, licence)' }, wMm: 50, hMm: 60, head: [0.6, 0.75] },
  { id: 'schengen', name: { tr: 'Schengen vizesi', en: 'Schengen visa' }, wMm: 35, hMm: 45, head: [0.71, 0.8] },
  { id: 'us', name: { tr: 'ABD vizesi / pasaport', en: 'US visa / passport' }, wMm: 51, hMm: 51, head: [0.5, 0.69] },
  { id: 'uk', name: { tr: 'Birleşik Krallık', en: 'United Kingdom' }, wMm: 35, hMm: 45, head: [0.64, 0.75] },
  { id: 'vesikalik', name: { tr: 'Vesikalık (4,5×6)', en: 'Standard 4.5×6' }, wMm: 45, hMm: 60, head: [0.55, 0.7] },
];

export const DPI = 300;
export const mmToPx = (mm: number, dpi = DPI) => Math.round((mm / 25.4) * dpi);

export const SHEETS = [
  { id: '10x15', name: '10×15 cm', wMm: 152, hMm: 102 },
  { id: '13x18', name: '13×18 cm', wMm: 178, hMm: 127 },
  { id: 'a4', name: 'A4', wMm: 297, hMm: 210 },
];

/** How many copies fit in a grid on the sheet, with a gap between them. */
export function layout(sheetW: number, sheetH: number, w: number, h: number, gap: number) {
  const cols = Math.floor((sheetW + gap) / (w + gap));
  const rows = Math.floor((sheetH + gap) / (h + gap));
  return { cols, rows, count: cols * rows, offX: (sheetW - (cols * (w + gap) - gap)) / 2, offY: (sheetH - (rows * (h + gap) - gap)) / 2 };
}
