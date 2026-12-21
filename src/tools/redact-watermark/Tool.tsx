import { useBusy } from '@/design/useBusy';
import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, downloadBlob, DropZone, Input, NumField, Panel, Segmented, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { useImage, type LoadedImage } from '@/design/useImage';
import { baseName, canvasOf, encode, loadBitmap } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

export default function RedactWatermark({ input, section = 'redact' }: ToolProps) {
  const { lang } = useI18n();
  const { img, load } = useImage(input);
  if (section === 'watermark') return <Watermark input={input} />;
  if (!img) return <ToolBody><DropZone accept="image/*,.heic,.heif" onFiles={(f) => void load(f[0])} hint={lang === 'tr' ? 'Ekran görüntüsü veya fotoğraf bırak / yapıştır' : 'Drop or paste a screenshot or photo'} className="py-16" /></ToolBody>;
  return <Redact key={img.url} img={img} onNew={load} />;
}

type Mode = 'pixelate' | 'blur' | 'box';
interface Area { x: number; y: number; w: number; h: number; mode: Mode }

function applyArea(ctx: CanvasRenderingContext2D, src: CanvasImageSource, a: Area, color: string) {
  const { x, y, w, h } = a;
  if (w < 1 || h < 1) return;
  if (a.mode === 'box') {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  } else if (a.mode === 'pixelate') {
    // Shrink then enlarge without smoothing; block size scales with the area so text can't be read back.
    const block = Math.max(8, Math.round(Math.min(w, h) / 6));
    const [t, tctx] = canvasOf(Math.max(1, w / block), Math.max(1, h / block));
    tctx.drawImage(src, x, y, w, h, 0, 0, t.width, t.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(t, 0, 0, t.width, t.height, x, y, w, h);
    ctx.restore();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.filter = `blur(${Math.max(8, Math.min(w, h) / 5)}px)`;
    // Draw a few times so the blur reaches full strength right up to the edge.
    for (let i = 0; i < 3; i++) ctx.drawImage(src, 0, 0);
    ctx.restore();
  }
}

function Redact({ img, onNew }: { img: LoadedImage; onNew: (f: File) => void }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [mode, setMode] = useState<Mode>('pixelate');
  const [color, setColor] = useState('#000000');
  const [areas, setAreas] = useState<Area[]>([]);
  const [draft, setDraft] = useState<Area | null>(null);
  const [out, setOut] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const [k, setK] = useState(1);

  const render = (list: Area[]) => {
    const [c, ctx] = canvasOf(img.bmp.width, img.bmp.height);
    ctx.drawImage(img.bmp, 0, 0);
    // Each area samples the original, so overlapping blurs never reveal anything.
    const [orig] = canvasOf(img.bmp.width, img.bmp.height);
    orig.getContext('2d')!.drawImage(img.bmp, 0, 0);
    for (const a of list) applyArea(ctx, orig, a, color);
    return c;
  };

  useEffect(() => {
    const v = view.current!;
    const box = v.parentElement!;
    const kk = Math.min(1, (box.clientWidth - 24) / img.bmp.width, 720 / img.bmp.height);
    v.width = img.bmp.width * kk;
    v.height = img.bmp.height * kk;
    v.getContext('2d')!.drawImage(render(draft ? [...areas, draft] : areas), 0, 0, v.width, v.height);
    setK(kk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, areas, draft, color]);

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const sx = (e.clientX - r.left) / k;
    const sy = (e.clientY - r.top) / k;
    let cur: Area = { x: sx, y: sy, w: 0, h: 0, mode };
    const move = (ev: PointerEvent) => {
      const ex = (ev.clientX - r.left) / k;
      const ey = (ev.clientY - r.top) / k;
      cur = { x: Math.min(sx, ex), y: Math.min(sy, ey), w: Math.abs(ex - sx), h: Math.abs(ey - sy), mode };
      setDraft(cur);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDraft(null);
      if (cur.w > 3 && cur.h > 3) setAreas((a) => [...a, cur]);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const save = async () => {
    const type = img.file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const b = await encode(render(areas), type, 0.92);
    const f = new File([b], `${baseName(img.file.name)}-redacted.${type === 'image/png' ? 'png' : 'jpg'}`, { type });
    setOut(f);
    downloadBlob(f, f.name, f.type);
  };

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="rmode" value={mode} onChange={setMode} options={[{ value: 'pixelate', label: tr ? 'Pikselleştir' : 'Pixelate' }, { value: 'blur', label: tr ? 'Bulanıklaştır' : 'Blur' }, { value: 'box', label: tr ? 'Kutu' : 'Solid box' }]} />
        {mode === 'box' && <ColorSwatch value={color} onChange={setColor} />}
        <Button variant="ghost" disabled={!areas.length} onClick={() => setAreas((a) => a.slice(0, -1))}><Undo2 size={13} /> {tr ? 'Geri al' : 'Undo'}</Button>
        <Button variant="ghost" disabled={!areas.length} onClick={() => setAreas([])}>{tr ? 'Hepsini kaldır' : 'Clear all'}</Button>
        <Button variant="accent" disabled={!areas.length} onClick={() => void save()}>{tr ? 'Kaydet' : 'Save'}</Button>
        {out && <SendTo payload={() => ({ type: 'image', files: [out], from: 'redact-watermark' })} />}
        <label className="ml-auto cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'Başka görsel' : 'Open another'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onNew(e.target.files[0])} /></label>
      </Toolbar>
      <Status items={[tr ? 'Gizlemek istediğin alanın üzerine sürükle. Kaydedilen dosyada orijinal pikseller yoktur ve meta veri silinir.' : 'Drag over what you want hidden. The saved file contains no original pixels there, and metadata is dropped.', `${areas.length} ${tr ? 'alan' : 'areas'}`]} />
      <Panel bodyClassName="grid place-items-center p-3">
        <canvas ref={view} onPointerDown={down} className="cursor-crosshair touch-none shadow-lg" />
      </Panel>
    </ToolBody>
  );
}

type Pos = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br';

function Watermark({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [files, setFiles] = useState<File[]>([]);
  const [kind, setKind] = useState<'text' | 'logo'>('text');
  const [text, setText] = useState('© toolbox');
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [color, setColor] = useState('#ffffff');
  const [size, setSize] = useState(5);
  const [opacity, setOpacity] = useState(60);
  const [pos, setPos] = useState<Pos>('br');
  const [tile, setTile] = useState(false);
  const [angle, setAngle] = useState(-30);
  const [busy, setBusy] = useBusy();
  const [out, setOut] = useState<File[]>([]);
  const prev = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (input?.files) setFiles(input.files.filter((f) => f.type.startsWith('image/')));
  }, [input]);

  const stamp = (bmp: ImageBitmap) => {
    const [c, ctx] = canvasOf(bmp.width, bmp.height);
    ctx.drawImage(bmp, 0, 0);
    const unit = Math.min(bmp.width, bmp.height);
    const pad = unit * 0.03;
    ctx.globalAlpha = opacity / 100;
    let mw: number;
    let mh: number;
    const draw = (x: number, y: number) => {
      if (kind === 'logo' && logo) ctx.drawImage(logo, x, y, mw, mh);
      else {
        ctx.fillText(text, x, y + mh * 0.82);
      }
    };
    if (kind === 'logo' && logo) {
      mw = (unit * size * 3) / 100;
      mh = (mw * logo.height) / logo.width;
    } else {
      const fs = (unit * size) / 100;
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgb(0 0 0 / 0.35)';
      ctx.shadowBlur = fs / 8;
      mw = ctx.measureText(text).width;
      mh = fs;
    }
    if (tile) {
      ctx.save();
      ctx.translate(bmp.width / 2, bmp.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      const d = Math.hypot(bmp.width, bmp.height);
      for (let y = -d / 2; y < d / 2; y += mh * 4) for (let x = -d / 2; x < d / 2; x += mw * 1.6) draw(x + ((y / (mh * 4)) % 2 ? mw * 0.8 : 0), y);
      ctx.restore();
    } else {
      const col = pos[1] === 'l' ? pad : pos[1] === 'c' ? (bmp.width - mw) / 2 : bmp.width - mw - pad;
      const row = pos[0] === 't' ? pad : pos[0] === 'm' ? (bmp.height - mh) / 2 : bmp.height - mh - pad;
      draw(col, row);
    }
    return c;
  };

  useEffect(() => {
    if (!files[0]) return;
    let live = true;
    void loadBitmap(files[0]).then((bmp) => {
      if (!live || !prev.current) return;
      const c = stamp(bmp);
      const v = prev.current;
      const kk = Math.min(1, 640 / c.width, 480 / c.height);
      v.width = c.width * kk;
      v.height = c.height * kk;
      v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, kind, text, logo, color, size, opacity, pos, tile, angle]);

  const run = async () => {
    setBusy(true);
    const res: File[] = [];
    for (const f of files) {
      const type = f.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const b = await encode(stamp(await loadBitmap(f)), type, 0.92);
      res.push(new File([b], `${baseName(f.name)}-wm.${type === 'image/png' ? 'png' : 'jpg'}`, { type }));
    }
    setOut(res);
    setBusy(false);
    if (res.length === 1) downloadBlob(res[0], res[0].name, res[0].type);
    else {
      const { zipSync } = await import('fflate');
      const entries: Record<string, Uint8Array> = {};
      for (const f of res) entries[f.name] = new Uint8Array(await f.arrayBuffer());
      downloadBlob(new Blob([zipSync(entries, { level: 0 })]), 'watermarked.zip', 'application/zip');
    }
  };

  const POS: Pos[] = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
  return (
    <ToolBody>
      <DropZone multiple accept="image/*" onFiles={(f) => setFiles(f)} hint={tr ? 'Görselleri bırak (toplu çalışır)' : 'Drop images (works in batch)'} className="py-6" />
      <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <Segmented id="wk" value={kind} onChange={setKind} options={[{ value: 'text', label: tr ? 'Yazı' : 'Text' }, { value: 'logo', label: 'Logo' }]} />
          {kind === 'text' ? (
            <Toolbar>
              <Input value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
              <ColorSwatch value={color} onChange={setColor} />
            </Toolbar>
          ) : (
            <label className="cursor-pointer text-xs text-muted hover:text-fg">
              {logo ? (tr ? 'Logoyu değiştir' : 'Change logo') : tr ? 'Logo seç (PNG önerilir)' : 'Choose logo (PNG recommended)'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void createImageBitmap(e.target.files[0]).then(setLogo)} />
            </label>
          )}
          <Toolbar>
            <NumField lang={lang} label={tr ? 'Boyut %' : 'Size %'} value={size} onChange={setSize} className="w-16" />
            <NumField lang={lang} label={tr ? 'Opaklık %' : 'Opacity %'} value={opacity} onChange={setOpacity} className="w-16" />
          </Toolbar>
          <Toggle checked={tile} onChange={setTile} label={tr ? 'Döşe (tüm görsele tekrarla)' : 'Tile across the image'} />
          {tile ? (
            <NumField lang={lang} label={tr ? 'Açı' : 'Angle'} value={angle} onChange={setAngle} className="w-16" />
          ) : (
            <div className="grid w-24 grid-cols-3 gap-1">
              {POS.map((p) => (
                <button key={p} type="button" aria-label={p} onClick={() => setPos(p)} className={`size-7 rounded border ${p === pos ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong'}`} />
              ))}
            </div>
          )}
          <Toolbar>
            <Button variant="accent" disabled={!files.length || busy} onClick={() => void run()}>{busy ? '…' : tr ? `Uygula ve indir (${files.length})` : `Apply & download (${files.length})`}</Button>
            {out.length > 0 && <SendTo payload={() => ({ type: 'image', files: out, from: 'redact-watermark' })} />}
          </Toolbar>
        </Panel>
        <Panel bodyClassName="grid place-items-center p-3">{files.length ? <canvas ref={prev} className="max-w-full shadow-lg" /> : <p className="text-xs text-faint">{tr ? 'Önizleme için görsel ekle' : 'Add an image to preview'}</p>}</Panel>
      </div>
    </ToolBody>
  );
}
