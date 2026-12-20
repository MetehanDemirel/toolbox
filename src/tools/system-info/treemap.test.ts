import { expect, it } from 'vitest';
import { squarify } from './treemap';

it('fills the box with areas proportional to size', () => {
  const items = [6, 6, 4, 3, 2, 2, 1];
  const rects = squarify(items, (n) => n, 0, 0, 6, 4);
  expect(rects).toHaveLength(7);
  const area = rects.reduce((a, r) => a + r.w * r.h, 0);
  expect(area).toBeCloseTo(24);
  rects.forEach((r) => expect(r.w * r.h).toBeCloseTo(r.item));
  rects.forEach((r) => {
    expect(r.x + r.w).toBeLessThanOrEqual(6 + 1e-9);
    expect(r.y + r.h).toBeLessThanOrEqual(4 + 1e-9);
  });
});
