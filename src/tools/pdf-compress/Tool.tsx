import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, formatBytes, NumField, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs, type LoadedPdf } from '@/design/pdf-ui';
import { canvasOf, encode } from '@/lib/image';
import { pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

type Mode = 'lossless' | 'images' | 'raster';
const PRESETS = { light: { dim: 2400, q: 82, dpi: 200 }, medium: { dim: 1600, q: 70, dpi: 150 }, strong: { dim: 1100, q: 55, dpi: 110 } } as const;
type Preset = keyof typeof PRESETS;

/** Re-encode embedded raster images (JPEG, and plain 8-bit RGB/grey Flate images) smaller; text and vectors are untouched. */
async function shrinkImages(d: LoadedPdf, dim: number, q: number, onProgress: (s: string) => void) {
  const { PDFDocument, PDFName, PDFRawStream, PDFNumber } = await pdfLib();
  const num = (v: unknown) => (v instanceof PDFNumber ? v.asNumber() : 0);
  const doc = await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : { ignoreEncryption: true });
  const ctx = doc.context;
  const objs = ctx.enumerateIndirectObjects();
  let done = 0;
  let saved = 0;
  const name = (v: unknown) => (v instanceof PDFName ? v.asString() : Array.isArray(v) ? '' : String(v ?? ''));
  for (const [ref, obj] of objs) {
    if (!(obj instanceof PDFRawStream)) continue;
    const dict = obj.dict;
    if (name(dict.get(PDFName.of('Subtype'))) !== '/Image') continue;
    const filter = name(dict.get(PDFName.of('Filter')));
    const cs = name(dict.get(PDFName.of('ColorSpace')));
    const w = num(dict.get(PDFName.of('Width')));
    const h = num(dict.get(PDFName.of('Height')));
    const bpc = num(dict.get(PDFName.of('BitsPerComponent'))) || 8;
    if (!w || !h || dict.get(PDFName.of('ImageMask')) || dict.get(PDFName.of('Mask'))) continue;
    let bmp: ImageBitmap | null = null;
    try {
      if (filter === '/DCTDecode' && (cs === '/DeviceRGB' || cs === '/DeviceGray')) {
        bmp = await createImageBitmap(new Blob([obj.contents as BlobPart], { type: 'image/jpeg' }));
      } else if (filter === '/FlateDecode' && bpc === 8 && (cs === '/DeviceRGB' || cs === '/DeviceGray') && !dict.get(PDFName.of('DecodeParms')) && w * h > 250_000) {
        const { inflateSync } = await import('fflate');
        const raw = inflateSync(obj.contents);
        const ch = cs === '/DeviceRGB' ? 3 : 1;
        if (raw.length < w * h * ch) continue;
        const rgba = new Uint8ClampedArray(w * h * 4);
        for (let i = 0, j = 0; i < w * h; i++, j += ch) {
          rgba[i * 4] = raw[j];
          rgba[i * 4 + 1] = raw[j + (ch === 3 ? 1 : 0)];
          rgba[i * 4 + 2] = raw[j + (ch === 3 ? 2 : 0)];
          rgba[i * 4 + 3] = 255;
        }
        bmp = await createImageBitmap(new ImageData(rgba, w, h));
      }
    } catch {
      bmp = null;
    }
    if (!bmp) continue;
    const k = Math.min(1, dim / Math.max(w, h));
    const [c, cctx] = canvasOf(w * k, h * k);
    cctx.fillStyle = '#fff';
    cctx.fillRect(0, 0, c.width, c.height);
    cctx.drawImage(bmp, 0, 0, c.width, c.height);
    const jpg = new Uint8Array(await (await encode(c, 'image/jpeg', q / 100)).arrayBuffer());
    if (jpg.length < obj.contents.length * 0.9) {
      saved += obj.contents.length - jpg.length;
      const ns = ctx.stream(jpg, { Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'DCTDecode' });
      // Keep the soft mask (transparency) if the original had one.
      const smask = dict.get(PDFName.of('SMask'));
      if (smask) ns.dict.set(PDFName.of('SMask'), smask);
      ctx.assign(ref, ns);
    }
    onProgress(`${++done}`);
  }
  return { bytes: await doc.save({ useObjectStreams: true }), images: done, saved };
}

export default function PdfCompress({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, open, locked } = usePdfs(input);
  const [mode, setMode] = useState<Mode>('images');
  const [preset, setPreset] = useState<Preset>('medium');
  const [q, setQ] = useState<number>(PRESETS.medium.q);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<{ file: File; note: string } | null>(null);
  const d = list[0];

  const run = async () => {
    setResult(null);
    const p = PRESETS[preset];
    let bytes: Uint8Array;
    let note = '';
    if (mode === 'lossless') {
      const { PDFDocument } = await pdfLib();
      const doc = await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : { ignoreEncryption: true });
      bytes = await doc.save({ useObjectStreams: true });
    } else if (mode === 'images') {
      const r = await shrinkImages(d, p.dim, q, (s) => setProgress(`${tr ? 'Görsel' : 'Image'} ${s}`));
      bytes = r.bytes;
      note = `${r.images} ${tr ? 'görsel işlendi' : 'images processed'}`;
    } else {
      const { PDFDocument } = await pdfLib();
      const doc = await PDFDocument.create();
      for (let i = 1; i <= d.pages; i++) {
        setProgress(`${i}/${d.pages}`);
        const pg = await d.doc.getPage(i);
        const vp = pg.getViewport({ scale: 1 });
        const c = await renderPage(d.doc, i, p.dpi / 72);
        const img = await doc.embedJpg(new Uint8Array(await (await encode(c, 'image/jpeg', q / 100)).arrayBuffer()));
        doc.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
      bytes = await doc.save();
      note = tr ? 'Metin artık seçilemez' : 'Text is no longer selectable';
    }
    setProgress('');
    if (bytes.length >= d.bytes.length) note = tr ? 'Bu dosya zaten iyi sıkıştırılmış; orijinali kullanın.' : 'Already well compressed; keep the original.';
    setResult({ file: pdfFile(bytes, `${d.file.name.replace(/\.pdf$/i, '')}-compressed.pdf`), note });
  };

  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => { setResult(null); void add(f); }} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {d && (
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <Segmented id="cmode" value={mode} onChange={setMode} options={[{ value: 'images', label: tr ? 'Akıllı (görselleri küçült)' : 'Smart (shrink images)' }, { value: 'lossless', label: tr ? 'Kayıpsız' : 'Lossless' }, { value: 'raster', label: tr ? 'En güçlü (sayfaları görsele çevir)' : 'Strongest (rasterise pages)' }]} />
          <p className="text-xs text-muted">
            {mode === 'images' ? (tr ? 'Metin ve çizimler korunur; yalnızca fotoğraflar küçültülür. Taranmış belgelerde en etkili yöntem.' : 'Text and vectors are kept; only photos are shrunk. Best for scanned documents.') : mode === 'lossless' ? (tr ? 'Hiçbir içerik değişmez; dosya yapısı yeniden düzenlenir.' : 'No content changes; the file structure is rewritten.') : tr ? 'Her sayfa JPEG olarak yeniden oluşturulur; metin seçilemez hale gelir.' : 'Every page is redrawn as a JPEG; text becomes unselectable.'}
          </p>
          {mode !== 'lossless' && (
            <Toolbar>
              <Segmented id="cpre" value={preset} onChange={(v) => { setPreset(v); setQ(PRESETS[v].q); }} options={[{ value: 'light', label: tr ? 'Hafif' : 'Light' }, { value: 'medium', label: tr ? 'Orta' : 'Medium' }, { value: 'strong', label: tr ? 'Güçlü' : 'Strong' }]} />
              <NumField lang={lang} label={tr ? 'JPEG kalite' : 'JPEG quality'} value={q} onChange={setQ} className="w-16" />
            </Toolbar>
          )}
          <Toolbar>
            <Button variant="accent" disabled={!!progress} onClick={() => void run()}>{progress || (tr ? 'Sıkıştır' : 'Compress')}</Button>
            {result && (
              <>
                <Button onClick={() => downloadBlob(result.file, result.file.name, result.file.type)}>{tr ? 'İndir' : 'Download'}</Button>
                <SendTo payload={() => ({ type: 'pdf', files: [result.file], from: 'pdf-compress' })} />
                <Status tone={result.file.size < d.file.size ? 'ok' : 'warn'} items={[`${formatBytes(d.file.size)} → ${formatBytes(result.file.size)}`, `${Math.round((1 - result.file.size / d.file.size) * 100)}%`, result.note]} />
              </>
            )}
          </Toolbar>
        </Panel>
      )}
    </ToolBody>
  );
}
