import { describe, expect, it } from 'vitest';
import { draw, eligible, parseEntries } from './core';

const raw = `@ayse_k: harika! @mehmet @zeynep
mehmet.y katıldım @ali
@ayse_k: tekrar @x @y
@marka_resmi: kazananı açıklayacağız
Selin`;

describe('giveaway', () => {
  it('parses handles and counts mentions', () => {
    const e = parseEntries(raw);
    expect(e.map((x) => x.user)).toEqual(['ayse_k', 'mehmet.y', 'ayse_k', 'marka_resmi', 'selin']);
    expect(e[0].mentions).toBe(2);
  });

  it('applies rules', () => {
    const e = parseEntries(raw);
    expect(eligible(e, { unique: true, minMentions: 1, mustContain: '', exclude: ['@marka_resmi'] })).toEqual(['ayse_k', 'mehmet.y']);
    expect(eligible(e, { unique: false, minMentions: 0, mustContain: '', exclude: [] })).toHaveLength(5);
  });

  it('draws distinct winners', () => {
    const w = draw(['a', 'b', 'c', 'd'], 3);
    expect(new Set(w).size).toBe(3);
    expect(draw(['a'], 5)).toEqual(['a']);
  });
});
