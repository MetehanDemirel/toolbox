/** Colour math in sRGB / linear RGB / OKLab. Channels are 0..1 unless noted. */
export interface RGB {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

const NAMED: Record<string, string> = {
  black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00',
  orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', gray: '#808080', grey: '#808080', cyan: '#00ffff',
  magenta: '#ff00ff', lime: '#00ff00', navy: '#000080', teal: '#008080', maroon: '#800000', olive: '#808000',
  silver: '#c0c0c0', brown: '#a52a2a', gold: '#ffd700', indigo: '#4b0082', violet: '#ee82ee', coral: '#ff7f50',
  salmon: '#fa8072', crimson: '#dc143c', turquoise: '#40e0d0', beige: '#f5f5dc', tomato: '#ff6347', transparent: '#00000000',
};

const num = (s: string, scale: number) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / scale);
const hue = (s: string) => (s.endsWith('turn') ? parseFloat(s) * 360 : s.endsWith('rad') ? (parseFloat(s) * 180) / Math.PI : parseFloat(s));

/** Parse hex, rgb(), hsl(), hwb-less oklch(), or a common colour name. */
export function parseColor(input: string): RGB | null {
  let s = input.trim().toLowerCase();
  if (NAMED[s]) s = NAMED[s];
  let m = s.match(/^#?([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const v = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: v(0), g: v(2), b: v(4), a: h.length === 8 ? v(6) : 1 };
  }
  m = s.match(/^(rgba?|hsla?|oklch)\(\s*(.+?)\s*\)$/);
  if (!m) return null;
  const parts = m[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const a = parts[3] !== undefined ? clamp(num(parts[3], 1)) : 1;
  if (m[1].startsWith('rgb')) return { r: clamp(num(parts[0], 255)), g: clamp(num(parts[1], 255)), b: clamp(num(parts[2], 255)), a };
  if (m[1].startsWith('hsl')) return { ...hslToRgb(hue(parts[0]), num(parts[1], 100), num(parts[2], 100)), a };
  const L = num(parts[0], 1);
  const C = parts[1].endsWith('%') ? (parseFloat(parts[1]) / 100) * 0.4 : parseFloat(parts[1]);
  return { ...oklchToRgb(L, C, hue(parts[2])), a };
}

export function hslToRgb(h: number, s: number, l: number) {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0), g: f(8), b: f(4) };
}

export function rgbToHsl({ r, g, b }: RGB) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function rgbToOklch({ r, g, b }: RGB) {
  const [lr, lg, lb] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  const H = C < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c: C, h: H };
}

function oklchToLinear(L: number, C: number, H: number) {
  const A = C * Math.cos((H * Math.PI) / 180);
  const B = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (lin: number[]) => lin.every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** OKLCH → sRGB, reducing chroma until the colour fits the sRGB gamut. */
export function oklchToRgb(L: number, C: number, H: number) {
  let lin = oklchToLinear(L, C, H);
  if (!inGamut(lin)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinear(L, mid, H))) lo = mid;
      else hi = mid;
    }
    lin = oklchToLinear(L, lo, H);
  }
  const [r, g, b] = lin.map((c) => clamp(fromLin(clamp(c))));
  return { r, g, b };
}

const hex2 = (x: number) => Math.round(clamp(x) * 255).toString(16).padStart(2, '0');
export const toHex = (c: RGB) => `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${c.a < 1 ? hex2(c.a) : ''}`;
const r1 = (x: number, d = 1) => +x.toFixed(d);

export function formats(c: RGB) {
  const { h, s, l } = rgbToHsl(c);
  const o = rgbToOklch(c);
  const a = c.a < 1 ? ` / ${r1(c.a, 2)}` : '';
  const [R, G, B] = [c.r, c.g, c.b].map((x) => Math.round(x * 255));
  return {
    hex: toHex(c),
    rgb: `rgb(${R} ${G} ${B}${a})`,
    hsl: `hsl(${r1(h)} ${r1(s * 100)}% ${r1(l * 100)}%${a})`,
    oklch: `oklch(${r1(o.l * 100, 2)}% ${r1(o.c, 4)} ${r1(o.h, 2)}${a})`,
    int: String((R << 16) | (G << 8) | B),
  };
}

export function luminance({ r, g, b }: RGB) {
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

/** WCAG 2.x contrast ratio, 1..21. */
export function contrast(a: RGB, b: RGB) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export const wcag = (ratio: number) => ({
  aaNormal: ratio >= 4.5,
  aaLarge: ratio >= 3,
  aaaNormal: ratio >= 7,
  aaaLarge: ratio >= 4.5,
});

/** Tailwind-style 50…950 scale keeping the base hue, spaced evenly in OKLCH lightness. */
export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const LIGHT = [0.975, 0.94, 0.885, 0.81, 0.71, 0.62, 0.53, 0.45, 0.38, 0.32, 0.24];
export function scale(base: RGB) {
  const o = rgbToOklch(base);
  return STEPS.map((step, i) => {
    // Chroma peaks mid-scale and tapers at the ends, like hand-made palettes.
    const t = 1 - Math.abs(i - 5) / 6.5;
    const c = o.c * (0.35 + 0.65 * t);
    return { step, color: { ...oklchToRgb(LIGHT[i], c, o.h), a: 1 } };
  });
}

export type Harmony = 'complementary' | 'analogous' | 'triadic' | 'split' | 'tetradic' | 'mono';
export function harmony(base: RGB, kind: Harmony): RGB[] {
  const o = rgbToOklch(base);
  const rot = (d: number) => ({ ...oklchToRgb(o.l, o.c, o.h + d), a: 1 });
  switch (kind) {
    case 'complementary': return [base, rot(180)];
    case 'analogous': return [rot(-30), base, rot(30)];
    case 'triadic': return [base, rot(120), rot(240)];
    case 'split': return [base, rot(150), rot(210)];
    case 'tetradic': return [base, rot(90), rot(180), rot(270)];
    case 'mono': return [0.35, 0.5, 0.65, 0.8, 0.92].map((l) => ({ ...oklchToRgb(l, o.c, o.h), a: 1 }));
  }
}

/** Colour-vision-deficiency simulation (Machado et al. 2009, severity 1), applied in linear RGB. */
const CVD = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
} as const;
export type Cvd = keyof typeof CVD | 'achromatopsia';
export function simulate(c: RGB, kind: Cvd): RGB {
  const lin = [toLin(c.r), toLin(c.g), toLin(c.b)];
  if (kind === 'achromatopsia') {
    const y = fromLin(luminance(c));
    return { r: y, g: y, b: y, a: c.a };
  }
  const m = CVD[kind];
  const out = [0, 1, 2].map((i) => clamp(fromLin(clamp(m[i * 3] * lin[0] + m[i * 3 + 1] * lin[1] + m[i * 3 + 2] * lin[2]))));
  return { r: out[0], g: out[1], b: out[2], a: c.a };
}

/** Mix in OKLab, t = 0 → a, 1 → b. */
export function mix(a: RGB, b: RGB, t: number): RGB {
  const pa = rgbToOklch(a);
  const pb = rgbToOklch(b);
  const ax = pa.c * Math.cos((pa.h * Math.PI) / 180);
  const ay = pa.c * Math.sin((pa.h * Math.PI) / 180);
  const bx = pb.c * Math.cos((pb.h * Math.PI) / 180);
  const by = pb.c * Math.sin((pb.h * Math.PI) / 180);
  const x = ax + (bx - ax) * t;
  const y = ay + (by - ay) * t;
  return { ...oklchToRgb(pa.l + (pb.l - pa.l) * t, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI), a: a.a + (b.a - a.a) * t };
}

/** Dominant colours by k-means over RGBA pixels (sampled). Returns hex strings, most common first. */
export function dominant(rgba: Uint8ClampedArray, k = 6, iterations = 8): { hex: string; share: number }[] {
  const pts: number[][] = [];
  const step = Math.max(1, Math.floor(rgba.length / 4 / 6000));
  for (let i = 0; i < rgba.length; i += 4 * step) if (rgba[i + 3] > 127) pts.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
  if (!pts.length) return [];
  // Deterministic seeding: spread initial centres across the sorted luminance range.
  const sorted = [...pts].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  let centres = Array.from({ length: Math.min(k, pts.length) }, (_, i) => [...sorted[Math.floor(((i + 0.5) * sorted.length) / k)]]);
  let assign = new Array(pts.length).fill(0);
  for (let it = 0; it < iterations; it++) {
    assign = pts.map((p) => {
      let best = 0;
      let bd = Infinity;
      centres.forEach((c, j) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      return best;
    });
    centres = centres.map((c, j) => {
      const mine = pts.filter((_, i) => assign[i] === j);
      return mine.length ? [0, 1, 2].map((ch) => mine.reduce((a, p) => a + p[ch], 0) / mine.length) : c;
    });
  }
  const counts = centres.map((_, j) => assign.filter((a) => a === j).length);
  return centres
    .map((c, j) => ({ hex: toHex({ r: c[0] / 255, g: c[1] / 255, b: c[2] / 255, a: 1 }), share: counts[j] / pts.length }))
    .filter((x) => x.share > 0)
    .sort((a, b) => b.share - a.share);
}
