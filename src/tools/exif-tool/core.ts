/** Lossless metadata removal: drop segments/chunks, never touch pixel data. */

/**
 * JPEG: remove APP1 (EXIF/XMP), APP12/APP13 (IPTC/Photoshop) and COM segments.
 * APP0 (JFIF), APP2 (ICC colour profile) and APP14 (Adobe colour transform) are kept so colours don't shift.
 */
export function stripJpeg(buf: Uint8Array, keepIcc = true): Uint8Array {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('Not a JPEG');
  const out: Uint8Array[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error('Corrupt JPEG');
    const marker = buf[i + 1];
    // Start of scan: the rest is entropy-coded image data.
    if (marker === 0xda) {
      out.push(buf.subarray(i));
      break;
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0xff) {
      out.push(buf.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const len = (buf[i + 2] << 8) | buf[i + 3];
    const seg = buf.subarray(i, i + 2 + len);
    const drop = marker === 0xe1 || marker === 0xec || marker === 0xed || marker === 0xfe || (marker === 0xe2 && !keepIcc) || (marker >= 0xe3 && marker <= 0xeb) || marker === 0xef;
    if (!drop) out.push(seg);
    i += 2 + len;
  }
  return concat(out);
}

/** PNG: remove text, time, EXIF and other ancillary chunks except colour-related ones. */
export function stripPng(buf: Uint8Array): Uint8Array {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sig.every((b, k) => buf[k] === b)) throw new Error('Not a PNG');
  const keep = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'pHYs', 'acTL', 'fcTL', 'fdAT', 'bKGD']);
  const out: Uint8Array[] = [buf.subarray(0, 8)];
  let i = 8;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  while (i < buf.length) {
    const len = dv.getUint32(i);
    const type = String.fromCharCode(...buf.subarray(i + 4, i + 8));
    const end = i + 12 + len;
    if (keep.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') break;
  }
  return concat(out);
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Turn an exifr value into a readable string. */
export function show(v: unknown): string {
  if (v instanceof Date) return v.toLocaleString();
  if (v instanceof Uint8Array || ArrayBuffer.isView(v)) return `[${(v as Uint8Array).length} bytes]`;
  if (Array.isArray(v)) return v.length > 8 ? `[${v.length} values]` : v.map(show).join(', ');
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(+v.toFixed(6));
  if (v && typeof v === 'object') return JSON.stringify(v);
  return String(v ?? '');
}

/** Fields worth warning about before sharing a photo. */
export const SENSITIVE = ['latitude', 'longitude', 'GPSLatitude', 'GPSLongitude', 'GPSAltitude', 'SerialNumber', 'BodySerialNumber', 'LensSerialNumber', 'OwnerName', 'Artist', 'CameraOwnerName', 'HostComputer'];
