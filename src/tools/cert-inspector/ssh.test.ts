import { describe, expect, it } from 'vitest';
import { ed25519PrivateOpenSsh, ed25519PublicLine, parseSshPublic, sshFingerprint } from './ssh';

describe('ssh helpers', () => {
  const pub = Uint8Array.from({ length: 32 }, (_, i) => i);
  const seed = Uint8Array.from({ length: 32 }, (_, i) => 255 - i);

  it('round-trips an ed25519 public line', () => {
    const line = ed25519PublicLine(pub, 'ayse@laptop');
    const p = parseSshPublic(line)!;
    expect(p).toMatchObject({ type: 'ssh-ed25519', bits: 256, comment: 'ayse@laptop' });
  });

  it('fingerprints like ssh-keygen -l', async () => {
    const p = parseSshPublic(ed25519PublicLine(pub, ''))!;
    expect(await sshFingerprint(p.blob)).toMatch(/^SHA256:[A-Za-z0-9+/]{43}$/);
  });

  it('writes a well-formed openssh private key', () => {
    const pem = ed25519PrivateOpenSsh(seed, pub, 'c', new Uint8Array([1, 2, 3, 4]));
    expect(pem.startsWith('-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA')).toBe(true);
    const body = atob(pem.split('\n').slice(1, -2).join(''));
    expect(body.startsWith('openssh-key-v1\0')).toBe(true);
  });

  it('rejects junk', () => {
    expect(parseSshPublic('ssh-rsa notbase64!')).toBeNull();
    expect(parseSshPublic('hello')).toBeNull();
  });
});
