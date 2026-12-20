import { describe, expect, it } from 'vitest';
import { detectPitch, noteFromFreq } from './core';

describe('metronome-tuner', () => {
  it('names notes', () => {
    expect(noteFromFreq(440)).toMatchObject({ name: 'A', octave: 4, cents: 0 });
    expect(noteFromFreq(329.63)).toMatchObject({ name: 'E', octave: 4 });
    expect(noteFromFreq(445).cents).toBe(20);
  });

  it('detects a sine pitch', () => {
    const sr = 44100;
    const buf = Float32Array.from({ length: 2048 }, (_, i) => Math.sin((2 * Math.PI * 196 * i) / sr) * 0.5);
    expect(detectPitch(buf, sr)!).toBeCloseTo(196, 0);
    expect(detectPitch(new Float32Array(2048), sr)).toBeNull();
  });
});
