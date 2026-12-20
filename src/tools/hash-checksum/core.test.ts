import { describe, expect, it } from 'vitest';
import { compare, hashBytes, hashFile, parseSumFile } from './core';

const enc = (s: string) => new TextEncoder().encode(s);

describe('hash-checksum', () => {
  it('matches known digests', async () => {
    const r = await hashBytes(enc('abc'), ['md5', 'sha1', 'sha256', 'crc32']);
    expect(r.md5).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(r.sha1).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(r.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(r.crc32).toBe('352441c2');
  });

  it('hashes files in chunks identically', async () => {
    const data = enc('ç'.repeat(50000));
    const file = new File([data], 'x.bin');
    const a = await hashFile(file, ['sha256']);
    const b = await hashBytes(data, ['sha256']);
    expect(a.sha256).toBe(b.sha256);
  });

  it('compares pasted digests', () => {
    expect(compare('SHA256:BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD  file.iso', { sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' })).toBe('sha256');
    expect(compare('deadbeef', { sha256: 'x' })).toBeNull();
  });

  it('parses sha256sum files', () => {
    expect(parseSumFile('abcd1234abcd1234  ubuntu.iso\n# yorum')).toEqual([{ hash: 'abcd1234abcd1234', name: 'ubuntu.iso' }]);
  });
});
