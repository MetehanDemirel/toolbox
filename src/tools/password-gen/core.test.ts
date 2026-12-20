import { describe, expect, it } from 'vitest';
import { crackSeconds, entropyBits, estimateBits, generatePassphrase, generatePassword, humanTime, randInt } from './core';

describe('password-gen', () => {
  it('covers every chosen set and length', () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePassword({ length: 8, sets: ['lower', 'upper', 'digits', 'symbols'], excludeAmbiguous: false });
      expect(p).toHaveLength(8);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/\d/);
      expect(p).toMatch(/[^A-Za-z0-9]/);
    }
  });

  it('excludes ambiguous characters', () => {
    const p = generatePassword({ length: 200, sets: ['lower', 'upper', 'digits'], excludeAmbiguous: true });
    expect(p).not.toMatch(/[Il1O0o]/);
  });

  it('randInt stays in range and is roughly uniform', () => {
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[randInt(3)]++;
    for (const c of counts) expect(c).toBeGreaterThan(850);
  });

  it('computes entropy', () => {
    expect(entropyBits(26, 10)).toBeCloseTo(47.0, 0);
    const pp = generatePassphrase(['a', 'b', 'c', 'd'], { words: 4, separator: '-', capitalize: false, addNumber: false });
    expect(pp.bits).toBe(8);
    expect(pp.text.split('-')).toHaveLength(4);
  });

  it('penalises weak patterns', () => {
    expect(estimateBits('galatasaray1905')).toBeLessThan(estimateBits('Kx9#mQ2vLp8@'));
    expect(estimateBits('123456')).toBeLessThan(15);
  });

  it('formats crack times', () => {
    expect(humanTime(crackSeconds(20, 1e10), 'en')).toBe('instantly');
    expect(humanTime(90, 'tr')).toBe('2 dakika');
  });
});
