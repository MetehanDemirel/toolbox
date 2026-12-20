/** Decode a QR code from any drawable source. jsQR is loaded on first use. */
export async function decodeQr(src: CanvasImageSource, w: number, h: number): Promise<string | null> {
  const { default: jsQR } = await import('jsqr');
  const c = document.createElement('canvas');
  // Large photos decode faster and no worse when scaled down.
  const k = Math.min(1, 1600 / Math.max(w, h));
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
}

export async function decodeQrFile(f: Blob): Promise<string | null> {
  const bmp = await createImageBitmap(f);
  return decodeQr(bmp, bmp.width, bmp.height);
}
