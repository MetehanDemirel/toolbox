/** CadCraft model, geometry, snapping and DXF/SVG I/O. World units are millimetres, y up. */

export type P = [number, number];
export type Ent =
  | { id: string; layer: string; type: 'line'; a: P; b: P }
  | { id: string; layer: string; type: 'poly'; pts: P[]; closed: boolean }
  | { id: string; layer: string; type: 'circle'; c: P; r: number }
  | { id: string; layer: string; type: 'arc'; c: P; r: number; a0: number; a1: number }
  | { id: string; layer: string; type: 'text'; at: P; text: string; h: number }
  | { id: string; layer: string; type: 'dim'; a: P; b: P; off: number };

export interface Layer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
}
export interface Drawing {
  layers: Layer[];
  ents: Ent[];
  active: string;
  grid: number;
}

let n = 0;
export const eid = () => `e${Date.now().toString(36)}${(n++).toString(36)}`;

export const newDrawing = (): Drawing => ({
  layers: [
    { id: '0', name: '0', color: '#e5e7eb', visible: true, locked: false },
    { id: 'dims', name: 'Ölçü', color: '#38bdf8', visible: true, locked: false },
    { id: 'text', name: 'Metin', color: '#fbbf24', visible: true, locked: false },
  ],
  ents: [],
  active: '0',
  grid: 10,
});

export const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const angleDeg = (a: P, b: P) => ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI + 360) % 360;

/** Circle through three points (for the 3-point arc tool). */
export function circle3(a: P, b: P, c: P): { c: P; r: number } | null {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-9) return null;
  const sq = (p: P) => p[0] * p[0] + p[1] * p[1];
  const ux = (sq(a) * (b[1] - c[1]) + sq(b) * (c[1] - a[1]) + sq(c) * (a[1] - b[1])) / d;
  const uy = (sq(a) * (c[0] - b[0]) + sq(b) * (a[0] - c[0]) + sq(c) * (b[0] - a[0])) / d;
  return { c: [ux, uy], r: dist([ux, uy], a) };
}

/** Arc from three points: start, a point on the arc, end (angles in degrees, counter-clockwise). */
export function arc3(a: P, m: P, b: P): { c: P; r: number; a0: number; a1: number } | null {
  const cc = circle3(a, m, b);
  if (!cc) return null;
  const ang = (p: P) => ((Math.atan2(p[1] - cc.c[1], p[0] - cc.c[0]) * 180) / Math.PI + 360) % 360;
  let a0 = ang(a);
  let a1 = ang(b);
  const am = ang(m);
  const ccwHas = (s: number, e: number, x: number) => ((x - s + 360) % 360) <= ((e - s + 360) % 360);
  if (!ccwHas(a0, a1, am)) [a0, a1] = [a1, a0];
  return { ...cc, a0, a1 };
}

/** Points the cursor can snap to, with their kind. */
export function snapPoints(e: Ent): { p: P; kind: 'end' | 'mid' | 'center' | 'quad' }[] {
  switch (e.type) {
    case 'line':
    case 'dim':
      return [{ p: e.a, kind: 'end' }, { p: e.b, kind: 'end' }, { p: mid(e.a, e.b), kind: 'mid' }];
    case 'poly': {
      const out: { p: P; kind: 'end' | 'mid' }[] = e.pts.map((p) => ({ p, kind: 'end' as const }));
      const segs = e.closed ? e.pts.length : e.pts.length - 1;
      for (let i = 0; i < segs; i++) out.push({ p: mid(e.pts[i], e.pts[(i + 1) % e.pts.length]), kind: 'mid' });
      return out;
    }
    case 'circle':
      return [{ p: e.c, kind: 'center' }, ...[0, 90, 180, 270].map((d) => ({ p: [e.c[0] + e.r * Math.cos((d * Math.PI) / 180), e.c[1] + e.r * Math.sin((d * Math.PI) / 180)] as P, kind: 'quad' as const }))];
    case 'arc': {
      const at = (d: number): P => [e.c[0] + e.r * Math.cos((d * Math.PI) / 180), e.c[1] + e.r * Math.sin((d * Math.PI) / 180)];
      return [{ p: e.c, kind: 'center' }, { p: at(e.a0), kind: 'end' }, { p: at(e.a1), kind: 'end' }];
    }
    case 'text':
      return [{ p: e.at, kind: 'end' }];
  }
}

/** Distance from a point to an entity (for picking). */
export function hitDist(e: Ent, p: P): number {
  const seg = (a: P, b: P) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return dist(p, [a[0] + t * dx, a[1] + t * dy]);
  };
  switch (e.type) {
    case 'line':
    case 'dim':
      return seg(e.a, e.b);
    case 'poly': {
      let m = Infinity;
      const k = e.closed ? e.pts.length : e.pts.length - 1;
      for (let i = 0; i < k; i++) m = Math.min(m, seg(e.pts[i], e.pts[(i + 1) % e.pts.length]));
      return m;
    }
    case 'circle':
      return Math.abs(dist(p, e.c) - e.r);
    case 'arc': {
      const ang = ((Math.atan2(p[1] - e.c[1], p[0] - e.c[0]) * 180) / Math.PI + 360) % 360;
      const inside = ((ang - e.a0 + 360) % 360) <= ((e.a1 - e.a0 + 360) % 360);
      return inside ? Math.abs(dist(p, e.c) - e.r) : Infinity;
    }
    case 'text':
      return dist(p, e.at) < e.h * Math.max(1, e.text.length * 0.6) ? 0 : Infinity;
  }
}

export function bbox(ents: Ent[]): [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (p: P, r = 0) => {
    x0 = Math.min(x0, p[0] - r);
    y0 = Math.min(y0, p[1] - r);
    x1 = Math.max(x1, p[0] + r);
    y1 = Math.max(y1, p[1] + r);
  };
  for (const e of ents) {
    if (e.type === 'line' || e.type === 'dim') (add(e.a), add(e.b));
    else if (e.type === 'poly') e.pts.forEach((p) => add(p));
    else if (e.type === 'circle' || e.type === 'arc') add(e.c, e.r);
    else add(e.at, e.h * e.text.length * 0.6);
  }
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
}

export function moveEnt(e: Ent, d: P): Ent {
  const m = (p: P): P => [p[0] + d[0], p[1] + d[1]];
  switch (e.type) {
    case 'line':
    case 'dim':
      return { ...e, a: m(e.a), b: m(e.b) };
    case 'poly':
      return { ...e, pts: e.pts.map(m) };
    case 'circle':
    case 'arc':
      return { ...e, c: m(e.c) };
    case 'text':
      return { ...e, at: m(e.at) };
  }
}

/** Parse typed coordinates: "x,y" absolute, "@dx,dy" relative, "@len<ang" polar, or a bare length along `dir`. */
export function parseInput(s: string, last: P | null, dir: P | null): P | null {
  const t = s.trim().replace(/\s+/g, '');
  const num = '(-?\\d+(?:[.,]\\d+)?)';
  const f = (x: string) => parseFloat(x.replace(',', '.'));
  let m = t.match(new RegExp(`^@${num}<${num}$`));
  if (m && last) {
    const a = (f(m[2]) * Math.PI) / 180;
    return [last[0] + f(m[1]) * Math.cos(a), last[1] + f(m[1]) * Math.sin(a)];
  }
  m = t.match(new RegExp(`^(@?)${num};${num}$`)) ?? t.match(/^(@?)(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
  if (m) {
    const x = f(m[2]);
    const y = f(m[3]);
    return m[1] && last ? [last[0] + x, last[1] + y] : [x, y];
  }
  m = t.match(new RegExp(`^${num}$`));
  if (m && last && dir) {
    const l = Math.hypot(dir[0], dir[1]) || 1;
    const len = f(m[1]);
    return [last[0] + (dir[0] / l) * len, last[1] + (dir[1] / l) * len];
  }
  return null;
}

/* ── DXF (R12 ASCII) ─────────────────────────────────────── */

const fx = (v: number) => (Math.round(v * 1e6) / 1e6).toString();

export function toDxf(d: Drawing): string {
  const out: string[] = [];
  const g = (code: number, v: string | number) => out.push(String(code), typeof v === 'number' ? fx(v) : v);
  const layerName = (id: string) => d.layers.find((l) => l.id === id)?.name.replace(/[^\w\- ]/g, '_') || '0';
  g(0, 'SECTION');
  g(2, 'HEADER');
  g(9, '$INSUNITS');
  g(70, '4');
  g(0, 'ENDSEC');
  g(0, 'SECTION');
  g(2, 'TABLES');
  g(0, 'TABLE');
  g(2, 'LAYER');
  for (const l of d.layers) {
    g(0, 'LAYER');
    g(2, layerName(l.id));
    g(70, '0');
    g(62, '7');
    g(6, 'CONTINUOUS');
  }
  g(0, 'ENDTAB');
  g(0, 'ENDSEC');
  g(0, 'SECTION');
  g(2, 'ENTITIES');
  const line = (a: P, b: P, layer: string) => {
    g(0, 'LINE');
    g(8, layer);
    g(10, a[0]);
    g(20, a[1]);
    g(11, b[0]);
    g(21, b[1]);
  };
  for (const e of d.ents) {
    const L = layerName(e.layer);
    if (e.type === 'line') line(e.a, e.b, L);
    else if (e.type === 'poly') {
      g(0, 'POLYLINE');
      g(8, L);
      g(66, '1');
      g(70, e.closed ? '1' : '0');
      for (const p of e.pts) {
        g(0, 'VERTEX');
        g(8, L);
        g(10, p[0]);
        g(20, p[1]);
      }
      g(0, 'SEQEND');
    } else if (e.type === 'circle') {
      g(0, 'CIRCLE');
      g(8, L);
      g(10, e.c[0]);
      g(20, e.c[1]);
      g(40, e.r);
    } else if (e.type === 'arc') {
      g(0, 'ARC');
      g(8, L);
      g(10, e.c[0]);
      g(20, e.c[1]);
      g(40, e.r);
      g(50, e.a0);
      g(51, e.a1);
    } else if (e.type === 'text') {
      g(0, 'TEXT');
      g(8, L);
      g(10, e.at[0]);
      g(20, e.at[1]);
      g(40, e.h);
      g(1, e.text);
    } else if (e.type === 'dim') {
      // dimensions export as plain geometry + text, which every DXF reader understands
      const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
      const nx = -Math.sin(ang) * e.off;
      const ny = Math.cos(ang) * e.off;
      const a2: P = [e.a[0] + nx, e.a[1] + ny];
      const b2: P = [e.b[0] + nx, e.b[1] + ny];
      line(e.a, a2, L);
      line(e.b, b2, L);
      line(a2, b2, L);
      g(0, 'TEXT');
      g(8, L);
      const m = mid(a2, b2);
      g(10, m[0]);
      g(20, m[1] + 2);
      g(40, 3.5);
      g(1, fx(Math.round(dist(e.a, e.b) * 100) / 100));
    }
  }
  g(0, 'ENDSEC');
  g(0, 'EOF');
  return out.join('\n') + '\n';
}

export function fromDxf(text: string): Drawing {
  const lines = text.split(/\r?\n/);
  const pairs: [number, string][] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([parseInt(lines[i].trim(), 10), lines[i + 1].trim()]);
  const d = newDrawing();
  const layers = new Map<string, string>(d.layers.map((l) => [l.name, l.id]));
  const layerId = (name: string) => {
    if (!layers.has(name)) {
      const id = `L${layers.size}`;
      layers.set(name, id);
      d.layers.push({ id, name, color: '#e5e7eb', visible: true, locked: false });
    }
    return layers.get(name)!;
  };
  let inEnt = false;
  let i = 0;
  const read = () => {
    const ent: Record<number, string[]> = {};
    const type = pairs[i][1];
    i++;
    while (i < pairs.length && pairs[i][0] !== 0) {
      (ent[pairs[i][0]] ??= []).push(pairs[i][1]);
      i++;
    }
    return { type, ent };
  };
  const num = (e: Record<number, string[]>, c: number, k = 0) => parseFloat(e[c]?.[k] ?? '0');
  while (i < pairs.length) {
    const [code, val] = pairs[i];
    if (code === 2 && val === 'ENTITIES') inEnt = true;
    if (code === 0 && val === 'ENDSEC') inEnt = false;
    if (!inEnt || code !== 0) {
      i++;
      continue;
    }
    const { type, ent } = read();
    const layer = layerId(ent[8]?.[0] ?? '0');
    if (type === 'LINE') d.ents.push({ id: eid(), layer, type: 'line', a: [num(ent, 10), num(ent, 20)], b: [num(ent, 11), num(ent, 21)] });
    else if (type === 'CIRCLE') d.ents.push({ id: eid(), layer, type: 'circle', c: [num(ent, 10), num(ent, 20)], r: num(ent, 40) });
    else if (type === 'ARC') d.ents.push({ id: eid(), layer, type: 'arc', c: [num(ent, 10), num(ent, 20)], r: num(ent, 40), a0: num(ent, 50), a1: num(ent, 51) });
    else if (type === 'TEXT' || type === 'MTEXT') d.ents.push({ id: eid(), layer, type: 'text', at: [num(ent, 10), num(ent, 20)], h: num(ent, 40) || 3.5, text: (ent[1]?.[0] ?? '').replace(/\\P/g, ' ') });
    else if (type === 'LWPOLYLINE') {
      const xs = ent[10] ?? [];
      const pts: P[] = xs.map((x, k) => [parseFloat(x), num(ent, 20, k)]);
      d.ents.push({ id: eid(), layer, type: 'poly', pts, closed: (parseInt(ent[70]?.[0] ?? '0', 10) & 1) === 1 });
    } else if (type === 'POLYLINE') {
      const pts: P[] = [];
      const closed = (parseInt(ent[70]?.[0] ?? '0', 10) & 1) === 1;
      while (i < pairs.length && pairs[i][1] === 'VERTEX') {
        const v = read();
        pts.push([num(v.ent, 10), num(v.ent, 20)]);
      }
      if (pairs[i]?.[1] === 'SEQEND') read();
      d.ents.push({ id: eid(), layer, type: 'poly', pts, closed });
    }
  }
  return d;
}

export function toSvg(d: Drawing, pad = 10): string {
  const vis = d.ents.filter((e) => d.layers.find((l) => l.id === e.layer)?.visible !== false);
  const b = bbox(vis) ?? [0, 0, 100, 100];
  const [x0, y0, x1, y1] = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
  const w = x1 - x0;
  const h = y1 - y0;
  const Y = (y: number) => fx(y1 - y + y0); // flip to SVG's y-down
  const col = (e: Ent) => (d.layers.find((l) => l.id === e.layer)?.color ?? '#000').replace(/^#e5e7eb$/i, '#111827');
  const body = vis
    .map((e) => {
      const s = `stroke="${col(e)}" fill="none" stroke-width="0.35"`;
      switch (e.type) {
        case 'line':
          return `<line x1="${fx(e.a[0])}" y1="${Y(e.a[1])}" x2="${fx(e.b[0])}" y2="${Y(e.b[1])}" ${s}/>`;
        case 'poly':
          return `<${e.closed ? 'polygon' : 'polyline'} points="${e.pts.map((p) => `${fx(p[0])},${Y(p[1])}`).join(' ')}" ${s}/>`;
        case 'circle':
          return `<circle cx="${fx(e.c[0])}" cy="${Y(e.c[1])}" r="${fx(e.r)}" ${s}/>`;
        case 'arc': {
          const p = (a: number): P => [e.c[0] + e.r * Math.cos((a * Math.PI) / 180), e.c[1] + e.r * Math.sin((a * Math.PI) / 180)];
          const [s0, s1] = [p(e.a0), p(e.a1)];
          const large = ((e.a1 - e.a0 + 360) % 360) > 180 ? 1 : 0;
          return `<path d="M${fx(s0[0])},${Y(s0[1])} A${fx(e.r)},${fx(e.r)} 0 ${large} 0 ${fx(s1[0])},${Y(s1[1])}" ${s}/>`;
        }
        case 'text':
          return `<text x="${fx(e.at[0])}" y="${Y(e.at[1])}" font-size="${fx(e.h)}" font-family="Arial" fill="${col(e)}">${e.text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</text>`;
        case 'dim': {
          const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
          const o: P = [-Math.sin(ang) * e.off, Math.cos(ang) * e.off];
          const a2: P = [e.a[0] + o[0], e.a[1] + o[1]];
          const b2: P = [e.b[0] + o[0], e.b[1] + o[1]];
          const m = mid(a2, b2);
          return `<g ${s}><line x1="${fx(e.a[0])}" y1="${Y(e.a[1])}" x2="${fx(a2[0])}" y2="${Y(a2[1])}"/><line x1="${fx(e.b[0])}" y1="${Y(e.b[1])}" x2="${fx(b2[0])}" y2="${Y(b2[1])}"/><line x1="${fx(a2[0])}" y1="${Y(a2[1])}" x2="${fx(b2[0])}" y2="${Y(b2[1])}"/></g><text x="${fx(m[0])}" y="${Y(m[1] + 1)}" font-size="3.5" text-anchor="middle" font-family="Arial" fill="${col(e)}">${fx(Math.round(dist(e.a, e.b) * 100) / 100)}</text>`;
        }
      }
    })
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${fx(w)}mm" height="${fx(h)}mm" viewBox="${fx(x0)} ${fx(y0)} ${fx(w)} ${fx(h)}"><rect x="${fx(x0)}" y="${fx(y0)}" width="${fx(w)}" height="${fx(h)}" fill="#fff"/>\n${body}\n</svg>`;
}
