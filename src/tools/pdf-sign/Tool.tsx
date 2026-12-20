import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eraser, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, downloadBlob, IconButton, Input, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs } from '@/design/pdf-ui';
import { canvasOf } from '@/lib/image';
import { pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

type Src = 'draw' | 'type' | 'image';
/** Placement in page fractions (0..1 from top-left), so it survives zoom. */
interface Placed { id: number; page: number; x: number; y: number; w: number; url: string; ratio: number }
let seq = 0;

const SCRIPT_FONTS = ['"Segoe Script"', '"Brush Script MT"', '"Lucida Handwriting"', '"Ink Free"', 'cursive'];

export default function PdfSign({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, open, locked } = usePdfs(input);
  const d = list[0];
  const [src, setSrc] = useState<Src>('draw');
  const [color, setColor] = useState('#1a2b8c');
  const [typed, setTyped] = useState('');
  const [font, setFont] = useState(0);
  const [sig, setSig] = useState<{ url: string; ratio: number } | null>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [page, setPage] = useState(1);
  const [out, setOut] = useState<File | null>(null);
  const pad = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drawn = useRef(false);

  // Render the current page.
  useEffect(() => {
    if (!d || !view.current) return;
    void (async () => {
      const pg = await d.doc.getPage(page);
      const w = Math.min(760, stage.current!.parentElement!.clientWidth - 24);
      await renderPage(d.doc, page, w / pg.getViewport({ scale: 1 }).width, view.current!);
      view.current!.style.width = `${w}px`;
    })();
  }, [d, page]);

  /** Crop transparent margins so the signature box hugs the ink. */
  const trim = (c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!;
    const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 10) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 <= x0) return null;
    const [t, tctx] = canvasOf(x1 - x0 + 8, y1 - y0 + 8);
    tctx.drawImage(c, x0 - 4, y0 - 4, t.width, t.height, 0, 0, t.width, t.height);
    return { url: t.toDataURL('image/png'), ratio: t.height / t.width };
  };

  // Drawing pad.
  useEffect(() => {
    const c = pad.current;
    if (!c || src !== 'draw') return;
    c.width = 1200;
    c.height = 400;
    const ctx = c.getContext('2d')!;
    ctx.lineCap = ctx.lineJoin = 'round';
    let last: { x: number; y: number; t: number } | null = null;
    const pos = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height, t: e.timeStamp };
    };
    const down = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      last = pos(e);
    };
    const move = (e: PointerEvent) => {
      if (!last) return;
      const p = pos(e);
      // Faster strokes get thinner, like a real pen.
      const v = Math.hypot(p.x - last.x, p.y - last.y) / Math.max(1, p.t - last.t);
      ctx.lineWidth = Math.max(2.5, 7 - v * 1.5) * (e.pressure && e.pointerType === 'pen' ? e.pressure * 1.6 : 1);
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
      drawn.current = true;
    };
    const up = () => {
      last = null;
      if (drawn.current) setSig(trim(c));
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
    };
  }, [src, color]);

  // Typed signature.
  useEffect(() => {
    if (src !== 'type' || !typed.trim()) return;
    const [c, ctx] = canvasOf(1400, 360);
    ctx.font = `120px ${SCRIPT_FONTS[font]}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(typed, 20, 180);
    setSig(trim(c));
  }, [src, typed, font, color]);

  const fromImage = async (f: File) => {
    const bmp = await createImageBitmap(f);
    const [c, ctx] = canvasOf(bmp.width, bmp.height);
    ctx.drawImage(bmp, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    // Make the paper transparent: near-white pixels fade out.
    for (let i = 0; i < id.data.length; i += 4) {
      const l = (id.data[i] + id.data[i + 1] + id.data[i + 2]) / 3;
      id.data[i + 3] = l > 220 ? 0 : l > 160 ? ((220 - l) / 60) * 255 : 255;
    }
    ctx.putImageData(id, 0, 0);
    setSig(trim(c));
  };

  const clearPad = () => {
    pad.current?.getContext('2d')!.clearRect(0, 0, 1200, 400);
    drawn.current = false;
    setSig(null);
  };

  const place = (e: React.MouseEvent) => {
    if (!sig || (e.target as HTMLElement) !== view.current) return;
    const r = view.current!.getBoundingClientRect();
    const w = 0.28;
    setPlaced((p) => [...p, { id: seq++, page, x: (e.clientX - r.left) / r.width - w / 2, y: (e.clientY - r.top) / r.height - 0.03, w, url: sig.url, ratio: sig.ratio }]);
  };

  const drag = (id: number, mode: 'move' | 'size') => (e: React.PointerEvent) => {
    e.stopPropagation();
    const r = view.current!.getBoundingClientRect();
    const sx = e.clientX;
    const sy = e.clientY;
    const start = placed.find((p) => p.id === id)!;
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / r.width;
      const dy = (ev.clientY - sy) / r.height;
      setPlaced((ps) => ps.map((p) => (p.id !== id ? p : mode === 'move' ? { ...p, x: start.x + dx, y: start.y + dy } : { ...p, w: Math.max(0.05, start.w + dx) })));
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const save = async () => {
    const { PDFDocument } = await pdfLib();
    const doc = await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : { ignoreEncryption: true });
    const cache = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>();
    for (const p of placed) {
      const pg = doc.getPage(p.page - 1);
      const { width, height } = pg.getSize();
      if (!cache.has(p.url)) cache.set(p.url, await doc.embedPng(p.url));
      const w = p.w * width;
      const h = w * p.ratio;
      pg.drawImage(cache.get(p.url)!, { x: p.x * width, y: height - p.y * height - h, width: w, height: h });
    }
    const f = pdfFile(await doc.save(), `${d.file.name.replace(/\.pdf$/i, '')}-signed.pdf`);
    setOut(f);
    downloadBlob(f, f.name, f.type);
  };

  const ratioOf = () => (view.current ? view.current.height / view.current.width : 1.414);

  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => { setPlaced([]); void add(f); }} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {d && (
        <div className="grid gap-3 lg:grid-cols-[340px_1fr]">
          <div className="flex flex-col gap-3">
            <Panel label={tr ? 'İmza' : 'Signature'} bodyClassName="flex flex-col gap-3 p-3">
              <Toolbar>
                <Segmented id="ssrc" value={src} onChange={(v) => { setSrc(v); setSig(null); }} options={[{ value: 'draw', label: tr ? 'Çiz' : 'Draw' }, { value: 'type', label: tr ? 'Yaz' : 'Type' }, { value: 'image', label: tr ? 'Görsel' : 'Image' }]} />
                <ColorSwatch value={color} onChange={setColor} />
              </Toolbar>
              {src === 'draw' && (
                <>
                  <canvas ref={pad} className="aspect-[3/1] w-full touch-none rounded-md border border-dashed border-line-strong bg-white" />
                  <Button variant="ghost" className="self-start" onClick={clearPad}><Eraser size={13} /> {tr ? 'Temizle' : 'Clear'}</Button>
                </>
              )}
              {src === 'type' && (
                <>
                  <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tr ? 'Ad Soyad' : 'Full name'} />
                  <div className="flex flex-wrap gap-1">
                    {SCRIPT_FONTS.map((f, i) => (
                      <Button key={f} variant={i === font ? 'solid' : 'ghost'} onClick={() => setFont(i)} style={{ fontFamily: f }} className="text-sm">{typed || 'İmza'}</Button>
                    ))}
                  </div>
                </>
              )}
              {src === 'image' && (
                <label className="cursor-pointer text-xs text-muted hover:text-fg">
                  {tr ? 'Beyaz kâğıda atılmış imzanın fotoğrafını seç (arka plan otomatik silinir)' : 'Choose a photo of a signature on white paper (background removed)'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void fromImage(e.target.files[0])} />
                </label>
              )}
              {sig && <img src={sig.url} alt="" className="max-h-20 self-start rounded border border-line bg-white p-1" />}
              <Status tone={sig ? 'ok' : undefined} items={[sig ? (tr ? 'Sayfada yerleştirmek istediğin yere tıkla' : 'Click on the page where it should go') : tr ? 'Önce imza oluştur' : 'Create a signature first']} />
            </Panel>
            <Toolbar>
              <Button variant="accent" disabled={!placed.length} onClick={() => void save()}>{tr ? 'İmzalı PDF’i indir' : 'Download signed PDF'}</Button>
              {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-sign' })} />}
            </Toolbar>
            <p className="text-2xs text-faint">{tr ? 'Bu, görsel bir imzadır; e-İmza (nitelikli elektronik imza) yerine geçmez.' : 'This is a visual signature, not a qualified electronic signature.'}</p>
          </div>
          <Panel
            label={`${tr ? 'Sayfa' : 'Page'} ${page} / ${d.pages}`}
            actions={<><IconButton label="‹" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={14} /></IconButton><IconButton label="›" disabled={page >= d.pages} onClick={() => setPage(page + 1)}><ChevronRight size={14} /></IconButton></>}
            bodyClassName="grid place-items-center overflow-auto p-3"
          >
            <div ref={stage} className="relative" onClick={place}>
              <canvas ref={view} className={sig ? 'cursor-copy shadow' : 'shadow'} />
              {placed.filter((p) => p.page === page).map((p) => (
                <div key={p.id} onPointerDown={drag(p.id, 'move')} className="group absolute cursor-move outline-dashed outline-1 outline-accent/60" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${((p.w * p.ratio) / ratioOf()) * 100}%` }}>
                  <img src={p.url} alt="" className="pointer-events-none h-full w-full" />
                  <button type="button" aria-label={tr ? 'Kaldır' : 'Remove'} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setPlaced((ps) => ps.filter((x) => x.id !== p.id)); }} className="absolute -right-2 -top-2 hidden size-4 place-items-center rounded-full bg-err text-white group-hover:grid"><X size={10} /></button>
                  <span onPointerDown={drag(p.id, 'size')} className="absolute -bottom-1 -right-1 size-2.5 cursor-nwse-resize rounded-sm bg-accent" />
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}
