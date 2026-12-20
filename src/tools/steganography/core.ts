/** LSB steganography over RGB channels (alpha untouched). Layout: "TBS1" | u32 length | payload. */
const MAGIC = [84, 66, 83, 49];

export const capacity = (pixels: number) => Math.floor((pixels * 3) / 8) - 8;

export function embed(rgba: Uint8ClampedArray, payload: Uint8Array): Uint8ClampedArray {
  const len = payload.length;
  const data = new Uint8Array(8 + len);
  data.set(MAGIC);
  data.set([len >>> 24, (len >>> 16) & 255, (len >>> 8) & 255, len & 255], 4);
  data.set(payload, 8);
  if (data.length * 8 > (rgba.length / 4) * 3) throw new Error('capacity');
  const out = new Uint8ClampedArray(rgba);
  let bit = 0;
  for (let i = 0; i < out.length && bit < data.length * 8; i++) {
    if (i % 4 === 3) continue;
    const b = (data[bit >> 3] >> (7 - (bit & 7))) & 1;
    out[i] = (out[i] & 0xfe) | b;
    bit++;
  }
  return out;
}

export function extract(rgba: Uint8ClampedArray): Uint8Array | null {
  const read = (count: number, startBit: number) => {
    const out = new Uint8Array(count);
    let bit = 0;
    let ch = 0;
    for (let i = 0; i < rgba.length && bit < startBit + count * 8; i++) {
      if (i % 4 === 3) continue;
      if (ch >= startBit) {
        const k = bit - startBit;
        out[k >> 3] |= (rgba[i] & 1) << (7 - (k & 7));
      }
      ch++;
      bit = ch;
    }
    return out;
  };
  const head = read(8, 0);
  if (!MAGIC.every((m, i) => head[i] === m)) return null;
  const len = ((head[4] << 24) | (head[5] << 16) | (head[6] << 8) | head[7]) >>> 0;
  if (len > (rgba.length / 4) * 3) return null;
  return read(len, 64);
}
