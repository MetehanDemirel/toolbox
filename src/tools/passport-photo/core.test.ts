import { expect, it } from 'vitest';
import { layout, mmToPx } from './core';

it('lays out copies on a sheet', () => {
  expect(mmToPx(50)).toBe(591);
  const l = layout(152, 102, 50, 60, 2);
  expect([l.cols, l.rows, l.count]).toEqual([2, 1, 2]);
  expect(layout(152, 102, 35, 45, 2).count).toBe(8);
});
