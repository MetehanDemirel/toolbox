/** Shared canvas helpers for the image tools. Everything stays in memory on this device. */

export type ImgFormat = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif';

export const EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const isHeic = (f: File) => /\.(heic|heif)$/i.test(f.name) || /image\/hei[cf]/.test(f.type);

/** Decode any browser-supported image (plus HEIC via libheif) to an ImageBitmap, EXIF orientation applied. */
export async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  if (file instanceof File && isHeic(file)) {
    const { decodeHeic } = await import('./heic');
    return decodeHeic(file);
  }
  return createImageBitmap(file, { imageOrientation: 'from-image' });
}

export function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  return [c, ctx] as const;
}

/** Encode a canvas. AVIF goes through jSquash because browsers can decode but not encode it. */
export async function encode(c: HTMLCanvasElement, type: ImgFormat, quality = 0.85): Promise<Blob> {
  if (type === 'image/avif') {
    const { default: avif } = await import('@jsquash/avif/encode');
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
    const buf = await avif(data, { quality: Math.round(quality * 100), speed: 6 });
    return new Blob([buf], { type });
  }
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), type, quality));
}

/** Lossless PNG recompression (oxipng). */
export async function optimizePng(blob: Blob, level = 2): Promise<Blob> {
  const { default: optimise } = await import('@jsquash/oxipng/optimise');
  const out = await optimise(await blob.arrayBuffer(), { level });
  return new Blob([out], { type: 'image/png' });
}

export function fitSize(w: number, h: number, maxW: number, maxH: number) {
  const k = Math.min(1, maxW / w || 1, maxH / h || 1);
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '');

export async function canvasToFile(c: HTMLCanvasElement, name: string, type: ImgFormat = 'image/png', q?: number) {
  const b = await encode(c, type, q);
  return new File([b], `${baseName(name)}.${EXT[type]}`, { type });
}

/** First image among dropped/pasted files. */
export const firstImage = (files?: File[]) => files?.find((f) => f.type.startsWith('image/') || isHeic(f));

/** Rounded-rectangle path helper (ctx.roundRect is missing in some WebViews). */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
