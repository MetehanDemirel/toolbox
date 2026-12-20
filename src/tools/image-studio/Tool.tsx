import { useEffect, useMemo, useRef, useState } from 'react';
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, cx, downloadBlob, DropZone, formatBytes, IconButton, NumField, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage, type LoadedImage } from '@/design/useImage';
import { baseName, canvasOf, encode, EXT, type ImgFormat } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { centeredCrop, clampRect, rotatedSize, SOCIAL, type Rect } from './core';

export default function ImageStudio({ input, section = 'edit' }: ToolProps) {
  const { lang } = useI18n();
  const { img, load, error, busy } = useImage(input);
  const drop = (
    <DropZone accept="image/*,.heic,.heif" onFiles={(f) => void load(f[0])} hint={lang === 'tr' ? 'Görsel bırak, seç veya yapıştır (HEIC dahil)' : 'Drop, pick or paste an image (HEIC too)'} className="py-16" />
  );
  if (!img)
    return (
      <ToolBody>
        {drop}
        {(error || busy) && <Status tone={error ? 'err' : undefined} items={[error || (lang === 'tr' ? 'Açılıyor…' : 'Opening…')]} />}
      </ToolBody>
    );
  return section === 'social' ? <Social img={img} onNew={load} /> : <Editor key={img.url} img={img} onNew={load} />;
}

const FORMATS: { value: ImgFormat; label: string }[] = [
  { value: 'image/jpeg', label: 'JPG' },
  { value: 'image/png', label: 'PNG' },
  { value: 'image/webp', label: 'WebP' },
  { value: 'image/avif', label: 'AVIF' },
];

function useExport(name: string) {
  const [fmt, setFmt] = useState<ImgFormat>('image/jpeg');
  const [q, setQ] = useState(85);
  const [last, setLast] = useState<{ size: number; ms: number; file: File } | null>(null);
  const [working, setWorking] = useState(false);
  const run = async (c: HTMLCanvasElement) => {
    setWorking(true);
    const t = performance.now();
    try {
      const b = await encode(c, fmt, q / 100);
      const file = new File([b], `${baseName(name)}-edit.${EXT[fmt]}`, { type: fmt });
      setLast({ size: b.size, ms: performance.now() - t, file });
      return file;
    } finally {
      setWorking(false);
    }
  };
  return { fmt, setFmt, q, setQ, last, run, working };
}

function ExportBar({ ex, make, tr }: { ex: ReturnType<typeof useExport>; make: () => HTMLCanvasElement; tr: boolean }) {
  return (
    <Panel label={tr ? 'Dışa aktar' : 'Export'} bodyClassName="flex flex-col gap-3 p-3">
      <Segmented id="fmt" value={ex.fmt} onChange={ex.setFmt} options={FORMATS} />
      {ex.fmt !== 'image/png' && <Slider label={tr ? 'Kalite' : 'Quality'} value={ex.q} onChange={ex.setQ} min={10} max={100} />}
      <Toolbar>
        <Button variant="accent" disabled={ex.working} onClick={() => void ex.run(make()).then((f) => downloadBlob(f, f.name, f.type))}>
          {ex.working ? (tr ? 'Kodlanıyor…' : 'Encoding…') : tr ? 'İndir' : 'Download'}
        </Button>
        <Button disabled={ex.working} onClick={() => void ex.run(make())}>{tr ? 'Önizle ve boyutu gör' : 'Encode & show size'}</Button>
        {ex.last && <SendTo payload={() => ({ type: 'image', files: [ex.last!.file], from: 'image-studio' })} />}
      </Toolbar>
      {ex.last && <Status items={[formatBytes(ex.last.size), `${Math.round(ex.last.ms)} ms`]} />}
    </Panel>
  );
}

function Slider({ label, value, onChange, min, max, step = 1, unit = '' }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} onDoubleClick={() => onChange(min < 0 ? 0 : max === 200 ? 100 : value)} className="flex-1 accent-(--accent)" />
      <span className="w-12 text-right font-mono text-2xs text-faint">
        {value}
        {unit}
      </span>
    </label>
  );
}

const RATIOS: { v: string; r: number | null }[] = [
  { v: 'free', r: null },
  { v: '1:1', r: 1 },
  { v: '4:5', r: 4 / 5 },
  { v: '3:2', r: 3 / 2 },
  { v: '4:3', r: 4 / 3 },
  { v: '16:9', r: 16 / 9 },
  { v: '9:16', r: 9 / 16 },
];

function Editor({ img, onNew }: { img: LoadedImage; onNew: (f: File) => void }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [rot90, setRot90] = useState(0);
  const [straight, setStraight] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [ratio, setRatio] = useState('free');
  const [crop, setCrop] = useState<Rect | null>(null);
  const [outW, setOutW] = useState(0);
  const [fx, setFx] = useState({ brightness: 100, contrast: 100, saturate: 100, grayscale: 0, blur: 0 });
  const ex = useExport(img.file.name);

  const deg = rot90 + straight;
  // Full-resolution rotated/flipped stage; cropping happens in its coordinate space.
  const stage = useMemo(() => {
    const { w, h } = rotatedSize(img.bmp.width, img.bmp.height, deg);
    const [c, ctx] = canvasOf(w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img.bmp, -img.bmp.width / 2, -img.bmp.height / 2);
    return c;
  }, [img, deg, flipH, flipV]);

  const area = crop ?? { x: 0, y: 0, w: stage.width, h: stage.height };
  const w = outW > 0 ? Math.round(outW) : Math.round(area.w);
  const h = Math.round((w * area.h) / area.w);
  const filter = `brightness(${fx.brightness}%) contrast(${fx.contrast}%) saturate(${fx.saturate}%) grayscale(${fx.grayscale}%)${fx.blur ? ` blur(${fx.blur}px)` : ''}`;

  const make = () => {
    const [c, ctx] = canvasOf(w, h);
    if (ex.fmt === 'image/jpeg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.filter = filter;
    ctx.drawImage(stage, area.x, area.y, area.w, area.h, 0, 0, w, h);
    return c;
  };

  const pickRatio = (v: string) => {
    setRatio(v);
    const r = RATIOS.find((x) => x.v === v)!.r;
    setCrop(r ? centeredCrop(stage.width, stage.height, r) : null);
  };
  useEffect(() => {
    // Rotation changes the stage size, so re-seat the crop.
    const r = RATIOS.find((x) => x.v === ratio)!.r;
    setCrop((c) => (c ? (r ? centeredCrop(stage.width, stage.height, r) : clampRect(c, stage.width, stage.height)) : null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const reset = () => {
    setRot90(0);
    setStraight(0);
    setFlipH(false);
    setFlipV(false);
    setCrop(null);
    setRatio('free');
    setOutW(0);
    setFx({ brightness: 100, contrast: 100, saturate: 100, grayscale: 0, blur: 0 });
  };

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_300px]">
        <Panel
          label={`${img.file.name} · ${img.bmp.width}×${img.bmp.height} · ${formatBytes(img.file.size)}`}
          actions={
            <>
              <IconButton label={tr ? 'Sola döndür' : 'Rotate left'} onClick={() => setRot90((r) => (r + 270) % 360)}><RotateCcw size={14} /></IconButton>
              <IconButton label={tr ? 'Sağa döndür' : 'Rotate right'} onClick={() => setRot90((r) => (r + 90) % 360)}><RotateCw size={14} /></IconButton>
              <IconButton label={tr ? 'Yatay çevir' : 'Flip horizontal'} onClick={() => setFlipH((x) => !x)}><FlipHorizontal2 size={14} /></IconButton>
              <IconButton label={tr ? 'Dikey çevir' : 'Flip vertical'} onClick={() => setFlipV((x) => !x)}><FlipVertical2 size={14} /></IconButton>
              <IconButton label={tr ? 'Sıfırla' : 'Reset'} onClick={reset}><Undo2 size={14} /></IconButton>
              <label className="cursor-pointer px-2 text-xs text-muted hover:text-fg">
                {tr ? 'Başka görsel' : 'Open another'}
                <input type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => e.target.files?.[0] && onNew(e.target.files[0])} />
              </label>
            </>
          }
          bodyClassName="grid place-items-center overflow-hidden bg-[repeating-conic-gradient(var(--surface-2)_0_25%,var(--surface)_0_50%)] bg-[length:16px_16px] p-4"
        >
          <CropView stage={stage} crop={crop} ratio={RATIOS.find((x) => x.v === ratio)!.r} onCrop={setCrop} filter={filter} />
        </Panel>
        <div className="flex flex-col gap-3 overflow-auto">
          <Panel label={tr ? 'Kırp' : 'Crop'} bodyClassName="flex flex-col gap-3 p-3">
            <div className="flex flex-wrap gap-1">
              {RATIOS.map((r) => (
                <Button key={r.v} variant={ratio === r.v && (crop || r.v === 'free') ? 'solid' : 'ghost'} onClick={() => pickRatio(r.v)}>
                  {r.v === 'free' ? (tr ? 'Serbest' : 'Free') : r.v}
                </Button>
              ))}
            </div>
            {!crop && <Button variant="ghost" className="self-start" onClick={() => setCrop({ x: stage.width * 0.1, y: stage.height * 0.1, w: stage.width * 0.8, h: stage.height * 0.8 })}>{tr ? 'Kırpma kutusu ekle' : 'Add crop box'}</Button>}
            {crop && <Status items={[`${Math.round(crop.w)}×${Math.round(crop.h)}`, tr ? 'Sürükle; köşeden boyutlandır' : 'Drag; resize from the corner']} />}
            <Slider label={tr ? 'Düzelt' : 'Straighten'} value={straight} onChange={setStraight} min={-45} max={45} step={0.5} unit="°" />
          </Panel>
          <Panel label={tr ? 'Boyut' : 'Size'} bodyClassName="flex flex-col gap-2 p-3">
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Genişlik' : 'Width'} value={w} onChange={(n) => setOutW(n)} className="w-20" />
              <NumField lang={lang} label={tr ? 'Yükseklik' : 'Height'} value={h} onChange={(n) => setOutW((n * area.w) / area.h)} className="w-20" />
            </Toolbar>
            <div className="flex flex-wrap gap-1">
              {[25, 50, 75, 100].map((p) => (
                <Button key={p} variant="ghost" onClick={() => setOutW((area.w * p) / 100)}>{p}%</Button>
              ))}
              {[1920, 1280, 800].map((p) => (
                <Button key={p} variant="ghost" onClick={() => setOutW(p)}>{p}px</Button>
              ))}
            </div>
          </Panel>
          <Panel label={tr ? 'Ayarlar' : 'Adjust'} bodyClassName="flex flex-col gap-2 p-3">
            <Slider label={tr ? 'Parlaklık' : 'Brightness'} value={fx.brightness} onChange={(brightness) => setFx({ ...fx, brightness })} min={0} max={200} unit="%" />
            <Slider label={tr ? 'Kontrast' : 'Contrast'} value={fx.contrast} onChange={(contrast) => setFx({ ...fx, contrast })} min={0} max={200} unit="%" />
            <Slider label={tr ? 'Doygunluk' : 'Saturation'} value={fx.saturate} onChange={(saturate) => setFx({ ...fx, saturate })} min={0} max={200} unit="%" />
            <Slider label={tr ? 'Gri ton' : 'Greyscale'} value={fx.grayscale} onChange={(grayscale) => setFx({ ...fx, grayscale })} min={0} max={100} unit="%" />
            <Slider label={tr ? 'Bulanık' : 'Blur'} value={fx.blur} onChange={(blur) => setFx({ ...fx, blur })} min={0} max={20} unit="px" />
          </Panel>
          <ExportBar ex={ex} make={make} tr={tr} />
        </div>
      </div>
    </ToolBody>
  );
}

/** Scaled preview of the stage with a draggable crop box. */
function CropView({ stage, crop, ratio, onCrop, filter }: { stage: HTMLCanvasElement; crop: Rect | null; ratio: number | null; onCrop: (r: Rect) => void; filter: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const c = ref.current!;
    const parent = c.parentElement!.parentElement!;
    const k = Math.min(1, (parent.clientWidth - 32) / stage.width, (Math.max(300, parent.clientHeight) - 32) / stage.height);
    c.width = Math.round(stage.width * k);
    c.height = Math.round(stage.height * k);
    const ctx = c.getContext('2d')!;
    ctx.filter = filter;
    ctx.drawImage(stage, 0, 0, c.width, c.height);
    setScale(k);
  }, [stage, filter]);

  const drag = (mode: 'move' | 'size') => (e: React.PointerEvent) => {
    if (!crop) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const start = crop;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / scale;
      const dy = (ev.clientY - sy) / scale;
      if (mode === 'move') onCrop(clampRect({ ...start, x: start.x + dx, y: start.y + dy }, stage.width, stage.height));
      else {
        let nw = Math.min(start.w + dx, stage.width - start.x);
        let nh = ratio ? nw / ratio : Math.min(start.h + dy, stage.height - start.y);
        if (ratio && start.y + nh > stage.height) {
          nh = stage.height - start.y;
          nw = nh * ratio;
        }
        onCrop(clampRect({ ...start, w: nw, h: nh }, stage.width, stage.height));
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div className="relative">
      <canvas ref={ref} className="block shadow-lg" />
      {crop && (
        <div
          ref={box}
          onPointerDown={drag('move')}
          className="absolute cursor-move border border-white shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]"
          style={{ left: crop.x * scale, top: crop.y * scale, width: crop.w * scale, height: crop.h * scale }}
        >
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="border-[0.5px] border-white/25" />
            ))}
          </div>
          <span onPointerDown={drag('size')} className="absolute -bottom-1.5 -right-1.5 size-3 cursor-nwse-resize rounded-sm border border-black/40 bg-white" />
        </div>
      )}
    </div>
  );
}

function Social({ img, onNew }: { img: LoadedImage; onNew: (f: File) => void }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [id, setId] = useState('ig-square');
  const [mode, setMode] = useState<'cover' | 'contain'>('cover');
  const [bg, setBg] = useState<'blur' | 'color'>('blur');
  const [color, setColor] = useState('#ffffff');
  const [focusX, setFocusX] = useState(50);
  const [focusY, setFocusY] = useState(50);
  const p = SOCIAL.find((s) => s.id === id)!;
  const ex = useExport(`${img.file.name}-${p.id}`);
  const prev = useRef<HTMLCanvasElement>(null);

  const make = () => {
    const [c, ctx] = canvasOf(p.w, p.h);
    const { width: iw, height: ih } = img.bmp;
    const cover = Math.max(p.w / iw, p.h / ih);
    if (mode === 'cover') {
      const dw = iw * cover;
      const dh = ih * cover;
      ctx.drawImage(img.bmp, ((p.w - dw) * focusX) / 100, ((p.h - dh) * focusY) / 100, dw, dh);
    } else {
      if (bg === 'blur') {
        ctx.filter = 'blur(40px) brightness(0.8)';
        const dw = iw * cover * 1.1;
        const dh = ih * cover * 1.1;
        ctx.drawImage(img.bmp, (p.w - dw) / 2, (p.h - dh) / 2, dw, dh);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, p.w, p.h);
      }
      const k = Math.min(p.w / iw, p.h / ih);
      ctx.drawImage(img.bmp, (p.w - iw * k) / 2, (p.h - ih * k) / 2, iw * k, ih * k);
    }
    return c;
  };

  useEffect(() => {
    const c = make();
    const v = prev.current!;
    const k = Math.min(560 / c.width, 520 / c.height);
    v.width = c.width * k;
    v.height = c.height * k;
    v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, id, mode, bg, color, focusX, focusY]);

  const groups = [...new Set(SOCIAL.map((s) => s.group))];
  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[260px_1fr_280px]">
        <Panel label={tr ? 'Boyut' : 'Size'} bodyClassName="flex flex-col gap-2 overflow-auto p-2">
          {groups.map((g) => (
            <div key={g}>
              <p className="px-1 pb-1 text-2xs text-faint">{g}</p>
              {SOCIAL.filter((s) => s.group === g).map((s) => (
                <button key={s.id} type="button" onClick={() => setId(s.id)} className={cx('flex w-full items-center justify-between rounded-md px-2 py-1 text-xs', s.id === id ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg')}>
                  {s.name}
                  <span className="font-mono text-2xs text-faint">{s.w}×{s.h}</span>
                </button>
              ))}
            </div>
          ))}
        </Panel>
        <Panel label={`${p.group} ${p.name} · ${p.w}×${p.h}`} actions={<label className="cursor-pointer px-2 text-xs text-muted hover:text-fg">{tr ? 'Başka görsel' : 'Open another'}<input type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => e.target.files?.[0] && onNew(e.target.files[0])} /></label>} bodyClassName="grid place-items-center p-4">
          <canvas ref={prev} className="max-w-full shadow-lg" />
        </Panel>
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Yerleşim' : 'Fit'} bodyClassName="flex flex-col gap-3 p-3">
            <Segmented id="fit" value={mode} onChange={setMode} options={[{ value: 'cover', label: tr ? 'Doldur (kırp)' : 'Fill (crop)' }, { value: 'contain', label: tr ? 'Sığdır' : 'Fit inside' }]} />
            {mode === 'cover' ? (
              <>
                <Slider label={tr ? 'Yatay odak' : 'Focus X'} value={focusX} onChange={setFocusX} min={0} max={100} unit="%" />
                <Slider label={tr ? 'Dikey odak' : 'Focus Y'} value={focusY} onChange={setFocusY} min={0} max={100} unit="%" />
              </>
            ) : (
              <Toolbar>
                <Segmented id="bg" value={bg} onChange={setBg} options={[{ value: 'blur', label: tr ? 'Bulanık arka' : 'Blurred' }, { value: 'color', label: tr ? 'Düz renk' : 'Solid' }]} />
                {bg === 'color' && <ColorSwatch value={color} onChange={setColor} />}
              </Toolbar>
            )}
          </Panel>
          <ExportBar ex={ex} make={make} tr={tr} />
        </div>
      </div>
    </ToolBody>
  );
}
