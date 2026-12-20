import { expect, it } from 'vitest';
import { inpaint } from './inpaint';

it('fills a hole with the surrounding colour', () => {
  const w = 20;
  const h = 20;
  const px = new Uint8ClampedArray(w * h * 4);
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) px.set([40, 120, 200, 255], i * 4);
  // Paint a red "object" and mask it.
  for (let y = 8; y < 12; y++)
    for (let x = 8; x < 12; x++) {
      px.set([255, 0, 0, 255], (y * w + x) * 4);
      mask[y * w + x] = 1;
    }
  const out = inpaint(px, w, h, mask);
  const c = (10 * w + 10) * 4;
  expect(Math.abs(out[c] - 40)).toBeLessThan(3);
  expect(Math.abs(out[c + 2] - 200)).toBeLessThan(3);
  expect(out[0]).toBe(40);
});
