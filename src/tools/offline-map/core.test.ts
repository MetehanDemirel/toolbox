import { expect, it } from 'vitest';
import { haversine, parseLatLon, pathKm, toGpx, tripCost } from './core';

const ist = { lat: 41.0082, lon: 28.9784 };
const ank = { lat: 39.9334, lon: 32.8597 };

it('measures distances and costs', () => {
  expect(haversine(ist, ank)).toBeCloseTo(349.4, 0);
  expect(pathKm([ist, ank, ist])).toBeCloseTo(698.7, 0);
  const c = tripCost(450, 6, 50, 3);
  expect([c.litres, c.cost, c.perPerson]).toEqual([27, 1350, 450]);
});

it('parses coordinates and writes GPX', () => {
  expect(parseLatLon('41,0082 28,9784')).toEqual(ist);
  expect(parseLatLon('hello')).toBeNull();
  expect(parseLatLon('41.0082, 28.9784')).toEqual(ist);
  const d = parseLatLon(`41°00'29.5"N 28°58'42.2"E`)!;
  expect(d.lat).toBeCloseTo(41.0082, 3);
  expect(toGpx([ist], 'a&b')).toContain('<name>a&#38;b</name>');
});
