import { expect, it } from 'vitest';
import { atempo, audioArgs } from './core';

const base = { input: 'in.wav', output: 'out.mp3', fmt: 'mp3' as const, duration: 60, start: 10, end: 20, fadeIn: 0, fadeOut: 0, normalize: false, gainDb: 0, speed: 1, bitrate: 192, mono: false };

it('chains atempo outside 0.5–2', () => {
  expect(atempo(1)).toEqual([]);
  expect(atempo(3)).toEqual(['atempo=2', 'atempo=1.5']);
  expect(atempo(0.25)).toEqual(['atempo=0.5', 'atempo=0.5']);
});

it('builds keep / cut graphs with fades', () => {
  const keep = audioArgs({ ...base, mode: 'keep', fadeOut: 2 });
  expect(keep[keep.indexOf('-filter_complex') + 1]).toBe('[0:a]atrim=start=10:end=20,asetpts=PTS-STARTPTS,afade=t=out:st=8:d=2[out]');
  const cut = audioArgs({ ...base, mode: 'cut', fadeIn: 1, fmt: 'm4r', output: 'r.m4r' });
  expect(cut[cut.indexOf('-filter_complex') + 1]).toContain('concat=n=2:v=0:a=1,afade=t=in:st=0:d=1[out]');
  expect(cut).toContain('ipod');
});
