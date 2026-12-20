import { describe, expect, it } from 'vitest';
import { contrast, dominant, formats, parseColor, scale, simulate, toHex } from './core';

describe('color core', () => {
  it('parses common syntaxes to the same colour', () => {
    for (const s of ['#ff8000', 'ff8000', 'rgb(255, 128, 0)', 'rgb(255 128 0)', 'hsl(30.1 100% 50%)']) {
      expect(toHex(parseColor(s)!)).toBe('#ff8000');
    }
    expect(toHex(parseColor('#f80')!)).toBe('#ff8800');
    expect(parseColor('rgb(0 0 0 / 50%)')!.a).toBe(0.5);
    expect(parseColor('nope')).toBeNull();
  });

  it('round-trips through OKLCH', () => {
    const c = parseColor('#3b82f6')!;
    expect(toHex(parseColor(formats(c).oklch)!)).toBe('#3b82f6');
  });

  it('computes WCAG contrast', () => {
    expect(contrast(parseColor('#000')!, parseColor('#fff')!)).toBeCloseTo(21, 5);
    expect(contrast(parseColor('#777')!, parseColor('#fff')!)).toBeCloseTo(4.48, 2);
  });

  it('builds a monotonic lightness scale', () => {
    const s = scale(parseColor('#3b82f6')!).map((x) => formats(x.color).oklch);
    expect(s).toHaveLength(11);
    const ls = s.map((x) => parseFloat(x.slice(6)));
    expect(ls.every((l, i) => i === 0 || l < ls[i - 1])).toBe(true);
  });

  it('greys stay grey under CVD simulation', () => {
    expect(toHex(simulate(parseColor('#808080')!, 'deuteranopia'))).toBe('#808080');
  });
});

it('finds dominant colours', () => {
  const px = new Uint8ClampedArray(400 * 4);
  for (let i = 0; i < 400; i++) px.set(i < 300 ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4);
  const d = dominant(px, 2);
  expect(d[0].hex).toBe('#ff0000');
  expect(d[0].share).toBeCloseTo(0.75);
  expect(d[1].hex).toBe('#0000ff');
});
