import { expect, it } from 'vitest';
import { buildIco } from './core';

it('writes a valid ICO directory', () => {
  const ico = buildIco([{ size: 16, png: new Uint8Array([1, 2, 3]) }, { size: 256, png: new Uint8Array([4, 5]) }]);
  const dv = new DataView(ico.buffer);
  expect([dv.getUint16(0, true), dv.getUint16(2, true), dv.getUint16(4, true)]).toEqual([0, 1, 2]);
  expect([ico[6], ico[22]]).toEqual([16, 0]);
  expect(dv.getUint32(6 + 12, true)).toBe(38);
  expect([...ico.slice(38)]).toEqual([1, 2, 3, 4, 5]);
});
