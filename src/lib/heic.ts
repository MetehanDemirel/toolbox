/** HEIC/HEIF decoding via libheif (wasm bundled into the chunk, loaded only when a HEIC file appears). */
export async function decodeHeic(file: Blob, all?: false): Promise<ImageBitmap>;
export async function decodeHeic(file: Blob, all: true): Promise<ImageBitmap[]>;
export async function decodeHeic(file: Blob, all = false): Promise<ImageBitmap | ImageBitmap[]> {
  // @ts-expect-error untyped module
  const mod = await import('libheif-js/wasm-bundle');
  const libheif = mod.default ?? mod;
  const images = new libheif.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()));
  if (!images.length) throw new Error('No image in HEIC file');
  const one = async (img: { get_width(): number; get_height(): number; display(d: ImageData, cb: (r: ImageData | null) => void): void }) => {
    const w = img.get_width();
    const h = img.get_height();
    const data = await new Promise<ImageData>((res, rej) =>
      img.display(new ImageData(w, h), (r) => (r ? res(r) : rej(new Error('HEIC decode failed')))),
    );
    return createImageBitmap(data);
  };
  return all ? Promise.all(images.map(one)) : one(images[0]);
}
