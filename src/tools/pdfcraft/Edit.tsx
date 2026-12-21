import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, Eraser, Highlighter, ImagePlus, MousePointer2, PenLine, Redo2, Square, Trash2, Type, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useI18n } from '@/lib/i18n';
import { saveFile } from '@/lib/jobs';
import { embedFonts, pdfLib, renderPage } from '@/lib/pdf';
import { PageThumb, PasswordPrompt, PdfDrop, usePdfs } from '@/design/pdf-ui';
import { Sep, ToolBtn } from '@/design/craft';
import { cx, Status } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

/** Annotations in PDF points (origin top-left of the page, y down; flipped when written). */
type Ann =
  | { id: number; page: number; kind: 'text'; x: number; y: number; text: string; size: number; color: string }
  | { id: number; page: number; kind: 'rect' | 'highlight' | 'whiteout'; x: number; y: number; w: number; h: number; color: string }
  | { id: number; page: number; kind: 'ink'; pts: [number, number][]; color: string; width: number }
  | { id: number; page: number; kind: 'arrow'; x: number; y: number; x2: number; y2: number; color: string; width: number }
  | { id: number; page: number; kind: 'image'; x: number; y: number; w: number; h: number; src: string };

type Tool = 'select' | 'text' | 'highlight' | 'ink' | 'rect' | 'arrow' | 'whiteout' | 'image';
let seq = 1;

const hex = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

export default function PdfEdit({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, error, locked, open } = usePdfs(input);
  const file = list[0];
  const doc: PDFDocumentProxy | undefined = file?.doc;
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.25);
  const [tool, setTool] = useState<Tool>('select');
  const [color, setColor] = useState('#e11d48');
  const [anns, setAnns] = useState<Ann[]>([]);
  const [undo, setUndo] = useState<Ann[][]>([]);
  const [redo, setRedo] = useState<Ann[][]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [draft, setDraft] = useState<Ann | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const pendingImage = useRef<string | null>(null);

  useEffect(() => {
    setAnns([]);
    setPage(1);
  }, [file?.file]);
  useEffect(() => {
    if (!doc || !canvas.current) return;
    let cancel = false;
    void renderPage(doc, page, scale * devicePixelRatio, canvas.current).then(() => {
      if (cancel || !canvas.current) return;
      const w = canvas.current.width / devicePixelRatio;
      const h = canvas.current.height / devicePixelRatio;
      canvas.current.style.width = `${w}px`;
      canvas.current.style.height = `${h}px`;
      setSize({ w, h });
    });
    return () => {
      cancel = true;
    };
  }, [doc, page, scale]);

  const change = (next: Ann[]) => {
    setUndo((u) => [...u.slice(-99), anns]);
    setRedo([]);
    setAnns(next);
  };
  const pt = (e: React.PointerEvent) => {
    const r = overlay.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale] as [number, number];
  };

  const down = (e: React.PointerEvent) => {
    if (!doc) return;
    const [x, y] = pt(e);
    if (tool === 'select') return;
    (e.target as Element).setPointerCapture(e.pointerId);
    if (tool === 'text') {
      const text = prompt(tr ? 'Metin' : 'Text');
      if (text) change([...anns, { id: seq++, page, kind: 'text', x, y, text, size: 14, color }]);
      return;
    }
    if (tool === 'image' && pendingImage.current) {
      const src = pendingImage.current;
      const img = new Image();
      img.onload = () => {
        const w = Math.min(200, img.width);
        change([...anns, { id: seq++, page, kind: 'image', x, y, w, h: (w * img.height) / img.width, src }]);
        setTool('select');
      };
      img.src = src;
      return;
    }
    if (tool === 'ink') setDraft({ id: seq++, page, kind: 'ink', pts: [[x, y]], color, width: 2 });
    else if (tool === 'arrow') setDraft({ id: seq++, page, kind: 'arrow', x, y, x2: x, y2: y, color, width: 2 });
    else setDraft({ id: seq++, page, kind: tool as 'rect' | 'highlight' | 'whiteout', x, y, w: 0, h: 0, color: tool === 'highlight' ? '#facc15' : tool === 'whiteout' ? '#ffffff' : color });
  };
  const moveP = (e: React.PointerEvent) => {
    if (!draft) return;
    const [x, y] = pt(e);
    if (draft.kind === 'ink') setDraft({ ...draft, pts: [...draft.pts, [x, y]] });
    else if (draft.kind === 'arrow') setDraft({ ...draft, x2: x, y2: y });
    else if ('w' in draft) setDraft({ ...draft, w: x - draft.x, h: y - draft.y });
  };
  const up = () => {
    if (!draft) return;
    let d = draft;
    if ('w' in d && d.kind !== 'image') d = { ...d, x: Math.min(d.x, d.x + d.w), y: Math.min(d.y, d.y + d.h), w: Math.abs(d.w), h: Math.abs(d.h) };
    if (!('w' in d) || d.w > 2) change([...anns, d]);
    setDraft(null);
  };

  const exportPdf = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument, rgb } = await pdfLib();
      const out = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
      const fonts = await embedFonts(out);
      for (const a of anns) {
        const pg = out.getPage(a.page - 1);
        const H = pg.getHeight();
        if (a.kind === 'text') pg.drawText(a.text, { x: a.x, y: H - a.y - a.size, size: a.size, font: fonts.regular, color: rgb(...hex(a.color)) });
        else if (a.kind === 'rect') pg.drawRectangle({ x: a.x, y: H - a.y - a.h, width: a.w, height: a.h, borderColor: rgb(...hex(a.color)), borderWidth: 1.5 });
        else if (a.kind === 'highlight') pg.drawRectangle({ x: a.x, y: H - a.y - a.h, width: a.w, height: a.h, color: rgb(...hex(a.color)), opacity: 0.35 });
        else if (a.kind === 'whiteout') pg.drawRectangle({ x: a.x, y: H - a.y - a.h, width: a.w, height: a.h, color: rgb(1, 1, 1) });
        else if (a.kind === 'ink') {
          for (let i = 1; i < a.pts.length; i++)
            pg.drawLine({ start: { x: a.pts[i - 1][0], y: H - a.pts[i - 1][1] }, end: { x: a.pts[i][0], y: H - a.pts[i][1] }, thickness: a.width, color: rgb(...hex(a.color)) });
        } else if (a.kind === 'arrow') {
          const c = rgb(...hex(a.color));
          pg.drawLine({ start: { x: a.x, y: H - a.y }, end: { x: a.x2, y: H - a.y2 }, thickness: a.width, color: c });
          const ang = Math.atan2(a.y2 - a.y, a.x2 - a.x);
          for (const s of [-1, 1]) {
            const t = ang + Math.PI - s * 0.45;
            pg.drawLine({ start: { x: a.x2, y: H - a.y2 }, end: { x: a.x2 + 10 * Math.cos(t), y: H - (a.y2 + 10 * Math.sin(t)) }, thickness: a.width, color: c });
          }
        } else if (a.kind === 'image') {
          const bytes = Uint8Array.from(atob(a.src.split(',')[1]), (ch) => ch.charCodeAt(0));
          const img = a.src.startsWith('data:image/png') ? await out.embedPng(bytes) : await out.embedJpg(bytes);
          pg.drawImage(img, { x: a.x, y: H - a.y - a.h, width: a.w, height: a.h });
        }
      }
      const bytes = await out.save();
      await saveFile(new Blob([bytes as BlobPart], { type: 'application/pdf' }), file.file.name.replace(/\.pdf$/i, '') + (tr ? ' (düzenlendi).pdf' : ' (edited).pdf'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null) change(anns.filter((a) => a.id !== sel));
      if (e.ctrlKey && e.key.toLowerCase() === 'z' && undo.length) (setRedo((r) => [...r, anns]), setAnns(undo.at(-1)!), setUndo((u) => u.slice(0, -1)));
      if (e.ctrlKey && e.key.toLowerCase() === 'y' && redo.length) (setUndo((u) => [...u, anns]), setAnns(redo.at(-1)!), setRedo((r) => r.slice(0, -1)));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  if (!file)
    return (
      <div className="flex flex-col gap-3">
        <PdfDrop onFiles={add} hint={tr ? 'Düzenlemek için bir PDF bırakın: yazı, vurgu, çizim, şekil, görsel ekleyin' : 'Drop a PDF to edit: add text, highlights, drawings, shapes and images'} />
        <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
        {error && <p className="text-2xs text-err">{error}</p>}
      </div>
    );

  const tools: [Tool, typeof Type, string][] = [
    ['select', MousePointer2, tr ? 'Seç' : 'Select'],
    ['text', Type, tr ? 'Metin' : 'Text'],
    ['highlight', Highlighter, tr ? 'Vurgula' : 'Highlight'],
    ['ink', PenLine, tr ? 'Kalem' : 'Pen'],
    ['rect', Square, tr ? 'Dikdörtgen' : 'Rectangle'],
    ['arrow', ArrowUpRight, tr ? 'Ok' : 'Arrow'],
    ['whiteout', Eraser, tr ? 'Beyazla kapat' : 'White-out'],
  ];
  const render = (a: Ann, ghost = false) => {
    const s = scale;
    const common = { onPointerDown: (e: React.PointerEvent) => tool === 'select' && (e.stopPropagation(), setSel(a.id)), className: cx(tool === 'select' && 'cursor-move', sel === a.id && !ghost && 'outline outline-1 outline-accent') };
    switch (a.kind) {
      case 'text':
        return <text key={a.id} x={a.x * s} y={(a.y + a.size) * s} fontSize={a.size * s} fill={a.color} {...common}>{a.text}</text>;
      case 'rect':
        return <rect key={a.id} x={a.x * s} y={a.y * s} width={Math.abs(a.w) * s} height={Math.abs(a.h) * s} fill="none" stroke={a.color} strokeWidth={1.5 * s} {...common} />;
      case 'highlight':
        return <rect key={a.id} x={a.x * s} y={a.y * s} width={Math.abs(a.w) * s} height={Math.abs(a.h) * s} fill={a.color} opacity={0.35} {...common} />;
      case 'whiteout':
        return <rect key={a.id} x={a.x * s} y={a.y * s} width={Math.abs(a.w) * s} height={Math.abs(a.h) * s} fill="#fff" stroke="#ddd" strokeDasharray="3 2" {...common} />;
      case 'ink':
        return <polyline key={a.id} points={a.pts.map(([x, y]) => `${x * s},${y * s}`).join(' ')} fill="none" stroke={a.color} strokeWidth={a.width * s} strokeLinecap="round" strokeLinejoin="round" {...common} />;
      case 'arrow':
        return <line key={a.id} x1={a.x * s} y1={a.y * s} x2={a.x2 * s} y2={a.y2 * s} stroke={a.color} strokeWidth={a.width * s} markerEnd="url(#arr)" style={{ color: a.color }} {...common} />;
      case 'image':
        return <image key={a.id} href={a.src} x={a.x * s} y={a.y * s} width={a.w * s} height={a.h * s} {...common} />;
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-line bg-sunken p-1">
        {tools.map(([id, Icon, label]) => (
          <ToolBtn key={id} label={label} active={tool === id} onClick={() => setTool(id)}>
            <Icon size={15} />
          </ToolBtn>
        ))}
        <ToolBtn
          label={tr ? 'Görsel / imza ekle' : 'Add image / signature'}
          active={tool === 'image'}
          onClick={() => {
            const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg' });
            i.onchange = () => {
              const f = i.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => {
                pendingImage.current = String(r.result);
                setTool('image');
              };
              r.readAsDataURL(f);
            };
            i.click();
          }}
        >
          <ImagePlus size={15} />
        </ToolBtn>
        <label className="ml-1 size-6 cursor-pointer overflow-hidden rounded-full border border-line" title={tr ? 'Renk' : 'Colour'} style={{ background: color }}>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="sr-only" />
        </label>
        <Sep />
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} disabled={!undo.length} onClick={() => {
            setRedo((r) => [...r, anns]);
            setAnns(undo.at(-1)!);
            setUndo((u) => u.slice(0, -1));
          }}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} disabled={!redo.length} onClick={() => {
            setUndo((u) => [...u, anns]);
            setAnns(redo.at(-1)!);
            setRedo((r) => r.slice(0, -1));
          }}>
          <Redo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Seçileni sil' : 'Delete selected'} disabled={sel == null} onClick={() => change(anns.filter((a) => a.id !== sel))}>
          <Trash2 size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Uzaklaş' : 'Zoom out'} onClick={() => setScale((s) => Math.max(0.5, s - 0.25))}>
          <ZoomOut size={15} />
        </ToolBtn>
        <span className="w-10 text-center font-mono text-2xs text-muted">{Math.round(scale * 100)}%</span>
        <ToolBtn label={tr ? 'Yakınlaş' : 'Zoom in'} onClick={() => setScale((s) => Math.min(3, s + 0.25))}>
          <ZoomIn size={15} />
        </ToolBtn>
        <button
          type="button"
          disabled={busy}
          onClick={() => void exportPdf()}
          className="ml-auto flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg disabled:opacity-50"
        >
          <Download size={14} /> {busy ? '…' : tr ? 'PDF olarak kaydet' : 'Save PDF'}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex w-28 shrink-0 flex-col gap-2 overflow-auto">
          {Array.from({ length: doc!.numPages }, (_, i) => (
            <button key={i} type="button" onClick={() => setPage(i + 1)} className={cx('rounded-md border p-1', page === i + 1 ? 'border-accent' : 'border-line hover:border-line-strong')}>
              <PageThumb doc={doc!} page={i + 1} width={96} />
              <span className="font-mono text-2xs text-faint">{i + 1}</span>
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-auto rounded-lg bg-sunken p-4">
          <div className="relative mx-auto w-fit shadow-[0_2px_16px_rgba(0,0,0,.35)]">
            <canvas ref={canvas} className="block bg-white" />
            <svg
              ref={overlay}
              width={size.w}
              height={size.h}
              className={cx('absolute inset-0', tool !== 'select' && 'cursor-crosshair')}
              onPointerDown={(e) => {
                setSel(null);
                down(e);
              }}
              onPointerMove={moveP}
              onPointerUp={up}
            >
              <defs>
                <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
                </marker>
              </defs>
              {anns.filter((a) => a.page === page).map((a) => render(a))}
              {draft && render(draft, true)}
            </svg>
          </div>
        </div>
      </div>
      <Status items={[file.file.name, `${page} / ${doc!.numPages}`, `${anns.length} ${tr ? 'ek' : 'edits'}`, tr ? 'Seç aracıyla bir öğeye tıklayıp Delete ile silin' : 'Select an item and press Delete to remove it']} />
    </div>
  );
}
