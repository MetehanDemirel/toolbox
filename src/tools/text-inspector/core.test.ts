import { describe, expect, it } from 'vitest';
import { analyze } from './core';

describe('text-inspector', () => {
  it('counts Turkish text correctly', () => {
    const s = analyze('Işık hızı çok yüksek. Işık her yerde!\n\nYeni paragraf.');
    expect(s.words).toBe(9);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.topWords[0]).toEqual(['ışık', 2]);
    expect(s.bytes).toBeGreaterThan(s.chars); // multi-byte letters
  });

  it('handles empty input', () => {
    const s = analyze('');
    expect([s.words, s.sentences, s.paragraphs, s.lines]).toEqual([0, 0, 0, 0]);
  });
});
