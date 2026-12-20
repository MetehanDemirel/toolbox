import { expect, it } from 'vitest';
import { bitrateFor, hms, parseTime } from './ffmpeg';

it('formats and parses times', () => {
  expect(hms(62.5)).toBe('01:02.500');
  expect(hms(3725, false)).toBe('01:02:05');
  expect(parseTime('1:02.5')).toBe(62.5);
  expect(parseTime('00:01:02,500')).toBe(62.5);
  expect(parseTime('x')).toBeNull();
});

it('budgets bitrate for a target size', () => {
  // 25 MB over 60 s with 128 kbps audio
  expect(bitrateFor(25, 60, 128)).toBe(3148);
  expect(bitrateFor(1, 3600, 128)).toBe(50);
});
