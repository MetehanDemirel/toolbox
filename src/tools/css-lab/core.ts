export interface Stop {
  color: string;
  pos: number;
}
export type GradKind = 'linear' | 'radial' | 'conic';

export function gradientCss(kind: GradKind, angle: number, stops: Stop[]) {
  const s = [...stops].sort((a, b) => a.pos - b.pos).map((x) => `${x.color} ${x.pos}%`).join(', ');
  if (kind === 'linear') return `linear-gradient(${angle}deg in oklab, ${s})`;
  if (kind === 'radial') return `radial-gradient(circle in oklab, ${s})`;
  return `conic-gradient(from ${angle}deg in oklab, ${s})`;
}

export interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  alpha: number;
  inset: boolean;
}

const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${+a.toFixed(2)})`;
};

export const shadowCss = (list: Shadow[]) =>
  list.map((s) => `${s.inset ? 'inset ' : ''}${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${hexA(s.color, s.alpha)}`).join(',\n  ');

/** Smooth "elevation" stack: several soft layers read more natural than one hard shadow. */
export function layered(level: number, color = '#000000'): Shadow[] {
  return [1, 2, 4, 8, 16].slice(0, Math.max(1, Math.min(5, level))).map((k) => ({ x: 0, y: k, blur: k * 2, spread: 0, color, alpha: 0.08, inset: false }));
}

/** CSS clamp() for fluid sizing between two viewport widths (px in, rem out). */
export function fluid(minPx: number, maxPx: number, minVw: number, maxVw: number, root = 16) {
  const slope = (maxPx - minPx) / (maxVw - minVw);
  const intercept = minPx - slope * minVw;
  const r = (n: number) => +n.toFixed(4);
  return `clamp(${r(minPx / root)}rem, ${r(intercept / root)}rem + ${r(slope * 100)}vw, ${r(maxPx / root)}rem)`;
}
