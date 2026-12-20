import { expect, it } from 'vitest';
import { compressArgs, gifArgs, mergeArgs, speedArgs, trimArgs } from './video-args';

it('builds trim, gif and compress commands', () => {
  expect(trimArgs('a.mp4', 'b.mp4', 1.5, 4, false)).toEqual(['-hide_banner', '-y', '-ss', '1.5', '-i', 'a.mp4', '-t', '2.5', '-c', 'copy', '-avoid_negative_ts', 'make_zero', 'b.mp4']);
  expect(gifArgs('a.mp4', 'o.gif', { start: 0, end: 3, fps: 12, width: 480, webp: false, loop: true }).join(' ')).toContain('palettegen');
  const c = compressArgs({ input: 'a', output: 'b.mp4', targetMB: 25, crf: 23, duration: 60, maxHeight: 720, audioKbps: 96, preset: 'veryfast' }, 3000);
  expect(c).toContain('3000k');
  expect(c).toContain("scale=-2:'min(720,ih)'");
});

it('builds speed and merge graphs', () => {
  const s = speedArgs('a', 'b', { speed: 4, mute: false, rotate: 90, reverse: false, hasAudio: true });
  expect(s[s.indexOf('-vf') + 1]).toBe('setpts=0.25*PTS,transpose=1');
  expect(s[s.indexOf('-af') + 1]).toBe('atempo=2,atempo=2');
  const m = mergeArgs(['0.mp4', '1.mp4'], 'o.mp4', 1279, 720, true);
  expect(m[m.indexOf('-filter_complex') + 1]).toContain('[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]');
  expect(m.join(' ')).toContain('scale=1280:720');
});
