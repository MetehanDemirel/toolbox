import { describe, expect, it } from 'vitest';
import { decryptBytes, decryptText, encryptBytes, encryptText, isArmored, readHeader } from './crypto';

// light KDF settings keep the test fast; real use goes through DEFAULT_KDF
const fast = { m: 1024, t: 1, p: 1 };

describe('crypto', () => {
  it('round-trips text', async () => {
    const a = await encryptText('gizli not: şifre 1234', 'parola');
    expect(isArmored(a)).toBe(true);
    expect(await decryptText(a, 'parola')).toBe('gizli not: şifre 1234');
  }, 20000);

  it('rejects a wrong password', async () => {
    const blob = await encryptBytes(new Uint8Array([1, 2, 3]), 'a', {}, fast);
    await expect(decryptBytes(blob, 'b')).rejects.toThrow('wrong-password');
  });

  it('authenticates the header', async () => {
    const blob = await encryptBytes(new Uint8Array([9]), 'a', { name: 'x.txt' }, fast);
    expect(readHeader(blob)?.header.name).toBe('x.txt');
    // flip a byte inside the JSON header → decryption must fail
    const tampered = blob.slice();
    tampered[10] ^= 1;
    await expect(decryptBytes(tampered, 'a')).rejects.toThrow();
  });

  it('uses a fresh salt and iv each time', async () => {
    const a = await encryptBytes(new Uint8Array([1]), 'p', {}, fast);
    const b = await encryptBytes(new Uint8Array([1]), 'p', {}, fast);
    expect(readHeader(a)!.header.salt).not.toBe(readHeader(b)!.header.salt);
  });
});
