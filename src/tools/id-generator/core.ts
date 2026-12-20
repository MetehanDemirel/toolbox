const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const fmtUuid = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

/** UUID v4 from getRandomValues (randomUUID is missing on plain-http LAN pages, which aren't secure contexts). */
export function uuidV4(): string {
  const b = rand(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return fmtUuid(hex(b));
}

/** UUID v7: 48-bit Unix ms timestamp + random, sortable by creation time (RFC 9562). */
export function uuidV7(ms = Date.now()): string {
  const b = rand(16);
  const ts = BigInt(ms);
  for (let i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  return fmtUuid(hex(b));
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** ULID: 10-char time + 16-char randomness in Crockford base32. */
export function ulid(ms = Date.now()): string {
  let t = '';
  let x = ms;
  for (let i = 0; i < 10; i++) {
    t = CROCKFORD[x % 32] + t;
    x = Math.floor(x / 32);
  }
  const r = rand(16);
  let s = '';
  for (let i = 0; i < 16; i++) s += CROCKFORD[r[i] % 32];
  return t + s;
}

export const NANO_ALPHABET = '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** NanoID with rejection sampling so every symbol is equally likely for any alphabet size. */
export function nanoid(size = 21, alphabet = NANO_ALPHABET): string {
  if (!alphabet.length) return '';
  const mask = (2 << Math.log2(alphabet.length - 1 || 1)) - 1;
  const step = Math.ceil((1.6 * mask * size) / alphabet.length);
  let id = '';
  for (;;) {
    for (const byte of rand(step)) {
      const i = byte & mask;
      if (alphabet[i]) {
        id += alphabet[i];
        if (id.length === size) return id;
      }
    }
  }
}

export const hexId = (bytes = 16) => hex(rand(bytes));

export type Inspect =
  | { kind: 'uuid'; version: number; variant: string; time?: Date }
  | { kind: 'ulid'; time: Date }
  | null;

export function inspectId(raw: string): Inspect {
  const s = raw.trim();
  const u = /^[0-9a-f]{8}-[0-9a-f]{4}-([0-9a-f])[0-9a-f]{3}-([0-9a-f])[0-9a-f]{3}-[0-9a-f]{12}$/i.exec(s);
  if (u) {
    const version = parseInt(u[1], 16);
    const vn = parseInt(u[2], 16);
    const variant = vn >= 0xe ? 'reserved' : vn >= 0xc ? 'Microsoft' : vn >= 8 ? 'RFC 9562' : 'NCS';
    const h = s.replace(/-/g, '');
    let time: Date | undefined;
    if (version === 7) time = new Date(parseInt(h.slice(0, 12), 16));
    if (version === 1) {
      // 60-bit count of 100ns intervals since 1582-10-15
      const ts = BigInt('0x' + h.slice(13, 16) + h.slice(8, 12) + h.slice(0, 8));
      time = new Date(Number((ts - 122192928000000000n) / 10000n));
    }
    return { kind: 'uuid', version, variant, time };
  }
  if (/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(s)) {
    let ms = 0;
    for (const c of s.slice(0, 10).toUpperCase()) ms = ms * 32 + CROCKFORD.indexOf(c);
    return { kind: 'ulid', time: new Date(ms) };
  }
  return null;
}
