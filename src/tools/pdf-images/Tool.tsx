import { useBusy } from '@/design/useBusy';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, DropZone, formatBytes, IconButton, NumField, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs } from '@/design/pdf-ui';
import { canvasOf, encode, fitSize, loadBitmap } from '@/lib/image';
import { parseRanges, pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

export default function PdfImages({ input, section = 'to-pdf' }: ToolProps) {
  return section === 'to-images' ? <ToImages input={input} /> : <ToPdf input={input} />;
}

const SIZES = { a4: [595.28, 841.89], letter: [612, 792], a5: [419.53, 595.28] } as const;
type Size = keyof typeof SIZES | 'fit';

function ToPdf({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [size, setSize] = useState<Size>('a4');
  const [orient, setOrient] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [margin, setMargin] = useState(20);
  const [quality, setQuality] = useState(85);
  const [busy, setBusy] = useBusy();
  const [out, setOut] = useState<File | null>(null);

  const add = (fs: File[]) => setFiles((x) => [...x, ...fs.filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  useEffect(() => {
    if (input?.files) add(input.files);
  }, [input]);

  const build = async () => {
    setBusy(true);
    const { PDFDocument } = await pdfLib();
    const doc = await PDFDocument.create();
    for (const { file } of files) {
      const bmp = await loadBitmap(file);
      // Re-encode as JPEG (or keep PNG for transparency) at a print-friendly size.
      const { w, h } = fitSize(bmp.width, bmp.height, 2480, 2480);
      const [c, ctx] = canvasOf(w, h);
      const png = file.type === 'image/png';
      if (!png) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(bmp, 0, 0, w, h);
      const bytes = new Uint8Array(await (await encode(c, png ? 'image/png' : 'image/jpeg', quality / 100)).arrayBuffer());
      const img = png ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      let pw: number;
      let ph: number;
      if (size === 'fit') {
        pw = (w * 72) / 150 + margin * 2;
        ph = (h * 72) / 150 + margin * 2;
      } else {
        [pw, ph] = SIZES[size];
        const land = orient === 'landscape' || (orient === 'auto' && w > h);
        if (land) [pw, ph] = [ph, pw];
      }
      const page = doc.addPage([pw, ph]);
      const k = Math.min((pw - margin * 2) / w, (ph - margin * 2) / h);
      page.drawImage(img, { x: (pw - w * k) / 2, y: (ph - h * k) / 2, width: w * k, height: h * k });
    }
    const f = pdfFile(await doc.save(), files.length === 1 ? files[0].file.name.replace(/\.[^.]+$/, '') : 'images');
    setOut(f);
    downloadBlob(f, f.name, f.type);
    setBusy(false);
  };

  const move = (i: number, d: number) => setFiles((x) => {
    const a = [...x];
    const j = i + d;
    if (j < 0 || j >= a.length) return a;
    [a[i], a[j]] = [a[j], a[i]];
    return a;
  });

  return (
    <ToolBody>
      <DropZone multiple accept="image/*,.heic,.heif" onFiles={add} hint={tr ? 'Görselleri bırak (fotoğraf, taranmış belge…)' : 'Drop images (photos, scans…)'} className="py-6" />
      <Toolbar>
        <Segmented id="psize" value={size} onChange={setSize} options={[{ value: 'a4', label: 'A4' }, { value: 'a5', label: 'A5' }, { value: 'letter', label: 'Letter' }, { value: 'fit', label: tr ? 'Görsele göre' : 'Fit image' }]} />
        {size !== 'fit' && <Segmented id="por" value={orient} onChange={setOrient} options={[{ value: 'auto', label: tr ? 'Otomatik' : 'Auto' }, { value: 'portrait', label: tr ? 'Dikey' : 'Portrait' }, { value: 'landscape', label: tr ? 'Yatay' : 'Landscape' }]} />}
        <NumField lang={lang} label={tr ? 'Kenar boşluğu (pt)' : 'Margin (pt)'} value={margin} onChange={setMargin} className="w-16" />
        <NumField lang={lang} label={tr ? 'JPEG kalite' : 'JPEG quality'} value={quality} onChange={setQuality} className="w-16" />
        <Button variant="accent" disabled={!files.length || busy} onClick={() => void build()}>{busy ? '…' : tr ? `PDF oluştur (${files.length})` : `Create PDF (${files.length})`}</Button>
        {out && <><SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-images' })} /><Status tone="ok" items={[formatBytes(out.size)]} /></>}
      </Toolbar>
      {files.length > 0 && (
        <Panel bodyClassName="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3 overflow-auto p-3">
          {files.map((f, i) => (
            <div key={f.url} className="group relative flex flex-col items-center gap-1">
              <img src={f.url} alt="" className="h-36 w-full rounded border border-line bg-white object-contain" />
              <span className="font-mono text-2xs text-faint">{i + 1}</span>
              <div className="absolute right-1 top-1 flex rounded bg-surface/90 opacity-0 shadow group-hover:opacity-100">
                <IconButton label="←" onClick={() => move(i, -1)}><ArrowUp size={12} className="-rotate-90" /></IconButton>
                <IconButton label="→" onClick={() => move(i, 1)}><ArrowDown size={12} className="-rotate-90" /></IconButton>
                <IconButton label={tr ? 'Kaldır' : 'Remove'} onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}><X size={12} /></IconButton>
              </div>
            </div>
          ))}
        </Panel>
      )}
    </ToolBody>
  );
}

function ToImages({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, open, locked } = usePdfs(input);
  const [dpi, setDpi] = useState<'72' | '150' | '300'>('150');
  const [fmt, setFmt] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/jpeg');
  const [range, setRange] = useState('');
  const [progress, setProgress] = useState<string>('');
  const d = list[0];

  const run = async () => {
    const pages = range.trim() ? parseRanges(range, d.pages) : Array.from({ length: d.pages }, (_, i) => i);
    const base = d.file.name.replace(/\.pdf$/i, '');
    const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
    const files: Record<string, Uint8Array> = {};
    for (const [k, i] of pages.entries()) {
      setProgress(`${k + 1}/${pages.length}`);
      const c = await renderPage(d.doc, i + 1, Number(dpi) / 72);
      files[`${base}-${String(i + 1).padStart(3, '0')}.${ext}`] = new Uint8Array(await (await encode(c, fmt, 0.9)).arrayBuffer());
    }
    setProgress('');
    const names = Object.keys(files);
    if (names.length === 1) return downloadBlob(new Blob([files[names[0]] as BlobPart], { type: fmt }), names[0], fmt);
    const { zipSync } = await import('fflate');
    downloadBlob(new Blob([zipSync(files, { level: 0 })]), `${base}-images.zip`, 'application/zip');
  };

  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => void add(f)} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {d && (
        <Toolbar>
          <Segmented id="dpi" value={dpi} onChange={setDpi} options={[{ value: '72', label: '72 DPI' }, { value: '150', label: '150 DPI' }, { value: '300', label: tr ? '300 DPI (baskı)' : '300 DPI (print)' }]} />
          <Segmented id="ifmt" value={fmt} onChange={setFmt} options={[{ value: 'image/jpeg', label: 'JPG' }, { value: 'image/png', label: 'PNG' }, { value: 'image/webp', label: 'WebP' }]} />
          <input value={range} onChange={(e) => setRange(e.target.value)} placeholder={tr ? 'Sayfalar: hepsi' : 'Pages: all'} className="h-7 w-32 rounded-md border border-line bg-sunken px-2 font-mono text-xs outline-none focus:border-accent" />
          <Button variant="accent" disabled={!!progress} onClick={() => void run()}>{progress || (tr ? 'Görsellere çevir' : 'Convert to images')}</Button>
          <Status items={[d.file.name, `${d.pages} ${tr ? 'sayfa' : 'pages'}`]} />
        </Toolbar>
      )}
    </ToolBody>
  );
}
