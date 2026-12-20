/** Pull numbers out of free text: lines, commas, spaces, semicolons; supports "1.234,5" when lang is tr. */
export function extractNumbers(text: string, lang: 'tr' | 'en'): number[] {
  const tokens = text.match(lang === 'tr' ? /-?\d+(?:\.\d{3})*(?:,\d+)?|-?\d+(?:\.\d+)?/g : /-?\d+(?:,\d{3})*(?:\.\d+)?/g) ?? [];
  return tokens
    .map((t) => (lang === 'tr' ? (t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t) : t.replace(/,/g, '')))
    .map(Number)
    .filter(Number.isFinite);
}

/** Linear-interpolated percentile (same as Excel PERCENTILE.INC / numpy default). */
export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}

export interface Summary {
  n: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  min: number;
  max: number;
  range: number;
  varPop: number;
  varSample: number;
  sdPop: number;
  sdSample: number;
  q1: number;
  q3: number;
  iqr: number;
  outliers: number[];
  geoMean: number;
  cv: number;
}

export function summarize(xs: number[]): Summary | null {
  const n = xs.length;
  if (!n) return null;
  const s = [...xs].sort((a, b) => a - b);
  const sum = xs.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const ss = xs.reduce((a, x) => a + (x - mean) ** 2, 0);
  const counts = new Map<number, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  const maxC = Math.max(...counts.values());
  const modes = maxC > 1 ? [...counts].filter(([, c]) => c === maxC).map(([v]) => v) : [];
  const q1 = percentile(s, 0.25);
  const q3 = percentile(s, 0.75);
  const iqr = q3 - q1;
  const sdSample = n > 1 ? Math.sqrt(ss / (n - 1)) : NaN;
  return {
    n,
    sum,
    mean,
    median: percentile(s, 0.5),
    modes,
    min: s[0],
    max: s[n - 1],
    range: s[n - 1] - s[0],
    varPop: ss / n,
    varSample: n > 1 ? ss / (n - 1) : NaN,
    sdPop: Math.sqrt(ss / n),
    sdSample,
    q1,
    q3,
    iqr,
    outliers: s.filter((x) => x < q1 - 1.5 * iqr || x > q3 + 1.5 * iqr),
    geoMean: s[0] > 0 ? Math.exp(xs.reduce((a, x) => a + Math.log(x), 0) / n) : NaN,
    cv: mean !== 0 ? sdSample / Math.abs(mean) : NaN,
  };
}

export function histogram(xs: number[], bins = 12): { from: number; to: number; count: number }[] {
  if (!xs.length) return [];
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  const k = min === max ? 1 : Math.min(bins, Math.max(1, Math.ceil(Math.sqrt(xs.length))));
  const w = (max - min) / k || 1;
  const out = Array.from({ length: k }, (_, i) => ({ from: min + i * w, to: min + (i + 1) * w, count: 0 }));
  for (const x of xs) out[Math.min(k - 1, Math.floor((x - min) / w))].count++;
  return out;
}
