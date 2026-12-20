import { argon2id } from 'hash-wasm';

/**
 * Password-based encryption: Argon2id → AES-256-GCM.
 * Envelope: "TBX1" | u16 header length | header JSON | ciphertext (incl. GCM tag).
 * The header carries KDF parameters, so they can be raised later without breaking old files.
 */
export interface Header {
  kdf: 'argon2id';
  m: number; // memory, KiB
  t: number; // iterations
  p: number; // parallelism
  salt: string; // base64
  iv: string; // base64
  name?: string; // original file name, for file vaults
}

const MAGIC = new TextEncoder().encode('TBX1');
export const DEFAULT_KDF = { m: 64 * 1024, t: 3, p: 1 };

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array, k: { m: number; t: number; p: number }): Promise<CryptoKey> {
  const raw = await argon2id({ password, salt, memorySize: k.m, iterations: k.t, parallelism: k.p, hashLength: 32, outputType: 'binary' });
  return crypto.subtle.importKey('raw', raw as Uint8Array<ArrayBuffer>, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptBytes(data: Uint8Array, password: string, extra: Pick<Header, 'name'> = {}, kdf = DEFAULT_KDF): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, kdf);
  const header: Header = { kdf: 'argon2id', ...kdf, salt: b64(salt), iv: b64(iv), ...extra };
  const hb = new TextEncoder().encode(JSON.stringify(header));
  // header is authenticated as additional data, so it can't be swapped
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: hb }, key, data as Uint8Array<ArrayBuffer>));
  const out = new Uint8Array(4 + 2 + hb.length + ct.length);
  out.set(MAGIC, 0);
  new DataView(out.buffer).setUint16(4, hb.length);
  out.set(hb, 6);
  out.set(ct, 6 + hb.length);
  return out;
}

export function readHeader(blob: Uint8Array): { header: Header; hb: Uint8Array; ct: Uint8Array } | null {
  if (blob.length < 6 || !MAGIC.every((b, i) => blob[i] === b)) return null;
  const len = new DataView(blob.buffer, blob.byteOffset).getUint16(4);
  const hb = blob.subarray(6, 6 + len);
  try {
    return { header: JSON.parse(new TextDecoder().decode(hb)), hb, ct: blob.subarray(6 + len) };
  } catch {
    return null;
  }
}

export async function decryptBytes(blob: Uint8Array, password: string): Promise<{ data: Uint8Array; header: Header }> {
  const parsed = readHeader(blob);
  if (!parsed) throw new Error('not-a-vault');
  const { header, hb, ct } = parsed;
  const key = await deriveKey(password, unb64(header.salt), header);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(header.iv), additionalData: hb as Uint8Array<ArrayBuffer> }, key, ct as Uint8Array<ArrayBuffer>);
    return { data: new Uint8Array(pt), header };
  } catch {
    throw new Error('wrong-password');
  }
}

/** Text armour: "tbx1:" + base64 so encrypted notes can be pasted anywhere. */
export async function encryptText(text: string, password: string): Promise<string> {
  const blob = await encryptBytes(new TextEncoder().encode(text), password);
  let s = '';
  for (let i = 0; i < blob.length; i += 0x8000) s += String.fromCharCode(...blob.subarray(i, i + 0x8000));
  return `tbx1:${btoa(s)}`;
}

export async function decryptText(armored: string, password: string): Promise<string> {
  const body = armored.trim().replace(/^tbx1:/i, '').replace(/\s+/g, '');
  const { data } = await decryptBytes(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)), password);
  return new TextDecoder().decode(data);
}

export const isArmored = (s: string) => /^tbx1:[A-Za-z0-9+/=\s]{40,}$/i.test(s.trim());
