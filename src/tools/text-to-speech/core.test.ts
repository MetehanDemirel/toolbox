import { describe, expect, it } from 'vitest';
import { chunkText } from './core';

describe('text-to-speech', () => {
  it('splits into sentences with offsets', () => {
    const t = 'Merhaba dünya. Nasılsın? İyiyim!';
    const c = chunkText(t);
    expect(c.map((x) => x.text.trim())).toEqual(['Merhaba dünya.', 'Nasılsın?', 'İyiyim!']);
    for (const x of c) expect(t.slice(x.start, x.start + x.text.length)).toBe(x.text);
  });

  it('breaks long sentences near the limit', () => {
    const long = Array.from({ length: 60 }, (_, i) => `kelime${i}`).join(' ');
    const c = chunkText(long, 100);
    expect(c.every((x) => x.text.length <= 100)).toBe(true);
    expect(c.map((x) => x.text).join('')).toBe(long);
  });
});
