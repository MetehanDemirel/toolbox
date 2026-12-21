import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brush,
  Circle,
  Copy,
  Crop,
  Droplet,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Hand,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  MousePointer2,
  PaintBucket,
  Pipette,
  Plus,
  Redo2,
  RotateCw,
  Scissors,
  Sparkles,
  Square,
  SquareDashed,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { saveFile } from '@/lib/jobs';
import { allow, consent, loadPipeline } from '@/lib/ai';
import { startJob } from '@/lib/jobs';
import { CraftApp, MenuBar, Sep, ToolBtn, type Menu } from '@/design/craft';
import { Button, cx, Input, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

/* ── model ─────────────────────────────────────────────────── */

interface Adjust {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  blur: number;
  grayscale: number;
  sepia: number;
  invert: number;
}
const NO_ADJ: Adjust = { brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0 };
interface BaseLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blend: GlobalCompositeOperation;
  x: number;
  y: number;
  adj: Adjust;
}
interface RasterLayer extends BaseLayer {
  type: 'raster';
  /** PNG data URL (kept in sync with the live canvas after each edit) */
  src: string;
}
interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  font: string;
  size: number;
  color: string;
  bold: boolean;
  shadow: boolean;
}
type Layer = RasterLayer | TextLayer;
export interface PhotoDoc {
  w: number;
  h: number;
  layers: Layer[];
  active: string;
}

let lid = 0;
const newId = () => `L${Date.now().toString(36)}${lid++}`;
const base = (name: string): BaseLayer => ({ id: newId(), name, visible: true, opacity: 1, blend: 'source-over', x: 0, y: 0, adj: { ...NO_ADJ } });
const blankRaster = (w: number, h: number, fill?: string) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  if (fill) {
    const x = c.getContext('2d')!;
    x.fillStyle = fill;
    x.fillRect(0, 0, w, h);
  }
  return c.toDataURL('image/png');
};
const newDoc = (w: number, h: number, fill = '#ffffff'): PhotoDoc => {
  const bg: RasterLayer = { ...base('Arka plan'), type: 'raster', src: blankRaster(w, h, fill) };
  return { w, h, layers: [bg], active: bg.id };
};
const filterOf = (a: Adjust) =>
  `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) hue-rotate(${a.hue}deg) blur(${a.blur}px) grayscale(${a.grayscale}%) sepia(${a.sepia}%) invert(${a.invert}%)`;

const TEMPLATES = [
  { id: 'blank', name: { tr: 'Boş tuval 1920×1080', en: 'Blank 1920×1080' }, make: () => newDoc(1920, 1080) },
  { id: 'square', name: { tr: 'Kare gönderi 1080×1080', en: 'Square post 1080×1080' }, make: () => newDoc(1080, 1080) },
  { id: 'story', name: { tr: 'Hikâye 1080×1920', en: 'Story 1080×1920' }, make: () => newDoc(1080, 1920) },
  { id: 'a4', name: { tr: 'A4 baskı (300 dpi)', en: 'A4 print (300 dpi)' }, make: () => newDoc(2480, 3508) },
  { id: 'transparent', name: { tr: 'Saydam 1024×1024', en: 'Transparent 1024×1024' }, make: () => newDoc(1024, 1024, '') },
];

const readDataUrl = (f: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f); });
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

async function importFile(f: File): Promise<{ title: string; doc: PhotoDoc } | null> {
  if (!f.type.startsWith('image/')) return null;
  const src = await readDataUrl(f);
  const img = await loadImg(src);
  const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
  c.getContext('2d')!.drawImage(img, 0, 0);
  const layer: RasterLayer = { ...base(f.name.replace(/\.[^.]+$/, '')), type: 'raster', src: c.toDataURL('image/png') };
  return { title: f.name.replace(/\.[^.]+$/, ''), doc: { w: c.width, h: c.height, layers: [layer], active: layer.id } };
}

export default function PhotoCraft({ input }: ToolProps) {
  const incoming = useMemo(() => input?.files, [input]);
  return (
    <ToolBody>
      <CraftApp<PhotoDoc> app="photocraft" icon={<ImageIcon size={16} />} name="PhotoCraft" templates={TEMPLATES} accept="image/*" importFile={importFile} incoming={incoming}>
        {({ doc, setDoc, title }) => <PhotoEditor doc={doc} setDoc={setDoc} title={title} />}
      </CraftApp>
    </ToolBody>
  );
}

/* ── editor ────────────────────────────────────────────────── */

type Tool = 'move' | 'brush' | 'eraser' | 'fill' | 'select' | 'text' | 'rect' | 'ellipse' | 'picker' | 'pan';
interface Sel {
  x: number;
  y: number;
  w: number;
  h: number;
}

function PhotoEditor({ doc, setDoc, title }: { doc: PhotoDoc; setDoc: (d: PhotoDoc | ((p: PhotoDoc) => PhotoDoc)) => void; title: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [tool, setTool] = useState<Tool>('brush');
  const [color, setColor] = useState('#e11d48');
  const [brush, setBrush] = useState(16);
  const [hardness, setHardness] = useState(0.8);
  const [zoom, setZoom] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [sel, setSel] = useState<Sel | null>(null);
  const [past, setPast] = useState<PhotoDoc[]>([]);
  const [future, setFuture] = useState<PhotoDoc[]>([]);
  const [busy, setBusy] = useState('');
  const view = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  /** live pixel canvases per raster layer, created from src on demand */
  const live = useRef(new Map<string, { src: string; c: HTMLCanvasElement }>());
  const [, bump] = useState(0);
  const stroke = useRef<{ last: [number, number]; start: [number, number]; snap?: ImageData; moved?: { x: number; y: number } } | null>(null);

  const active = doc.layers.find((l) => l.id === doc.active) ?? doc.layers[doc.layers.length - 1];
  const commit = (next: PhotoDoc) => {
    setPast((p) => [...p.slice(-40), doc]);
    setFuture([]);
    setDoc(next);
  };
  const patchLayer = (id: string, p: Partial<Layer>, record = true) => {
    const next = { ...doc, layers: doc.layers.map((l) => (l.id === id ? ({ ...l, ...p } as Layer) : l)) };
    if (record) commit(next);
    else setDoc(next);
  };

  // canvas for a raster layer (reloaded when its src changes, e.g. on undo)
  const canvasFor = useCallback((l: RasterLayer) => {
    const hit = live.current.get(l.id);
    if (hit && hit.src === l.src) return hit.c;
    const c = hit?.c ?? document.createElement('canvas');
    const entry = { src: l.src, c };
    live.current.set(l.id, entry);
    void loadImg(l.src).then((img) => {
      if (live.current.get(l.id) !== entry) return;
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d')!.drawImage(img, 0, 0);
      bump((n) => n + 1);
    });
    return c;
  }, []);

  const drawLayer = (ctx: CanvasRenderingContext2D, l: Layer) => {
    ctx.save();
    ctx.globalAlpha = l.opacity;
    ctx.globalCompositeOperation = l.blend;
    ctx.filter = filterOf(l.adj);
    if (l.type === 'raster') ctx.drawImage(canvasFor(l), l.x, l.y);
    else {
      ctx.font = `${l.bold ? 'bold ' : ''}${l.size}px ${l.font}`;
      ctx.fillStyle = l.color;
      ctx.textBaseline = 'top';
      if (l.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,.5)';
        ctx.shadowBlur = l.size / 8;
        ctx.shadowOffsetY = l.size / 20;
      }
      l.text.split('\n').forEach((line, i) => ctx.fillText(line, l.x, l.y + i * l.size * 1.2));
    }
    ctx.restore();
  };
  const composite = (target?: HTMLCanvasElement) => {
    const c = target ?? Object.assign(document.createElement('canvas'), { width: doc.w, height: doc.h });
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const l of doc.layers) if (l.visible) drawLayer(ctx, l);
    return c;
  };

  // fit to the view the first time
  const scale = zoom || (wrap.current ? Math.min(1, (wrap.current.clientWidth - 40) / doc.w, (wrap.current.clientHeight - 40) / doc.h) : 0.5);
  useEffect(() => {
    if (!view.current) return;
    view.current.width = doc.w;
    view.current.height = doc.h;
    composite(view.current);
  });

  const toDoc = (e: React.PointerEvent): [number, number] => {
    const r = view.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * doc.w, ((e.clientY - r.top) / r.height) * doc.h];
  };
  const rasterCtx = () => (active.type === 'raster' ? canvasFor(active).getContext('2d')! : null);
  const finishRaster = () => {
    if (active.type !== 'raster') return;
    const src = canvasFor(active).toDataURL('image/png');
    live.current.set(active.id, { src, c: canvasFor(active) });
    patchLayer(active.id, { src });
  };

  const dab = (ctx: CanvasRenderingContext2D, a: [number, number], b: [number, number], erase: boolean) => {
    ctx.save();
    ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = brush;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = erase ? '#000' : color;
    ctx.shadowBlur = brush * (1 - hardness);
    if (sel) {
      ctx.beginPath();
      ctx.rect(sel.x - (active.x ?? 0), sel.y - (active.y ?? 0), sel.w, sel.h);
      ctx.clip();
    }
    ctx.beginPath();
    ctx.moveTo(a[0] - active.x, a[1] - active.y);
    ctx.lineTo(b[0] - active.x, b[1] - active.y);
    ctx.stroke();
    ctx.restore();
  };

  const flood = (ctx: CanvasRenderingContext2D, x0: number, y0: number) => {
    const { width: w, height: h } = ctx.canvas;
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const i0 = (Math.floor(y0) * w + Math.floor(x0)) * 4;
    if (i0 < 0 || i0 >= d.length) return;
    const target = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
    const n = parseInt(color.slice(1), 16);
    const fill = [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
    if (target.every((v, k) => v === fill[k])) return;
    const tol = 32;
    const match = (i: number) => Math.abs(d[i] - target[0]) <= tol && Math.abs(d[i + 1] - target[1]) <= tol && Math.abs(d[i + 2] - target[2]) <= tol && Math.abs(d[i + 3] - target[3]) <= tol;
    const stack = [[Math.floor(x0), Math.floor(y0)]];
    const seen = new Uint8Array(w * h);
    while (stack.length) {
      const [x, y] = stack.pop()!;
      let xl = x;
      while (xl >= 0 && !seen[y * w + xl] && match((y * w + xl) * 4)) xl--;
      for (let xx = xl + 1; xx < w && !seen[y * w + xx] && match((y * w + xx) * 4); xx++) {
        const i = (y * w + xx) * 4;
        seen[y * w + xx] = 1;
        d[i] = fill[0];
        d[i + 1] = fill[1];
        d[i + 2] = fill[2];
        d[i + 3] = fill[3];
        if (y > 0) stack.push([xx, y - 1]);
        if (y < h - 1) stack.push([xx, y + 1]);
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const down = (e: React.PointerEvent) => {
    const p = toDoc(e);
    (e.target as Element).setPointerCapture(e.pointerId);
    if (tool === 'pan' || e.button === 1) {
      stroke.current = { last: [e.clientX, e.clientY], start: p };
      return;
    }
    if (tool === 'picker') {
      const c = composite();
      const px = c.getContext('2d')!.getImageData(Math.floor(p[0]), Math.floor(p[1]), 1, 1).data;
      setColor(`#${[px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`);
      return;
    }
    if (tool === 'text') {
      const text = prompt(tr ? 'Metin' : 'Text', tr ? 'Merhaba' : 'Hello');
      if (!text) return;
      const l: TextLayer = { ...base(text.slice(0, 20)), type: 'text', text, font: 'Geist, Arial, sans-serif', size: Math.round(doc.w / 18), color, bold: true, shadow: false, x: p[0], y: p[1] };
      commit({ ...doc, layers: [...doc.layers, l], active: l.id });
      return;
    }
    stroke.current = { last: p, start: p, moved: { x: active.x, y: active.y } };
    const ctx = rasterCtx();
    if (ctx && (tool === 'rect' || tool === 'ellipse')) stroke.current.snap = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (tool === 'brush' || tool === 'eraser') ctx && dab(ctx, p, p, tool === 'eraser');
    if (tool === 'fill' && ctx) {
      flood(ctx, p[0] - active.x, p[1] - active.y);
      finishRaster();
      stroke.current = null;
    }
    if (tool === 'select') setSel({ x: p[0], y: p[1], w: 0, h: 0 });
    bump((n) => n + 1);
  };
  const move = (e: React.PointerEvent) => {
    const s = stroke.current;
    if (!s) return;
    if (tool === 'pan' || e.buttons === 4) {
      setPan((q) => ({ x: q.x + e.clientX - s.last[0], y: q.y + e.clientY - s.last[1] }));
      s.last = [e.clientX, e.clientY];
      return;
    }
    const p = toDoc(e);
    const ctx = rasterCtx();
    if ((tool === 'brush' || tool === 'eraser') && ctx) dab(ctx, s.last, p, tool === 'eraser');
    else if (tool === 'move') patchLayer(active.id, { x: Math.round(s.moved!.x + p[0] - s.start[0]), y: Math.round(s.moved!.y + p[1] - s.start[1]) }, false);
    else if (tool === 'select') setSel({ x: Math.min(s.start[0], p[0]), y: Math.min(s.start[1], p[1]), w: Math.abs(p[0] - s.start[0]), h: Math.abs(p[1] - s.start[1]) });
    else if ((tool === 'rect' || tool === 'ellipse') && ctx && s.snap) {
      ctx.putImageData(s.snap, 0, 0);
      ctx.save();
      ctx.fillStyle = color;
      const [x, y] = [Math.min(s.start[0], p[0]) - active.x, Math.min(s.start[1], p[1]) - active.y];
      const [w, h] = [Math.abs(p[0] - s.start[0]), Math.abs(p[1] - s.start[1])];
      if (tool === 'rect') ctx.fillRect(x, y, w, h);
      else {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    s.last = p;
    bump((n) => n + 1);
  };
  const up = () => {
    const s = stroke.current;
    stroke.current = null;
    if (!s) return;
    if (['brush', 'eraser', 'rect', 'ellipse'].includes(tool)) finishRaster();
    else if (tool === 'move') {
      // record one history step for the whole drag
      setPast((p) => [...p.slice(-40), { ...doc, layers: doc.layers.map((l) => (l.id === active.id ? { ...l, x: s.moved!.x, y: s.moved!.y } : l)) }]);
      setFuture([]);
    } else if (tool === 'select' && sel && (sel.w < 3 || sel.h < 3)) setSel(null);
  };

  const undo = () => {
    const prev = past.at(-1);
    if (!prev) return;
    setFuture((f) => [...f, doc]);
    setPast((p) => p.slice(0, -1));
    setDoc(prev);
  };
  const redo = () => {
    const next = future.at(-1);
    if (!next) return;
    setPast((p) => [...p, doc]);
    setFuture((f) => f.slice(0, -1));
    setDoc(next);
  };

  /* layer & image operations */
  const addLayer = (l: Layer) => commit({ ...doc, layers: [...doc.layers, l], active: l.id });
  const addRaster = () => addLayer({ ...base(`${tr ? 'Katman' : 'Layer'} ${doc.layers.length + 1}`), type: 'raster', src: blankRaster(doc.w, doc.h) });
  const importLayer = () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true });
    i.onchange = async () => {
      let next = doc;
      for (const f of [...(i.files ?? [])]) {
        const img = await loadImg(await readDataUrl(f));
        const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
        c.getContext('2d')!.drawImage(img, 0, 0);
        const l: RasterLayer = { ...base(f.name.replace(/\.[^.]+$/, '')), type: 'raster', src: c.toDataURL('image/png'), x: Math.round((doc.w - c.width) / 2), y: Math.round((doc.h - c.height) / 2) };
        next = { ...next, layers: [...next.layers, l], active: l.id };
      }
      commit(next);
    };
    i.click();
  };
  const duplicate = () => addLayer({ ...structuredClone(active), id: newId(), name: `${active.name} ${tr ? 'kopya' : 'copy'}` } as Layer);
  const removeLayer = () => doc.layers.length > 1 && commit({ ...doc, layers: doc.layers.filter((l) => l.id !== active.id), active: doc.layers.find((l) => l.id !== active.id)!.id });
  const moveLayer = (dir: 1 | -1) => {
    const i = doc.layers.findIndex((l) => l.id === active.id);
    const j = i + dir;
    if (j < 0 || j >= doc.layers.length) return;
    const ls = [...doc.layers];
    [ls[i], ls[j]] = [ls[j], ls[i]];
    commit({ ...doc, layers: ls });
  };
  const mergeDown = () => {
    const i = doc.layers.findIndex((l) => l.id === active.id);
    if (i < 1) return;
    const below = doc.layers[i - 1];
    const c = Object.assign(document.createElement('canvas'), { width: doc.w, height: doc.h });
    const ctx = c.getContext('2d')!;
    drawLayer(ctx, { ...below, opacity: 1, blend: 'source-over' } as Layer);
    drawLayer(ctx, active);
    const merged: RasterLayer = { ...base(below.name), type: 'raster', src: c.toDataURL('image/png'), opacity: below.opacity, blend: below.blend };
    const ls = doc.layers.filter((l) => l.id !== active.id).map((l) => (l.id === below.id ? merged : l));
    commit({ ...doc, layers: ls, active: merged.id });
  };
  /** Bake every layer into new pixels after a geometry change (rotate/flip/resize/crop). */
  const transformAll = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D, src: HTMLCanvasElement) => void) => {
    const layers = doc.layers.map((l) => {
      const src = Object.assign(document.createElement('canvas'), { width: doc.w, height: doc.h });
      drawLayer(src.getContext('2d')!, { ...l, opacity: 1, blend: 'source-over', adj: NO_ADJ } as Layer);
      const out = Object.assign(document.createElement('canvas'), { width: w, height: h });
      draw(out.getContext('2d')!, src);
      return { ...base(l.name), id: l.id, type: 'raster', src: out.toDataURL('image/png'), visible: l.visible, opacity: l.opacity, blend: l.blend, adj: l.adj } as RasterLayer;
    });
    live.current.clear();
    commit({ ...doc, w, h, layers });
    setSel(null);
  };
  const rotate = () => transformAll(doc.h, doc.w, (ctx, s) => (ctx.translate(doc.h, 0), ctx.rotate(Math.PI / 2), ctx.drawImage(s, 0, 0)));
  const flip = (hz: boolean) => transformAll(doc.w, doc.h, (ctx, s) => (hz ? (ctx.translate(doc.w, 0), ctx.scale(-1, 1)) : (ctx.translate(0, doc.h), ctx.scale(1, -1)), ctx.drawImage(s, 0, 0)));
  const crop = () => sel && transformAll(Math.round(sel.w), Math.round(sel.h), (ctx, s) => ctx.drawImage(s, -sel.x, -sel.y));
  const resize = () => {
    const w = Number(prompt(tr ? 'Yeni genişlik (px)' : 'New width (px)', String(doc.w)));
    if (!w) return;
    const h = Math.round((w * doc.h) / doc.w);
    transformAll(w, h, (ctx, s) => ((ctx.imageSmoothingQuality = 'high'), ctx.drawImage(s, 0, 0, w, h)));
  };
  const selToLayer = (cut: boolean) => {
    if (!sel || active.type !== 'raster') return;
    const src = canvasFor(active);
    const c = Object.assign(document.createElement('canvas'), { width: doc.w, height: doc.h });
    c.getContext('2d')!.drawImage(src, sel.x - active.x, sel.y - active.y, sel.w, sel.h, sel.x, sel.y, sel.w, sel.h);
    const l: RasterLayer = { ...base(tr ? 'Seçim' : 'Selection'), type: 'raster', src: c.toDataURL('image/png') };
    let layers = doc.layers;
    if (cut) {
      src.getContext('2d')!.clearRect(sel.x - active.x, sel.y - active.y, sel.w, sel.h);
      const s2 = src.toDataURL('image/png');
      live.current.set(active.id, { src: s2, c: src });
      layers = layers.map((x) => (x.id === active.id ? { ...x, src: s2 } : x));
    }
    commit({ ...doc, layers: [...layers, l], active: l.id });
  };
  const clearSel = () => {
    if (!sel || active.type !== 'raster') return;
    canvasFor(active).getContext('2d')!.clearRect(sel.x - active.x, sel.y - active.y, sel.w, sel.h);
    finishRaster();
  };
  const removeBg = async () => {
    if (active.type !== 'raster') return;
    if (!consent.get().includes('modnet')) {
      if (!confirm(tr ? 'Arka plan silme modeli (~25 MB) bir kez indirilecek. Devam edilsin mi?' : 'The background removal model (~25 MB) downloads once. Continue?')) return;
      allow('modnet');
    }
    setBusy(tr ? 'Arka plan siliniyor…' : 'Removing background…');
    const job = startJob(tr ? 'Arka plan silme' : 'Remove background');
    try {
      const pipe = await loadPipeline('modnet', (p) => job.update(p.total ? p.loaded / p.total : null, p.file));
      const res = (await pipe(canvasFor(active).toDataURL('image/png'))) as { toCanvas: () => HTMLCanvasElement }[];
      const out = res[0].toCanvas();
      const c = Object.assign(document.createElement('canvas'), { width: canvasFor(active).width, height: canvasFor(active).height });
      c.getContext('2d')!.drawImage(out, 0, 0, c.width, c.height);
      const l: RasterLayer = { ...base(`${active.name} (${tr ? 'dekupe' : 'cut-out'})`), type: 'raster', src: c.toDataURL('image/png'), x: active.x, y: active.y };
      commit({ ...doc, layers: doc.layers.map((x) => (x.id === active.id ? { ...x, visible: false } : x)).concat(l), active: l.id });
      job.done();
    } catch (e) {
      job.fail(e);
    } finally {
      setBusy('');
    }
  };
  const exportAs = async (type: 'image/png' | 'image/jpeg' | 'image/webp') => {
    const c = composite();
    if (type === 'image/jpeg') {
      const f = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
      const x = f.getContext('2d')!;
      x.fillStyle = '#fff';
      x.fillRect(0, 0, f.width, f.height);
      x.drawImage(c, 0, 0);
      return saveFile(await new Promise<Blob>((r) => f.toBlob((b) => r(b!), type, 0.92)), `${title}.jpg`);
    }
    await saveFile(await new Promise<Blob>((r) => c.toBlob((b) => r(b!), type, 0.92)), `${title}.${type === 'image/png' ? 'png' : 'webp'}`);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey && key === 'z') return e.preventDefault(), undo();
      if (e.ctrlKey && key === 'y') return e.preventDefault(), redo();
      if (e.ctrlKey && key === 'd') return e.preventDefault(), setSel(null);
      if (e.ctrlKey && key === 'j') return e.preventDefault(), sel ? selToLayer(false) : duplicate();
      if (key === 'delete') return clearSel();
      const map: Record<string, Tool> = { v: 'move', b: 'brush', e: 'eraser', g: 'fill', m: 'select', t: 'text', u: 'rect', i: 'picker', h: 'pan' };
      if (!e.ctrlKey && map[key]) setTool(map[key]);
      if (key === '[') setBrush((b) => Math.max(1, b - 4));
      if (key === ']') setBrush((b) => Math.min(400, b + 4));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const tools: [Tool, typeof Brush, string, string][] = [
    ['move', MousePointer2, tr ? 'Taşı' : 'Move', 'V'],
    ['select', SquareDashed, tr ? 'Dikdörtgen seçim' : 'Rectangle select', 'M'],
    ['brush', Brush, tr ? 'Fırça' : 'Brush', 'B'],
    ['eraser', Eraser, tr ? 'Silgi' : 'Eraser', 'E'],
    ['fill', PaintBucket, tr ? 'Boya kovası' : 'Paint bucket', 'G'],
    ['rect', Square, tr ? 'Dikdörtgen' : 'Rectangle', 'U'],
    ['ellipse', Circle, tr ? 'Elips' : 'Ellipse', ''],
    ['text', Type, tr ? 'Metin' : 'Text', 'T'],
    ['picker', Pipette, tr ? 'Renk seçici' : 'Eyedropper', 'I'],
    ['pan', Hand, tr ? 'Kaydır' : 'Pan', 'H'],
  ];
  const menus: Menu[] = [
    {
      label: tr ? 'Dosya' : 'File',
      items: [
        { label: tr ? 'PNG olarak kaydet' : 'Export PNG', run: () => void exportAs('image/png') },
        { label: tr ? 'JPG olarak kaydet' : 'Export JPG', run: () => void exportAs('image/jpeg') },
        { label: tr ? 'WebP olarak kaydet' : 'Export WebP', run: () => void exportAs('image/webp') },
        'sep',
        { label: tr ? 'Görseli katman olarak ekle' : 'Place image as layer', run: importLayer },
      ],
    },
    {
      label: tr ? 'Düzen' : 'Edit',
      items: [
        { label: tr ? 'Geri al' : 'Undo', keys: 'Ctrl Z', run: undo, disabled: !past.length },
        { label: tr ? 'Yinele' : 'Redo', keys: 'Ctrl Y', run: redo, disabled: !future.length },
        'sep',
        { label: tr ? 'Seçimi yeni katmana kopyala' : 'Copy selection to new layer', keys: 'Ctrl J', run: () => selToLayer(false), disabled: !sel },
        { label: tr ? 'Seçimi kes → yeni katman' : 'Cut selection to new layer', run: () => selToLayer(true), disabled: !sel },
        { label: tr ? 'Seçimi temizle' : 'Clear selection pixels', keys: 'Del', run: clearSel, disabled: !sel },
        { label: tr ? 'Seçimi kaldır' : 'Deselect', keys: 'Ctrl D', run: () => setSel(null), disabled: !sel },
      ],
    },
    {
      label: tr ? 'Görüntü' : 'Image',
      items: [
        { label: tr ? 'Seçime kırp' : 'Crop to selection', run: crop, disabled: !sel },
        { label: tr ? 'Yeniden boyutlandır…' : 'Resize…', run: resize },
        { label: tr ? '90° döndür' : 'Rotate 90°', run: rotate },
        { label: tr ? 'Yatay çevir' : 'Flip horizontal', run: () => flip(true) },
        { label: tr ? 'Dikey çevir' : 'Flip vertical', run: () => flip(false) },
      ],
    },
    {
      label: tr ? 'Katman' : 'Layer',
      items: [
        { label: tr ? 'Yeni katman' : 'New layer', run: addRaster },
        { label: tr ? 'Çoğalt' : 'Duplicate', run: duplicate },
        { label: tr ? 'Aşağı birleştir' : 'Merge down', run: mergeDown },
        { label: tr ? 'Sil' : 'Delete', run: removeLayer },
      ],
    },
    {
      label: 'AI',
      items: [{ label: tr ? 'Arka planı sil (yerel model)' : 'Remove background (on-device)', run: () => void removeBg(), disabled: active.type !== 'raster' }],
    },
  ];

  const adjKeys: [keyof Adjust, string, number, number][] = [
    ['brightness', tr ? 'Parlaklık' : 'Brightness', 0, 200],
    ['contrast', tr ? 'Kontrast' : 'Contrast', 0, 200],
    ['saturation', tr ? 'Doygunluk' : 'Saturation', 0, 200],
    ['hue', tr ? 'Ton' : 'Hue', -180, 180],
    ['blur', tr ? 'Bulanıklık' : 'Blur', 0, 40],
    ['grayscale', tr ? 'Siyah-beyaz' : 'Grayscale', 0, 100],
    ['sepia', tr ? 'Sepya' : 'Sepia', 0, 100],
    ['invert', tr ? 'Negatif' : 'Invert', 0, 100],
  ];
  const BLENDS: GlobalCompositeOperation[] = ['source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'soft-light', 'hard-light', 'difference', 'luminosity'];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MenuBar menus={menus} right={<span className="font-mono text-2xs text-faint">{doc.w}×{doc.h}px · {Math.round(scale * 100)}%{busy && ` · ${busy}`}</span>} />
      <div className="flex flex-wrap items-center gap-2 border-y border-line bg-sunken px-2 py-1">
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} onClick={undo} disabled={!past.length}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} onClick={redo} disabled={!future.length}>
          <Redo2 size={15} />
        </ToolBtn>
        <Sep />
        {(tool === 'brush' || tool === 'eraser') && (
          <>
            <label className="flex items-center gap-1.5 text-2xs text-muted">
              {tr ? 'Boyut' : 'Size'}
              <input type="range" min={1} max={300} value={brush} onChange={(e) => setBrush(+e.target.value)} className="w-28 accent-[var(--accent)]" />
              <span className="w-8 font-mono">{brush}</span>
            </label>
            <label className="flex items-center gap-1.5 text-2xs text-muted">
              {tr ? 'Sertlik' : 'Hardness'}
              <input type="range" min={0} max={1} step={0.05} value={hardness} onChange={(e) => setHardness(+e.target.value)} className="w-20 accent-[var(--accent)]" />
            </label>
          </>
        )}
        {sel && (
          <>
            <Button variant="ghost" onClick={crop}>
              <Crop size={13} /> {tr ? 'Kırp' : 'Crop'}
            </Button>
            <Button variant="ghost" onClick={() => selToLayer(false)}>
              <Copy size={13} /> {tr ? 'Katmana kopyala' : 'Copy to layer'}
            </Button>
            <Button variant="ghost" onClick={() => selToLayer(true)}>
              <Scissors size={13} /> {tr ? 'Kes' : 'Cut'}
            </Button>
          </>
        )}
        <span className="ml-auto flex items-center gap-1">
          <ToolBtn label={tr ? 'Uzaklaş' : 'Zoom out'} onClick={() => setZoom(Math.max(0.05, scale / 1.25))}>
            <ZoomOut size={15} />
          </ToolBtn>
          <button type="button" className="font-mono text-2xs text-muted hover:text-fg" onClick={() => (setZoom(0), setPan({ x: 0, y: 0 }))}>
            {tr ? 'Sığdır' : 'Fit'}
          </button>
          <ToolBtn label={tr ? 'Yakınlaş' : 'Zoom in'} onClick={() => setZoom(Math.min(16, scale * 1.25))}>
            <ZoomIn size={15} />
          </ToolBtn>
        </span>
      </div>
      <div className="flex min-h-0 flex-1">
        {/* tools */}
        <div className="flex w-11 shrink-0 flex-col items-center gap-0.5 border-r border-line bg-sunken py-1">
          {tools.map(([id, Icon, label, key]) => (
            <ToolBtn key={id} label={`${label}${key ? ` (${key})` : ''}`} active={tool === id} onClick={() => setTool(id)}>
              <Icon size={16} />
            </ToolBtn>
          ))}
          <label className="mt-1 size-7 cursor-pointer rounded-md border-2 border-surface shadow-[0_0_0_1px_var(--line)]" title={tr ? 'Renk' : 'Colour'} style={{ background: color }}>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="sr-only" />
          </label>
        </div>
        {/* canvas */}
        <div
          ref={wrap}
          className="relative min-h-0 flex-1 overflow-hidden bg-[repeating-conic-gradient(#2a2d33_0_25%,#202328_0_50%)] bg-[length:20px_20px]"
          onWheel={(e) => {
            if (!e.ctrlKey && !e.altKey) return setPan((q) => ({ x: q.x - e.deltaX, y: q.y - e.deltaY }));
            setZoom(Math.max(0.05, Math.min(16, scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
          }}
        >
          <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))` }}>
            <div className="relative bg-[repeating-conic-gradient(#ccc_0_25%,#fff_0_50%)] bg-[length:16px_16px] shadow-[0_4px_24px_rgba(0,0,0,.5)]" style={{ width: doc.w * scale, height: doc.h * scale }}>
              <canvas
                ref={view}
                style={{ width: doc.w * scale, height: doc.h * scale, imageRendering: scale > 2 ? 'pixelated' : 'auto' }}
                className={cx('block touch-none', tool === 'pan' ? 'cursor-grab' : tool === 'move' ? 'cursor-move' : 'cursor-crosshair')}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
              />
              {sel && (
                <div
                  className="pointer-events-none absolute border border-dashed border-white mix-blend-difference"
                  style={{ left: sel.x * scale, top: sel.y * scale, width: sel.w * scale, height: sel.h * scale }}
                />
              )}
            </div>
          </div>
        </div>
        {/* panels */}
        <div className="flex w-64 shrink-0 flex-col overflow-auto border-l border-line bg-sunken">
          <div className="flex items-center gap-1 border-b border-line px-2 py-1.5 text-xs font-medium text-muted">
            <Layers size={13} /> {tr ? 'Katmanlar' : 'Layers'}
            <span className="ml-auto flex">
              <ToolBtn label={tr ? 'Yeni katman' : 'New layer'} onClick={addRaster}>
                <Plus size={14} />
              </ToolBtn>
              <ToolBtn label={tr ? 'Görsel ekle' : 'Place image'} onClick={importLayer}>
                <ImagePlus size={14} />
              </ToolBtn>
              <ToolBtn label={tr ? 'Sil' : 'Delete'} onClick={removeLayer} disabled={doc.layers.length < 2}>
                <Trash2 size={14} />
              </ToolBtn>
            </span>
          </div>
          <div className="flex flex-col-reverse gap-0.5 p-1">
            {doc.layers.map((l) => (
              <div
                key={l.id}
                onClick={() => setDoc({ ...doc, active: l.id })}
                onDoubleClick={() => {
                  const name = prompt(tr ? 'Katman adı' : 'Layer name', l.name);
                  if (name) patchLayer(l.id, { name });
                }}
                className={cx('flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs', l.id === active.id ? 'bg-accent-soft text-fg' : 'text-muted hover:bg-surface-2')}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    patchLayer(l.id, { visible: !l.visible });
                  }}
                  className="text-faint hover:text-fg"
                >
                  {l.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded border border-line bg-[repeating-conic-gradient(#ccc_0_25%,#fff_0_50%)] bg-[length:8px_8px]">
                  {l.type === 'raster' ? <img src={l.src} alt="" className="max-h-full max-w-full" /> : <Type size={14} className="text-black" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{l.name}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-1 px-2 pb-2">
            <Button variant="ghost" onClick={() => moveLayer(1)}>{tr ? 'Yukarı' : 'Up'}</Button>
            <Button variant="ghost" onClick={() => moveLayer(-1)}>{tr ? 'Aşağı' : 'Down'}</Button>
            <Button variant="ghost" onClick={mergeDown}>{tr ? 'Birleştir' : 'Merge'}</Button>
          </div>
          <div className="flex flex-col gap-2 border-t border-line p-2">
            <label className="flex items-center gap-2 text-2xs text-muted">
              {tr ? 'Opaklık' : 'Opacity'}
              <input type="range" min={0} max={1} step={0.01} value={active.opacity} onChange={(e) => patchLayer(active.id, { opacity: +e.target.value }, false)} onPointerUp={() => patchLayer(active.id, { opacity: active.opacity })} className="flex-1 accent-[var(--accent)]" />
              <span className="w-8 text-right font-mono">{Math.round(active.opacity * 100)}</span>
            </label>
            <Select<GlobalCompositeOperation> value={active.blend} onChange={(v) => patchLayer(active.id, { blend: v })} options={BLENDS.map((b) => ({ value: b, label: b === 'source-over' ? (tr ? 'Normal' : 'Normal') : b }))} />
            {active.type === 'text' && (
              <div className="flex flex-col gap-1.5">
                <textarea value={active.text} onChange={(e) => patchLayer(active.id, { text: e.target.value }, false)} rows={2} className="rounded-md border border-line bg-surface px-2 py-1 text-xs" />
                <div className="flex gap-1">
                  <Input type="number" value={active.size} onChange={(e) => patchLayer(active.id, { size: +e.target.value || 12 }, false)} className="w-16" />
                  <label className="size-7 cursor-pointer rounded-md border border-line" style={{ background: active.color }}>
                    <input type="color" value={active.color} onChange={(e) => patchLayer(active.id, { color: e.target.value }, false)} className="sr-only" />
                  </label>
                  <Select
                    className="flex-1"
                    value={active.font}
                    onChange={(v) => patchLayer(active.id, { font: v })}
                    options={['Geist, Arial, sans-serif', 'Georgia, serif', 'Impact, sans-serif', '"Courier New", monospace', '"Comic Sans MS", cursive', '"Times New Roman", serif'].map((f) => ({ value: f, label: f.split(',')[0].replace(/"/g, '') }))}
                  />
                </div>
                <div className="flex gap-1">
                  <Button variant={active.bold ? 'accent' : 'ghost'} onClick={() => patchLayer(active.id, { bold: !active.bold })}>B</Button>
                  <Button variant={active.shadow ? 'accent' : 'ghost'} onClick={() => patchLayer(active.id, { shadow: !active.shadow })}>{tr ? 'Gölge' : 'Shadow'}</Button>
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-1.5 border-t border-line p-2">
            <div className="flex items-center text-xs font-medium text-muted">
              <Droplet size={13} className="mr-1" /> {tr ? 'Ayarlar (katman)' : 'Adjustments (layer)'}
              <button type="button" className="ml-auto text-2xs text-faint hover:text-fg" onClick={() => patchLayer(active.id, { adj: { ...NO_ADJ } })}>
                {tr ? 'Sıfırla' : 'Reset'}
              </button>
            </div>
            {adjKeys.map(([k, label, min, max]) => (
              <label key={k} className="flex items-center gap-2 text-2xs text-muted">
                <span className="w-16 shrink-0">{label}</span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={active.adj[k]}
                  onChange={(e) => patchLayer(active.id, { adj: { ...active.adj, [k]: +e.target.value } }, false)}
                  onPointerUp={() => patchLayer(active.id, { adj: active.adj })}
                  className="min-w-0 flex-1 accent-[var(--accent)]"
                />
                <span className="w-7 text-right font-mono">{active.adj[k]}</span>
              </label>
            ))}
            <div className="mt-1 grid grid-cols-3 gap-1">
              {[
                [tr ? 'Canlı' : 'Vivid', { ...NO_ADJ, contrast: 115, saturation: 140 }],
                [tr ? 'Soğuk' : 'Cool', { ...NO_ADJ, hue: -12, saturation: 90, brightness: 105 }],
                [tr ? 'Sıcak' : 'Warm', { ...NO_ADJ, sepia: 30, saturation: 120 }],
                ['Noir', { ...NO_ADJ, grayscale: 100, contrast: 140 }],
                [tr ? 'Eski' : 'Vintage', { ...NO_ADJ, sepia: 60, contrast: 90, brightness: 105 }],
                [tr ? 'Soluk' : 'Fade', { ...NO_ADJ, contrast: 80, saturation: 70, brightness: 110 }],
              ].map(([n, a]) => (
                <button key={n as string} type="button" onClick={() => patchLayer(active.id, { adj: a as Adjust })} className="rounded-md border border-line py-1 text-2xs text-muted hover:border-accent hover:text-fg">
                  {n as string}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1 border-t border-line p-2">
            <Button variant="ghost" onClick={rotate}>
              <RotateCw size={13} />
            </Button>
            <Button variant="ghost" onClick={() => flip(true)}>
              <FlipHorizontal2 size={13} />
            </Button>
            <Button variant="ghost" onClick={() => flip(false)}>
              <FlipVertical2 size={13} />
            </Button>
            <Button variant="ghost" onClick={() => void removeBg()} disabled={active.type !== 'raster' || !!busy}>
              <Sparkles size={13} /> {tr ? 'Arka planı sil' : 'Remove BG'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
