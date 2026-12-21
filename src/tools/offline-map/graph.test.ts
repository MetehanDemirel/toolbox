import { expect, test } from 'vitest';
import { Graph, pickZoom, tilesFor } from './graph';

test('routes across two roads joined at a shared vertex and respects one-way', () => {
  const g = new Graph(1e-5);
  g.add({ cls: 'primary', oneway: 0, coords: [[0, 0], [0.01, 0]] }, 'car');
  g.add({ cls: 'primary', oneway: 1, coords: [[0.01, 0], [0.01, 0.01]] }, 'car');
  const a = g.nearest({ lon: 0, lat: 0 });
  const b = g.nearest({ lon: 0.01, lat: 0.01 }, 'end');
  const r = g.route(a, b, 110 / 3.6)!;
  expect(r.path.length).toBe(3);
  expect(r.meters).toBeGreaterThan(2000);
  expect(g.route(b, a, 110 / 3.6)).toBeNull();
});

test('footpaths are ignored for cars but used on foot', () => {
  const car = new Graph(1e-5);
  car.add({ cls: 'path', oneway: 0, coords: [[0, 0], [0.01, 0]] }, 'car');
  expect(car.nearest({ lon: 0, lat: 0 })).toBe(-1);
  const foot = new Graph(1e-5);
  foot.add({ cls: 'path', oneway: 0, coords: [[0, 0], [0.01, 0]] }, 'foot');
  expect(foot.nearest({ lon: 0, lat: 0 })).toBe(0);
});

test('zoom drops for long trips so the tile box stays loadable', () => {
  const ist = { lon: 28.97, lat: 41.01 };
  const ank = { lon: 32.85, lat: 39.93 };
  const z = pickZoom([ist, ank], 'car');
  expect(z).toBeLessThan(13);
  expect(tilesFor([ist, ank], z, 50).length).toBeLessThanOrEqual(700);
  expect(pickZoom([ist, { lon: 29.0, lat: 41.03 }], 'foot')).toBe(14);
});
