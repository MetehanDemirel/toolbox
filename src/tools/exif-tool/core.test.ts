import { expect, it } from 'vitest';
import { stripJpeg, stripPng } from './core';

const seg = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 255, ...payload];

it('drops EXIF/COM from JPEG but keeps JFIF, ICC and scan data', () => {
  const jpg = new Uint8Array([
    0xff, 0xd8,
    ...seg(0xe0, [74, 70, 73, 70, 0]),
    ...seg(0xe1, [69, 120, 105, 102, 0, 0, 1, 2, 3]),
    ...seg(0xe2, [73, 67, 67]),
    ...seg(0xfe, [104, 105]),
    ...seg(0xdb, [0, 1]),
    0xff, 0xda, 0, 2, 9, 9, 9, 0xff, 0xd9,
  ]);
  const out = [...stripJpeg(jpg)];
  expect(out).not.toContain(0xe1);
  expect(out).not.toContain(0xfe);
  expect(out.slice(-9)).toEqual([0xff, 0xda, 0, 2, 9, 9, 9, 0xff, 0xd9]);
  expect(out.length).toBe(jpg.length - 13 - 6);
});

it('drops tEXt from PNG', () => {
  const chunk = (type: string, data: number[]) => [0, 0, 0, data.length, ...[...type].map((c) => c.charCodeAt(0)), ...data, 1, 2, 3, 4];
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [1, 2]), ...chunk('tEXt', [65, 0, 66]), ...chunk('IDAT', [7]), ...chunk('IEND', [])]);
  const out = stripPng(png);
  expect(out.length).toBe(png.length - 15);
  expect(String.fromCharCode(...out)).not.toContain('tEXt');
});
