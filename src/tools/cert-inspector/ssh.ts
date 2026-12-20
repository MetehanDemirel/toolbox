/** Minimal SSH wire-format helpers: parse public keys, compute fingerprints, write OpenSSH Ed25519 keys. */

const u32 = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const enc = new TextEncoder();

function sshString(data: Uint8Array | string): Uint8Array {
  const b = typeof data === 'string' ? enc.encode(data) : data;
  return concat(u32(b.length), b);
}

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const b64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function readStrings(blob: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  const dv = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
  for (let o = 0; o + 4 <= blob.length; ) {
    const len = dv.getUint32(o);
    out.push(blob.subarray(o + 4, o + 4 + len));
    o += 4 + len;
  }
  return out;
}

/** Bit length of an SSH mpint (strip a leading 0x00 sign byte). */
const mpintBits = (m: Uint8Array) => {
  let i = 0;
  while (i < m.length && m[i] === 0) i++;
  return m.length - i ? (m.length - i - 1) * 8 + Math.floor(Math.log2(m[i])) + 1 : 0;
};

export interface SshPublicInfo {
  type: string;
  bits: number;
  comment: string;
  blob: Uint8Array;
}

export function parseSshPublic(line: string): SshPublicInfo | null {
  const m = /^(ssh-(?:ed25519|rsa|dss)|ecdsa-sha2-nistp\d+|sk-[\w@.-]+)\s+([A-Za-z0-9+/=]+)(?:\s+(.*))?$/.exec(line.trim());
  if (!m) return null;
  let blob: Uint8Array;
  try {
    blob = unb64(m[2]);
  } catch {
    return null;
  }
  const parts = readStrings(blob);
  const type = new TextDecoder().decode(parts[0]);
  if (type !== m[1]) return null;
  const bits = type === 'ssh-rsa' ? mpintBits(parts[2]) : type === 'ssh-ed25519' ? 256 : type.startsWith('ecdsa') ? Number(type.slice(-3)) : 0;
  return { type, bits, comment: m[3] ?? '', blob };
}

export async function sshFingerprint(blob: Uint8Array): Promise<string> {
  const { createSHA256 } = await import('hash-wasm');
  const h = await createSHA256();
  h.init();
  h.update(blob);
  return `SHA256:${b64(h.digest('binary')).replace(/=+$/, '')}`;
}

export const ed25519PublicLine = (pub: Uint8Array, comment: string) => `ssh-ed25519 ${b64(concat(sshString('ssh-ed25519'), sshString(pub)))}${comment ? ` ${comment}` : ''}`;

/** Unencrypted "openssh-key-v1" private key for Ed25519 (what `ssh-keygen -t ed25519 -N ""` writes). */
export function ed25519PrivateOpenSsh(seed: Uint8Array, pub: Uint8Array, comment: string, check = crypto.getRandomValues(new Uint8Array(4))): string {
  const pubBlob = concat(sshString('ssh-ed25519'), sshString(pub));
  let priv = concat(check, check, sshString('ssh-ed25519'), sshString(pub), sshString(concat(seed, pub)), sshString(comment));
  const pad = (8 - (priv.length % 8)) % 8;
  priv = concat(priv, Uint8Array.from({ length: pad }, (_, i) => i + 1));
  const body = concat(enc.encode('openssh-key-v1\0'), sshString('none'), sshString('none'), sshString(''), u32(1), sshString(pubBlob), sshString(priv));
  const lines = b64(body).match(/.{1,70}/g)!.join('\n');
  return `-----BEGIN OPENSSH PRIVATE KEY-----\n${lines}\n-----END OPENSSH PRIVATE KEY-----\n`;
}

export const toPem = (label: string, der: ArrayBuffer | Uint8Array) =>
  `-----BEGIN ${label}-----\n${b64(new Uint8Array(der)).match(/.{1,64}/g)!.join('\n')}\n-----END ${label}-----\n`;
