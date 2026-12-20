import { expect, it } from 'vitest';
import { cellRect, coverSrc, LAYOUTS } from './core';

it('places cells with even gaps', () => {
  const [l, r] = LAYOUTS['2h'].map((c) => cellRect(c, 210, 110, 10));
  expect(l).toEqual({ x: 10, y: 10, w: 90, h: 90 });
  expect(r.x + r.w).toBe(200);
  expect(coverSrc(400, 200, 100, 100)).toEqual({ x: 100, y: 0, w: 200, h: 200 });
});
