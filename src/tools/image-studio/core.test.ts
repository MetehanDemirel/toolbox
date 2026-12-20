import { expect, it } from 'vitest';
import { centeredCrop, clampRect, rotatedSize } from './core';

it('crops, clamps and rotates sizes', () => {
  expect(centeredCrop(400, 200, 1)).toEqual({ x: 100, y: 0, w: 200, h: 200 });
  expect(centeredCrop(200, 400, 16 / 9).h).toBeCloseTo(112.5);
  expect(clampRect({ x: -5, y: 390, w: 50, h: 50 }, 100, 400)).toEqual({ x: 0, y: 350, w: 50, h: 50 });
  expect(rotatedSize(100, 50, 90)).toEqual({ w: 50, h: 100 });
});
