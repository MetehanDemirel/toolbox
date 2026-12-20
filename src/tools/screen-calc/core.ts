const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

const NAMED: [number, string][] = [[16 / 9, '16:9'], [16 / 10, '16:10'], [4 / 3, '4:3'], [21 / 9, '21:9'], [32 / 9, '32:9'], [3 / 2, '3:2'], [1, '1:1'], [9 / 16, '9:16'], [5 / 4, '5:4']];

/** Exact ratio when it's a common one, else the marketing name it's sold as (2560×1080 → ≈21:9), else the reduced fraction. */
export function aspect(w: number, h: number): string {
  if (!(w > 0 && h > 0)) return '—';
  const g = gcd(Math.round(w), Math.round(h));
  const exact = `${Math.round(w) / g}:${Math.round(h) / g}`;
  if (NAMED.some(([, n]) => n === exact)) return exact;
  const near = NAMED.find(([v]) => Math.abs(v - w / h) / v < 0.03);
  return near ? `≈${near[1]}` : Math.round(w) / g <= 50 ? exact : `${(w / h).toFixed(3)}:1`;
}

export const ppi = (w: number, h: number, diagIn: number) => Math.hypot(w, h) / diagIn;

/** Physical width/height (cm) from pixel size and diagonal. */
export function physical(w: number, h: number, diagIn: number): { w: number; h: number } {
  const k = (diagIn * 2.54) / Math.hypot(w, h);
  return { w: w * k, h: h * k };
}

/** Distance (cm) beyond which a 20/20 eye can't resolve individual pixels (1 arcminute). */
export const retinaDistanceCm = (ppiVal: number) => (1 / (ppiVal * Math.tan(Math.PI / 10800))) * 2.54;

export const scaleTo = (w: number, h: number, newW: number) => Math.round((newW * h) / w);
