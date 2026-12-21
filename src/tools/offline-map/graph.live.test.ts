import { expect, test } from 'vitest';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { Graph, pickZoom, spanKm, tilesFor, type Road } from './graph';

// Needs the app running (cargo run): LIVE=1 [LONG=1] npx vitest run graph.live
test.skipIf(!process.env.LIVE)('offline route from live tiles', async () => {
  const stops = process.env.LONG
    ? [{ lon: 28.97, lat: 41.01 }, { lon: 32.85, lat: 39.93 }]
    : [{ lon: 29.0275, lat: 40.9903 }, { lon: 29.0156, lat: 41.0226 }];
  const z = pickZoom(stops, 'car');
  const tiles = tilesFor(stops, z, Math.max(5, spanKm(stops) * 0.15));
  const g = new Graph(z >= 13 ? 1e-5 : z >= 11 ? 4e-5 : 1.5e-4);
  for (const [tz, x, y] of tiles) {
    const r = await fetch(`http://127.0.0.1:47800/api/geo/tiles/${tz}/${x}/${y}`);
    if (r.status !== 200) continue;
    const l = new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer()))).layers.transportation;
    for (let i = 0; l && i < l.length; i++) {
      const f = l.feature(i);
      if (f.type !== 2) continue;
      const gj = f.toGeoJSON(x, y, tz).geometry;
      const lines = gj.type === 'LineString' ? [gj.coordinates] : gj.type === 'MultiLineString' ? gj.coordinates : [];
      for (const c of lines) g.add({ cls: String(f.properties.class), oneway: Number(f.properties.oneway ?? 0), coords: c as Road['coords'] }, 'car');
    }
  }
  g.stitch(z >= 13 ? 15 : z >= 11 ? 60 : 200);
  const r = g.routeBetween(stops[0], stops[1], 110 / 3.6);
  console.log('zoom', z, 'tiles', tiles.length, 'km', r && (r.meters / 1000).toFixed(1));
  expect(r).not.toBeNull();
}, 300_000);
