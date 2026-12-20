import { expect, it } from 'vitest';
import { decode, fixOverlaps, parse, scale, shift, sync, toSrt, toVtt } from './core';

const SRT = `1
00:00:01,000 --> 00:00:02,500
Merhaba

2
00:00:03,000 --> 00:00:04,000
İkinci satır
devam`;

it('parses and writes SRT/VTT', () => {
  const c = parse(SRT);
  expect(c).toEqual([{ start: 1000, end: 2500, text: 'Merhaba' }, { start: 3000, end: 4000, text: 'İkinci satır\ndevam' }]);
  expect(toSrt(c)).toBe(SRT + '\n');
  expect(toVtt(c)).toContain('00:00:01.000 --> 00:00:02.500');
  expect(parse('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nHi')).toEqual([{ start: 1000, end: 2000, text: 'Hi' }]);
});

it('shifts, scales, syncs and fixes', () => {
  const c = parse(SRT);
  expect(shift(c, -1500)[0]).toMatchObject({ start: 0, end: 1000 });
  expect(scale(c, 2)[1].start).toBe(6000);
  expect(sync(c, 0, 2000, 1, 5000).map((x) => x.start)).toEqual([2000, 5000]);
  expect(fixOverlaps([{ start: 0, end: 5000, text: 'a' }, { start: 1000, end: 1100, text: 'b' }])).toEqual([{ start: 0, end: 999, text: 'a' }, { start: 1000, end: 1300, text: 'b' }]);
});

it('falls back to Windows-1254 for Turkish files', () => {
  // "ğış" in cp1254
  expect(decode(new Uint8Array([0xf0, 0xfd, 0xfe]))).toEqual({ text: 'ğış', encoding: 'Windows-1254' });
  expect(decode(new TextEncoder().encode('ğış')).encoding).toBe('UTF-8');
});
