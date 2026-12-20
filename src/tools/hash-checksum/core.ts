import { createBLAKE3, createCRC32, createMD5, createSHA1, createSHA256, createSHA3, createSHA512, createXXHash64, type IHasher } from 'hash-wasm';

export type Algo = 'md5' | 'sha1' | 'sha256' | 'sha512' | 'sha3-256' | 'blake3' | 'crc32' | 'xxh64';

export const ALGOS: { id: Algo; label: string; weak?: boolean }[] = [
  { id: 'sha256', label: 'SHA-256' },
  { id: 'sha512', label: 'SHA-512' },
  { id: 'sha1', label: 'SHA-1', weak: true },
  { id: 'md5', label: 'MD5', weak: true },
  { id: 'sha3-256', label: 'SHA3-256' },
  { id: 'blake3', label: 'BLAKE3' },
  { id: 'crc32', label: 'CRC32', weak: true },
  { id: 'xxh64', label: 'xxHash64', weak: true },
];

const make: Record<Algo, () => Promise<IHasher>> = {
  md5: createMD5,
  sha1: createSHA1,
  sha256: createSHA256,
  sha512: createSHA512,
  'sha3-256': () => createSHA3(256),
  blake3: () => createBLAKE3(),
  crc32: createCRC32,
  xxh64: () => createXXHash64(),
};

export async function hashBytes(data: Uint8Array, algos: Algo[]): Promise<Record<Algo, string>> {
  const out = {} as Record<Algo, string>;
  for (const a of algos) {
    const h = await make[a]();
    h.init();
    h.update(data);
    out[a] = h.digest('hex');
  }
  return out;
}

/** Hash a File in chunks so multi-GB files don't need to fit in memory. */
export async function hashFile(file: File, algos: Algo[], onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<Record<Algo, string>> {
  const hashers = await Promise.all(algos.map((a) => make[a]()));
  hashers.forEach((h) => h.init());
  const CHUNK = 8 * 1024 * 1024;
  for (let off = 0; off < file.size; off += CHUNK) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const buf = new Uint8Array(await file.slice(off, off + CHUNK).arrayBuffer());
    hashers.forEach((h) => h.update(buf));
    onProgress?.(Math.min(1, (off + CHUNK) / file.size));
  }
  return Object.fromEntries(algos.map((a, i) => [a, hashers[i].digest('hex')])) as Record<Algo, string>;
}

/** Which algorithm produced a pasted digest (by length) and whether it matches. */
export function compare(expected: string, results: Partial<Record<Algo, string>>): Algo | null {
  const e = expected.trim().toLowerCase().replace(/^[a-z0-9-]+[:=]/, '').replace(/\s+.*$/, '');
  if (!e) return null;
  return (Object.entries(results).find(([, v]) => v === e)?.[0] as Algo) ?? null;
}

/** Parse "<hash>  filename" lines (sha256sum format). */
export function parseSumFile(text: string): { hash: string; name: string }[] {
  return text
    .split(/\r?\n/)
    .map((l) => /^([0-9a-f]{8,128})\s+\*?(.+)$/i.exec(l.trim()))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ hash: m[1].toLowerCase(), name: m[2] }));
}
