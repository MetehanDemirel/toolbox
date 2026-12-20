import { describe, expect, it } from 'vitest';
import { fromMorse, looksLikeMorse, morseTimeline, spell, toMorse, TURKISH } from './core';

describe('morse-nato', () => {
  it('encodes and decodes', () => {
    expect(toMorse('SOS help').code).toBe('... --- ... / .... . .-.. .--.');
    expect(fromMorse('... --- ... / .... . .-.. .--.')).toBe('SOS HELP');
    expect(fromMorse('•••  −−−')).toBe('SO');
  });

  it('handles Turkish letters', () => {
    const { code, unknown } = toMorse('Çağ');
    expect(code).toBe('-.-.. .- --.-.');
    expect(unknown).toEqual([]);
    expect(fromMorse(code)).toBe('ÇAĞ');
  });

  it('detects morse', () => {
    expect(looksLikeMorse('... --- ...')).toBe(true);
    expect(looksLikeMorse('hello')).toBe(false);
  });

  it('spells with the Turkish city alphabet', () => {
    expect(spell('iş', TURKISH).map((x) => x.word)).toEqual(['İzmir', 'Şırnak']);
  });

  it('builds a timeline', () => {
    expect(morseTimeline('.- / .')).toEqual([
      [true, 1],
      [false, 1],
      [true, 3],
      [false, 7],
      [true, 1],
    ]);
  });
});
