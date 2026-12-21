/// <reference lib="webworker" />
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { Graph, pickZoom, spanKm, tilesFor, type LngLat, type Profile, type Road } from './graph';

export interface RouteRequest {
  stops: LngLat[];
  profile: Profile;
  /** highest zoom available offline (the downloaded region's detail level) */
  maxZoom?: number;
}
export type RouteMessage =
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; coords: [number, number][]; meters: number; seconds: number; zoom: number; tiles: number; missing: number }
  | { type: 'error'; message: string };

const post = (m: RouteMessage) => (self as unknown as Worker).postMessage(m);

async function loadTile(z: number, x: number, y: number): Promise<Road[] | null> {
  const r = await fetch(`/api/geo/tiles/${z}/${x}/${y}`);
  if (r.status !== 200) return null;
  const vt = new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer())));
  const layer = vt.layers.transportation;
  if (!layer) return [];
  const roads: Road[] = [];
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i);
    if (f.type !== 2) continue;
    const cls = String(f.properties.class ?? '');
    if (f.properties.brunnel === 'ferry' || cls === 'ferry' || cls === 'rail' || cls === 'transit') continue;
    const gj = f.toGeoJSON(x, y, z).geometry;
    const lines = gj.type === 'LineString' ? [gj.coordinates] : gj.type === 'MultiLineString' ? gj.coordinates : [];
    for (const l of lines) if (l.length > 1) roads.push({ cls, oneway: Number(f.properties.oneway ?? 0), coords: l as [number, number][] });
  }
  return roads;
}

self.onmessage = async (e: MessageEvent<RouteRequest>) => {
  try {
    const { stops, profile, maxZoom } = e.data;
    const z = pickZoom(stops, profile, maxZoom);
    const tiles = tilesFor(stops, z, Math.max(5, spanKm(stops) * 0.15));
    // snap a little coarser on low zooms, where generalised roads can miss shared junction vertices
    const g = new Graph(z >= 13 ? 1e-5 : z >= 11 ? 4e-5 : 1.5e-4);
    let done = 0;
    let missing = 0;
    const queue = [...tiles];
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        for (let t = queue.shift(); t; t = queue.shift()) {
          const roads = await loadTile(...t).catch(() => null);
          if (!roads) missing++;
          else for (const r of roads) g.add(r, profile);
          post({ type: 'progress', done: ++done, total: tiles.length });
        }
      }),
    );
    if (missing === tiles.length) throw new Error('no-tiles');
    g.stitch(z >= 13 ? 15 : z >= 11 ? 60 : 200);
    const maxMps = (profile === 'car' ? 110 : profile === 'bike' ? 16 : 5) / 3.6;
    const coords: [number, number][] = [];
    let meters = 0;
    let seconds = 0;
    for (let i = 1; i < stops.length; i++) {
      const r = g.routeBetween(stops[i - 1], stops[i], maxMps);
      if (!r) throw new Error('no-path');
      coords.push(...r.path.map((n) => g.pos[n]));
      meters += r.meters;
      seconds += r.seconds;
    }
    post({ type: 'done', coords, meters, seconds, zoom: z, tiles: tiles.length, missing });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
