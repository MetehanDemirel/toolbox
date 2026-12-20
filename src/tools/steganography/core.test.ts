import { expect, it } from 'vitest';
import { capacity, embed, extract } from './core';

it('round-trips a payload and leaves alpha alone', () => {
  const px = new Uint8ClampedArray(64 * 64 * 4).map((_, i) => (i * 37) & 255);
  const msg = new TextEncoder().encode('Gizli mesaj: şğü');
  const out = embed(px, msg);
  expect(new TextDecoder().decode(extract(out)!)).toBe('Gizli mesaj: şğü');
  for (let i = 3; i < px.length; i += 4) expect(out[i]).toBe(px[i]);
  expect(extract(px)).toBeNull();
  expect(() => embed(new Uint8ClampedArray(16), msg)).toThrow();
  expect(capacity(64 * 64)).toBe(1528);
});
