import { useEffect, useRef, useState } from 'react';
import { useSearch } from 'wouter';
import { ArrowUpRight, Camera, ClipboardCopy, Crop, Grid2x2, Hash, Highlighter, Redo2, Square, Type, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, cx, downloadBlob, DropZone, IconButton, Panel, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox } from '@/design/native-ui';
import { useImage } from '@/design/useImage';
import { canvasOf } from '@/lib/image';
import { nblob } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

type ToolKind = 'arrow' | 'rect' | 'mark' | 'text' | 'step' | 'blur' | 'crop';
interface Shape { kind: ToolKind; x: number; y: number; x2: number; y2: number; color: string; width: number; text?: string; n?: number }

const TOOLS: { k: ToolKind; icon: typeof Square; tr: string; en: string }[] = [
  { k: 'arrow', icon: ArrowUpRight, tr: 'Ok', en: 'Arrow' },
  { k: 'rect', icon: Square, tr: 'Kutu', en: 'Box' },
  { k: 'mark', icon: Highlighter, tr: 'Fosforlu', en: 'Highlight' },
  { k: 'text', icon: Type, tr: 'Yazı', en: 'Text' },
  { k: 'step', icon: Hash, tr: 'Adım no', en: 'Step' },
  { k: 'blur', icon: Grid2x2, tr: 'Gizle', en: 'Pixelate' },
  { k: 'crop', icon: Crop, tr: 'Kırp', en: 'Crop' },
];

function draw(ctx: CanvasRenderingContext2D, base: CanvasImageSource, s: Shape) {
  const { x, y, x2, y2 } = s;
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.lineCap = ctx.lineJoin = 'round';
  if (s.kind === 'rect') ctx.strokeRect(Math.min(x, x2), Math.min(y, y2), Math.abs(x2 - x), Math.abs(y2 - y));
  else if (s.kind === 'mark') {
    ctx.globalAlpha = 0.35;
    ctx.fillRect(Math.min(x, x2), Math.min(y, y2), Math.abs(x2 - x), Math.abs(y2 - y));
  } else if (s.kind === 'arrow') {
    const a = Math.atan2(y2 - y, x2 - x);
    const head = Math.max(12, s.width * 4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2 - Math.cos(a) * head * 0.6, y2 - Math.sin(a) * head * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
    ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'text' && s.text) {
    const fs = s.width * 7;
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    ctx.lineWidth = fs / 6;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(s.text, x, y);
    ctx.fillText(s.text, x, y);
  } else if (s.kind === 'step') {
    const r = s.width * 4 + 8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${r * 1.1}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(s.n), x, y + 1);
  } else if (s.kind === 'blur') {
    const rx = Math.min(x, x2);
    const ry = Math.min(y, y2);
    const w = Math.abs(x2 - x);
    const h = Math.abs(y2 - y);
    if (w > 2 && h > 2) {
      const block = Math.max(8, Math.round(Math.min(w, h) / 6));
      const [t, tctx] = canvasOf(Math.max(1, w / block), Math.max(1, h / block));
      tctx.drawImage(base, rx, ry, w, h, 0, 0, t.width, t.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(t, rx, ry, w, h);
    }
  }
  ctx.restore();
}

export default function Screenshot({ input }: ToolProps) {
  const search = useSearch();
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [redo, setRedo] = useState<Shape[]>([]);
  const [tool, setTool] = useState<ToolKind>('arrow');
  const [color, setColor] = useState('#e5484d');
  const [width, setWidth] = useState(4);
  const [crop, setCrop] = useState<Shape | null>(null);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [out, setOut] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const [k, setK] = useState(1);

  const capture = async () => {
    setError(null);
    try {
      const b = await nblob('screenshot');
      await load(new File([b], `screenshot-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`, { type: 'image/png' }));
      setShapes([]);
      setCrop(null);
    } catch (e) {
      setError(e);
    }
  };

  // Opened by the global hotkey: the capture is waiting on the server.
  useEffect(() => {
    if (new URLSearchParams(search).get('hotkey')) void capture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const render = (list: Shape[], withCrop: boolean) => {
    const W = img!.bmp.width;
    const H = img!.bmp.height;
    const [c, ctx] = canvasOf(W, H);
    ctx.drawImage(img!.bmp, 0, 0);
    const [orig] = canvasOf(W, H);
    orig.getContext('2d')!.drawImage(img!.bmp, 0, 0);
    for (const s of list) draw(ctx, orig, s);
    if (!withCrop || !crop) return c;
    const cx0 = Math.min(crop.x, crop.x2);
    const cy0 = Math.min(crop.y, crop.y2);
    const [cc, cctx] = canvasOf(Math.abs(crop.x2 - crop.x), Math.abs(crop.y2 - crop.y));
    cctx.drawImage(c, cx0, cy0, cc.width, cc.height, 0, 0, cc.width, cc.height);
    return cc;
  };

  useEffect(() => {
    if (!img || !view.current) return;
    const c = render(draft && draft.kind !== 'crop' ? [...shapes, draft] : shapes, false);
    const v = view.current;
    const kk = Math.min(1, (v.parentElement!.clientWidth - 24) / c.width, 680 / c.height);
    v.width = c.width * kk;
    v.height = c.height * kk;
    const ctx = v.getContext('2d')!;
    ctx.drawImage(c, 0, 0, v.width, v.height);
    const cr = draft?.kind === 'crop' ? draft : crop;
    if (cr) {
      ctx.fillStyle = 'rgb(0 0 0 / 0.5)';
      const x0 = Math.min(cr.x, cr.x2) * kk;
      const y0 = Math.min(cr.y, cr.y2) * kk;
      const w = Math.abs(cr.x2 - cr.x) * kk;
      const h = Math.abs(cr.y2 - cr.y) * kk;
      ctx.fillRect(0, 0, v.width, y0);
      ctx.fillRect(0, y0 + h, v.width, v.height - y0 - h);
      ctx.fillRect(0, y0, x0, h);
      ctx.fillRect(x0 + w, y0, v.width - x0 - w, h);
      ctx.strokeStyle = '#fff';
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(x0, y0, w, h);
    }
    setK(kk);
    setOut(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, shapes, draft, crop]);

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const sx = (e.clientX - r.left) / k;
    const sy = (e.clientY - r.top) / k;
    if (tool === 'text') {
      const text = prompt(tr ? 'Yazı' : 'Text');
      if (text) setShapes((s) => [...s, { kind: 'text', x: sx, y: sy, x2: sx, y2: sy, color, width, text }]);
      return;
    }
    if (tool === 'step') {
      const n = shapes.filter((s) => s.kind === 'step').length + 1;
      setShapes((s) => [...s, { kind: 'step', x: sx, y: sy, x2: sx, y2: sy, color, width, n }]);
      return;
    }
    let cur: Shape = { kind: tool, x: sx, y: sy, x2: sx, y2: sy, color, width: tool === 'mark' ? 1 : width };
    const mv = (ev: PointerEvent) => {
      cur = { ...cur, x2: (ev.clientX - r.left) / k, y2: (ev.clientY - r.top) / k };
      setDraft(cur);
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      setDraft(null);
      if (Math.hypot(cur.x2 - cur.x, cur.y2 - cur.y) < 4) return;
      if (cur.kind === 'crop') setCrop(cur);
      else {
        setShapes((s) => [...s, cur]);
        setRedo([]);
      }
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === 'z') {
        e.preventDefault();
        setShapes((s) => {
          if (!s.length) return s;
          setRedo((r) => [...r, s[s.length - 1]]);
          return s.slice(0, -1);
        });
      } else if (e.key === 'y') {
        e.preventDefault();
        setRedo((r) => {
          if (!r.length) return r;
          setShapes((s) => [...s, r[r.length - 1]]);
          return r.slice(0, -1);
        });
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const blob = () => new Promise<Blob>((res) => render(shapes, true).toBlob((b) => res(b!), 'image/png'));
  const save = async () => {
    const f = new File([await blob()], img!.file.name.replace(/\.\w+$/, '') + '-annotated.png', { type: 'image/png' });
    setOut(f);
    downloadBlob(f, f.name, f.type);
  };

  return (
    <ToolBody>
      <Toolbar>
        <Button variant="accent" onClick={() => void capture()}><Camera size={13} /> {tr ? 'Ekran görüntüsü al' : 'Capture screen'}</Button>
        <Status items={[tr ? 'Kısayol: Ctrl+Shift+S (uygulama çalışırken) · veya görsel yapıştır' : 'Hotkey: Ctrl+Shift+S (while the app runs) · or paste an image']} />
      </Toolbar>
      <NativeErrorBox error={error} />
      {!img && <DropZone accept="image/*" onFiles={(f) => void load(f[0])} className="py-10" />}
      {img && (
        <>
          <Toolbar>
            {TOOLS.map((t) => (
              <Button key={t.k} variant={tool === t.k ? 'solid' : 'ghost'} onClick={() => setTool(t.k)} aria-pressed={tool === t.k}>
                <t.icon size={13} /> {tr ? t.tr : t.en}
              </Button>
            ))}
            <ColorSwatch value={color} onChange={setColor} />
            <div className="flex gap-0.5">
              {[2, 4, 7].map((w) => (
                <button key={w} type="button" aria-label={`${w}px`} onClick={() => setWidth(w)} className={cx('grid size-7 place-items-center rounded', width === w ? 'bg-surface-2' : 'hover:bg-surface-2/60')}>
                  <span className="rounded-full bg-fg" style={{ width: w + 2, height: w + 2 }} />
                </button>
              ))}
            </div>
            <IconButton label={tr ? 'Geri al (Ctrl+Z)' : 'Undo (Ctrl+Z)'} disabled={!shapes.length} onClick={() => { setRedo((r) => [...r, shapes.at(-1)!]); setShapes((s) => s.slice(0, -1)); }}><Undo2 size={14} /></IconButton>
            <IconButton label={tr ? 'Yinele (Ctrl+Y)' : 'Redo (Ctrl+Y)'} disabled={!redo.length} onClick={() => { setShapes((s) => [...s, redo.at(-1)!]); setRedo((r) => r.slice(0, -1)); }}><Redo2 size={14} /></IconButton>
            {crop && <Button variant="ghost" onClick={() => setCrop(null)}>{tr ? 'Kırpmayı kaldır' : 'Clear crop'}</Button>}
          </Toolbar>
          <Panel bodyClassName="grid place-items-center overflow-auto p-3">
            <canvas ref={view} onPointerDown={down} className="cursor-crosshair touch-none shadow-lg" />
          </Panel>
          <Toolbar>
            <Button variant="accent" onClick={() => void save()}>PNG</Button>
            <Button onClick={() => void navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })])}><ClipboardCopy size={13} /> {tr ? 'Panoya kopyala' : 'Copy'}</Button>
            {out && <SendTo payload={() => ({ type: 'image', files: [out], from: 'screenshot' })} />}
          </Toolbar>
        </>
      )}
    </ToolBody>
  );
}
