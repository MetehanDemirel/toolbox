import { describe, expect, it } from 'vitest';
import { inspect, sanitize } from './core';

const all = { invisible: true, bidi: true, spaces: true, homoglyphs: true };

describe('unicode-inspector', () => {
  it('flags invisible, bidi and odd spaces', () => {
    const r = inspect('a​b‮c d');
    expect(r.map((c) => c.flags[0] ?? null)).toEqual([null, 'invisible', null, 'bidi', null, 'space', null]);
    expect(r[1].name).toBe('ZERO WIDTH SPACE');
    expect(r[1].utf8).toBe('E2 80 8B');
  });

  it('flags Cyrillic look-alikes only inside Latin words', () => {
    // "pаypal" with Cyrillic а
    expect(inspect('pаypal').filter((c) => c.flags.includes('homoglyph'))).toHaveLength(1);
    // a genuinely Russian word is not suspicious
    expect(inspect('привет').some((c) => c.flags.includes('homoglyph'))).toBe(false);
  });

  it('handles astral characters', () => {
    const r = inspect('😀x');
    expect(r).toHaveLength(2);
    expect(r[0].hex).toBe('U+1F600');
  });

  it('sanitizes', () => {
    expect(sanitize('pаy​pal ok', all)).toBe('paypal ok');
    expect(sanitize('Türkçe ı İ', all)).toBe('Türkçe ı İ');
  });
});
