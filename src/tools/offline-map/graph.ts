/**
 * Offline routing on the map's own vector tiles (OpenMapTiles "transportation" layer).
 * Roads from neighbouring tiles share exact vertices in the tile buffer, so snapping vertices to a
 * fine grid stitches tiles and junctions into one graph; A* then finds the fastest path.
 * It is an approximation (no turn restrictions), used only when the online router is unreachable.
 */
export type Profile = 'car' | 'bike' | 'foot';
export interface LngLat {
  lon: number;
  lat: number;
}
/** One road polyline already converted to lon/lat. */
export interface Road {
  cls: string;
  oneway: number;
  coords: [number, number][];
}

const CAR: Record<string, number> = { motorway: 110, trunk: 90, primary: 70, secondary: 60, tertiary: 50, minor: 35, service: 15, track: 10 };
const BIKE = new Set(['primary', 'secondary', 'tertiary', 'minor', 'service', 'track', 'path', 'trunk']);
const FOOT = new Set(['primary', 'secondary', 'tertiary', 'minor', 'service', 'track', 'path', 'trunk']);

export function speedKmh(cls: string, p: Profile): number {
  if (p === 'car') return CAR[cls] ?? 0;
  if (p === 'bike') return BIKE.has(cls) ? 16 : 0;
  return FOOT.has(cls) ? 5 : 0;
}

export function haversineM(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export class Graph {
  ids = new Map<string, number>();
  pos: [number, number][] = [];
  adj: { to: number; s: number; m: number }[][] = [];
  /** nodes that can be arrived at (one-way streets have ends with no outgoing edge) */
  enterable: boolean[] = [];
  /** first/last vertex of every road piece: where tiles were clipped or lines generalised apart */
  ends = new Set<number>();
  constructor(private snap: number) {}

  node(c: [number, number]) {
    const k = `${Math.round(c[0] / this.snap)}:${Math.round(c[1] / this.snap)}`;
    let id = this.ids.get(k);
    if (id === undefined) {
      id = this.pos.length;
      this.ids.set(k, id);
      this.pos.push(c);
      this.adj.push([]);
      this.enterable.push(false);
    }
    return id;
  }

  add(road: Road, p: Profile) {
    const v = speedKmh(road.cls, p);
    if (!v) return;
    const mps = v / 3.6;
    const oneway = p === 'car' ? road.oneway : 0;
    let prev = this.node(road.coords[0]);
    this.ends.add(prev);
    for (let i = 1; i < road.coords.length; i++) {
      const cur = this.node(road.coords[i]);
      if (cur === prev) continue;
      const m = haversineM(this.pos[prev], this.pos[cur]);
      if (oneway !== -1) {
        this.adj[prev].push({ to: cur, s: m / mps, m });
        this.enterable[cur] = true;
      }
      if (oneway !== 1) {
        this.adj[cur].push({ to: prev, s: m / mps, m });
        this.enterable[prev] = true;
      }
      prev = cur;
    }
    this.ends.add(prev);
  }

  /**
   * Join each loose road end to the closest other road vertex within `radiusM` (both ways).
   * Repairs tile seams and junctions lost to generalisation on lower zooms.
   */
  stitch(radiusM: number, mps = 30 / 3.6) {
    const cell = radiusM / 111_000;
    const grid = new Map<string, number[]>();
    const key = (x: number, y: number) => `${x}:${y}`;
    this.pos.forEach((p, i) => {
      if (!this.adj[i].length && !this.enterable[i]) return;
      const k = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell));
      const b = grid.get(k);
      if (b) b.push(i);
      else grid.set(k, [i]);
    });
    for (const i of this.ends) {
      const p = this.pos[i];
      const cx = Math.floor(p[0] / cell);
      const cy = Math.floor(p[1] / cell);
      const near = new Set(this.adj[i].map((e) => e.to));
      let best = -1;
      let bd = radiusM;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const j of grid.get(key(cx + dx, cy + dy)) ?? []) {
            if (j === i || near.has(j)) continue;
            const d = haversineM(p, this.pos[j]);
            if (d < bd) {
              bd = d;
              best = j;
            }
          }
      if (best >= 0) {
        this.adj[i].push({ to: best, s: bd / mps, m: bd });
        this.adj[best].push({ to: i, s: bd / mps, m: bd });
        this.enterable[i] = this.enterable[best] = true;
      }
    }
  }

  /** Nearest node you can leave from (start) or arrive at (destination). */
  nearest(c: LngLat, as: 'start' | 'end' = 'start'): number {
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < this.pos.length; i++) {
      if (as === 'start' ? !this.adj[i].length : !this.enterable[i]) continue;
      const d = (this.pos[i][0] - c.lon) ** 2 + (this.pos[i][1] - c.lat) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  /** The k nearest usable nodes; small road fragments near a stop can be dead ends, so callers try several. */
  candidates(c: LngLat, as: 'start' | 'end', k = 6): number[] {
    const best: [number, number][] = [];
    for (let i = 0; i < this.pos.length; i++) {
      if (as === 'start' ? !this.adj[i].length : !this.enterable[i]) continue;
      const d = (this.pos[i][0] - c.lon) ** 2 + (this.pos[i][1] - c.lat) ** 2;
      if (best.length < k || d < best[best.length - 1][1]) {
        best.push([i, d]);
        best.sort((x, y) => x[1] - y[1]);
        if (best.length > k) best.pop();
      }
    }
    return best.map((b) => b[0]);
  }

  /** Route between two places, trying nearby nodes until one pair connects. */
  routeBetween(a: LngLat, b: LngLat, maxMps: number) {
    const starts = this.candidates(a, 'start');
    const ends = this.candidates(b, 'end');
    for (const s of starts.slice(0, 3)) for (const e of ends.slice(0, 3)) {
      const r = this.route(s, e, maxMps);
      if (r) return r;
    }
    for (const s of starts) for (const e of ends) {
      const r = this.route(s, e, maxMps);
      if (r) return r;
    }
    return null;
  }

  /** A* by travel time; the heuristic assumes the fastest road speed. */
  route(from: number, to: number, maxMps: number): { path: number[]; seconds: number; meters: number } | null {
    const n = this.pos.length;
    const g = new Float64Array(n).fill(Infinity);
    const dist = new Float64Array(n);
    const prev = new Int32Array(n).fill(-1);
    const h = (i: number) => haversineM(this.pos[i], this.pos[to]) / maxMps;
    const heap = new MinHeap();
    g[from] = 0;
    heap.push(from, h(from));
    while (heap.size) {
      const u = heap.pop();
      if (u === to) break;
      for (const e of this.adj[u]) {
        const ng = g[u] + e.s;
        if (ng < g[e.to]) {
          g[e.to] = ng;
          dist[e.to] = dist[u] + e.m;
          prev[e.to] = u;
          heap.push(e.to, ng + h(e.to));
        }
      }
    }
    if (g[to] === Infinity) return null;
    const path: number[] = [];
    for (let v = to; v !== -1; v = prev[v]) path.push(v);
    return { path: path.reverse(), seconds: g[to], meters: dist[to] };
  }
}

class MinHeap {
  private k: number[] = [];
  private p: number[] = [];
  get size() {
    return this.k.length;
  }
  push(key: number, pri: number) {
    const { k, p } = this;
    k.push(key);
    p.push(pri);
    let i = k.length - 1;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (p[j] <= p[i]) break;
      [k[i], k[j]] = [k[j], k[i]];
      [p[i], p[j]] = [p[j], p[i]];
      i = j;
    }
  }
  pop(): number {
    const { k, p } = this;
    const top = k[0];
    const lk = k.pop()!;
    const lp = p.pop()!;
    if (k.length) {
      k[0] = lk;
      p[0] = lp;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < k.length && p[l] < p[m]) m = l;
        if (r < k.length && p[r] < p[m]) m = r;
        if (m === i) break;
        [k[i], k[m]] = [k[m], k[i]];
        [p[i], p[m]] = [p[m], p[i]];
        i = m;
      }
    }
    return top;
  }
}

/** Tiles (at zoom z) covering a box around the stops, with a margin for detours. */
export function tilesFor(stops: LngLat[], z: number, marginKm: number) {
  const lat = stops.map((s) => s.lat);
  const lon = stops.map((s) => s.lon);
  const dLat = marginKm / 111;
  const dLon = marginKm / (111 * Math.cos((((Math.min(...lat) + Math.max(...lat)) / 2) * Math.PI) / 180));
  const n = 2 ** z;
  const tx = (x: number) => Math.max(0, Math.min(n - 1, Math.floor(((x + 180) / 360) * n)));
  const ty = (y: number) => {
    const r = (Math.max(-85, Math.min(85, y)) * Math.PI) / 180;
    return Math.max(0, Math.min(n - 1, Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)));
  };
  const x0 = tx(Math.min(...lon) - dLon);
  const x1 = tx(Math.max(...lon) + dLon);
  const y0 = ty(Math.max(...lat) + dLat);
  const y1 = ty(Math.min(...lat) - dLat);
  const out: [number, number, number][] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([z, x, y]);
  return out;
}

/** Pick the most detailed zoom whose tile box stays small enough to load. */
export function pickZoom(stops: LngLat[], profile: Profile, maxZoom = 14, maxTiles = 700) {
  // car trips are long, so start a step coarser; walking and cycling want every path
  const top = Math.min(maxZoom, profile === 'car' ? 13 : 14);
  for (let z = top; z >= 6; z--) {
    const km = Math.max(5, spanKm(stops) * 0.15);
    if (tilesFor(stops, z, km).length <= maxTiles) return z;
  }
  return 6;
}

export function spanKm(stops: LngLat[]) {
  let m = 0;
  for (let i = 1; i < stops.length; i++) m += haversineM([stops[i - 1].lon, stops[i - 1].lat], [stops[i].lon, stops[i].lat]);
  return m / 1000;
}
