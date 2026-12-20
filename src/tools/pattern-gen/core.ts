export const KINDS = ['dots', 'grid', 'stripes', 'checker', 'waves', 'zigzag', 'cross', 'triangles', 'hex'] as const;
export type Kind = (typeof KINDS)[number];

export interface PatOpts {
  kind: Kind;
  size: number;
  stroke: number;
  fg: string;
  bg: string;
  angle: number;
}

/** One seamless tile of the pattern as SVG markup. */
export function tile({ kind, size: s, stroke: w, fg, bg, angle }: PatOpts): string {
  const h = s / 2;
  const line = `fill="none" stroke="${fg}" stroke-width="${w}"`;
  const shapes: Record<Kind, string> = {
    dots: `<circle cx="${h}" cy="${h}" r="${Math.max(0.5, w)}" fill="${fg}"/>`,
    grid: `<path d="M${s} 0H0V${s}" ${line}/>`,
    stripes: `<rect width="${s}" height="${w}" fill="${fg}"/>`,
    checker: `<rect width="${h}" height="${h}" fill="${fg}"/><rect x="${h}" y="${h}" width="${h}" height="${h}" fill="${fg}"/>`,
    waves: `<path d="M0 ${h}Q${s / 4} ${h - s / 4} ${h} ${h}T${s} ${h}" ${line}/>`,
    zigzag: `<path d="M0 ${h + s / 6}L${h} ${h - s / 6}L${s} ${h + s / 6}" ${line}/>`,
    cross: `<path d="M${h} ${h - s / 6}V${h + s / 6}M${h - s / 6} ${h}H${h + s / 6}" ${line} stroke-linecap="round"/>`,
    triangles: `<path d="M0 ${s}L${h} 0L${s} ${s}Z" fill="${fg}"/>`,
    hex: `<path d="M${h} 0L${s} ${s / 4}V${(s * 3) / 4}L${h} ${s}L0 ${(s * 3) / 4}V${s / 4}Z" ${line}/>`,
  };
  const rot = angle ? ` patternTransform="rotate(${angle})"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><defs><pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse"${rot}>${shapes[kind]}</pattern></defs><rect width="100%" height="100%" fill="${bg}"/><rect width="100%" height="100%" fill="url(#p)"/></svg>`;
}

/** Compact, CSS-safe data URI (quotes and # escaped, no base64 bloat). */
export const dataUri = (svg: string) =>
  `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[<>#%{}]/g, (c) => encodeURIComponent(c))}")`;
