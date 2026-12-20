import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, cx, downloadBlob, DropZone, NumField, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage } from '@/design/useImage';
import { canvasOf, encode, loadBitmap, roundRect } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { cellRect, coverSrc, LAYOUTS } from './core';

export default function Collage({ input, section = 'grid' }: ToolProps) {
  return section === 'split' ? <Split input={input} /> : <Grid input={input} />;
}

const SIZES = { '1:1': [2160, 2160], '4:5': [2160, 2700], '9:16': [1440, 2560], '16:9': [2560, 1440] } as const;
type Size = keyof typeof SIZES;

function Grid({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [imgs, setImgs] = useState<ImageBitmap[]>([]);
  const [layout, setLayout] = useState('2x2');
  const [size, setSize] = useState<Size>('1:1');
  const [gap, setGap] = useState(24);
  const [radius, setRadius] = useState(16);
  const [bg, setBg] = useState('#ffffff');
  const view = useRef<HTMLCanvasElement>(null);

  const add = async (files: File[]) => {
    const list = await Promise.all(files.filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)).map(loadBitmap));
    setImgs((x) => [...x, ...list].slice(0, 9));
  };
  useEffect(() => {
    if (input?.files) void add(input.files);
  }, [input]);

  const render = () => {
    const [W, H] = SIZES[size];
    const [c, ctx] = canvasOf(W, H);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const k = W / 1080;
    LAYOUTS[layout].forEach((cell, i) => {
      const r = cellRect(cell, W, H, gap * k);
      const img = imgs[i];
      ctx.save();
      roundRect(ctx, r.x, r.y, r.w, r.h, radius * k);
      ctx.clip();
      if (img) {
        const s = coverSrc(img.width, img.height, r.w, r.h);
        ctx.drawImage(img, s.x, s.y, s.w, s.h, r.x, r.y, r.w, r.h);
      } else {
        ctx.fillStyle = 'rgb(128 128 128 / 0.2)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      ctx.restore();
    });
    return c;
  };

  useEffect(() => {
    const c = render();
    const v = view.current!;
    const k = Math.min(520 / c.width, 520 / c.height);
    v.width = c.width * k;
    v.height = c.height * k;
    v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgs, layout, size, gap, radius, bg]);

  const n = LAYOUTS[layout].length;
  return (
    <ToolBody>
      <DropZone multiple accept="image/*,.heic" onFiles={(f) => void add(f)} hint={tr ? 'Fotoğrafları sırayla bırak (en fazla 9)' : 'Drop photos in order (up to 9)'} className="py-6" />
      <div className="grid gap-3 lg:grid-cols-[auto_1fr]">
        <Panel bodyClassName="p-3"><canvas ref={view} className="rounded-sm shadow-lg" /></Panel>
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(LAYOUTS).map(([id, cells]) => (
              <button key={id} type="button" aria-label={id} onClick={() => setLayout(id)} className={cx('relative size-10 rounded border', id === layout ? 'border-accent' : 'border-line hover:border-line-strong')}>
                {cells.map(([x, y, w, h], i) => (
                  <span key={i} className={cx('absolute rounded-[2px]', id === layout ? 'bg-accent/70' : 'bg-faint/50')} style={{ left: `${x * 100 + 4}%`, top: `${y * 100 + 4}%`, width: `${w * 100 - 8}%`, height: `${h * 100 - 8}%` }} />
                ))}
              </button>
            ))}
          </div>
          <Segmented id="csize" value={size} onChange={setSize} options={(Object.keys(SIZES) as Size[]).map((v) => ({ value: v, label: v }))} />
          <Toolbar>
            <NumField lang={lang} label={tr ? 'Boşluk' : 'Gap'} value={gap} onChange={setGap} className="w-16" />
            <NumField lang={lang} label={tr ? 'Köşe' : 'Radius'} value={radius} onChange={setRadius} className="w-16" />
            <ColorSwatch value={bg} onChange={setBg} label={tr ? 'Arka plan' : 'Background'} />
          </Toolbar>
          <Toolbar>
            <Button variant="accent" onClick={() => void encode(render(), 'image/jpeg', 0.92).then((b) => downloadBlob(b, 'collage.jpg', 'image/jpeg'))}>{tr ? 'JPG indir' : 'Download JPG'}</Button>
            <Button variant="ghost" onClick={() => setImgs([])}>{tr ? 'Temizle' : 'Clear'}</Button>
            <Button variant="ghost" disabled={imgs.length < 2} onClick={() => setImgs((x) => [...x.slice(1), x[0]])}>{tr ? 'Sırayı kaydır' : 'Rotate order'}</Button>
          </Toolbar>
          <Status tone={imgs.length < n ? 'warn' : 'ok'} items={[`${imgs.length}/${n} ${tr ? 'fotoğraf' : 'photos'}`, `${SIZES[size][0]}×${SIZES[size][1]}`]} />
        </Panel>
      </div>
    </ToolBody>
  );
}

function Split({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(1);
  const [mode, setMode] = useState<'square' | 'portrait'>('portrait');
  const tile = mode === 'square' ? [1080, 1080] : [1080, 1350];

  const tiles = () => {
    if (!img) return [];
    const W = tile[0] * cols;
    const H = tile[1] * rows;
    const s = coverSrc(img.bmp.width, img.bmp.height, W, H);
    const [full, fctx] = canvasOf(W, H);
    fctx.drawImage(img.bmp, s.x, s.y, s.w, s.h, 0, 0, W, H);
    const out: HTMLCanvasElement[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const [t, tctx] = canvasOf(tile[0], tile[1]);
        tctx.drawImage(full, c * tile[0], r * tile[1], tile[0], tile[1], 0, 0, tile[0], tile[1]);
        out.push(t);
      }
    return out;
  };

  const save = async () => {
    const { zipSync } = await import('fflate');
    const entries: Record<string, Uint8Array> = {};
    const list = tiles();
    for (let i = 0; i < list.length; i++) entries[`${String(i + 1).padStart(2, '0')}.jpg`] = new Uint8Array(await (await encode(list[i], 'image/jpeg', 0.92)).arrayBuffer());
    downloadBlob(new Blob([zipSync(entries, { level: 0 })]), 'split.zip', 'application/zip');
  };

  return (
    <ToolBody>
      <DropZone accept="image/*,.heic" onFiles={(f) => void load(f[0])} hint={tr ? 'Panorama veya geniş görsel bırak' : 'Drop a panorama or wide image'} className="py-6" />
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Sütun' : 'Columns'} value={cols} onChange={(n) => setCols(Math.max(1, Math.min(10, Math.round(n))))} className="w-14" />
        <NumField lang={lang} label={tr ? 'Satır' : 'Rows'} value={rows} onChange={(n) => setRows(Math.max(1, Math.min(10, Math.round(n))))} className="w-14" />
        <Segmented id="tile" value={mode} onChange={setMode} options={[{ value: 'portrait', label: '4:5 (1080×1350)' }, { value: 'square', label: '1:1 (1080×1080)' }]} />
        <Button variant="accent" disabled={!img} onClick={() => void save()}>{tr ? `ZIP indir (${cols * rows} parça)` : `Download ZIP (${cols * rows} tiles)`}</Button>
      </Toolbar>
      <p className="text-2xs text-faint">{tr ? 'Instagram kaydırmalı gönderi için 1 satır kullanın; parçalar soldan sağa numaralanır.' : 'Use one row for an Instagram carousel; tiles are numbered left to right.'}</p>
      {img && (
        <Panel bodyClassName="grid place-items-center p-3">
          <div className="relative" style={{ aspectRatio: `${tile[0] * cols}/${tile[1] * rows}`, width: 'min(100%, 900px)' }}>
            <img src={img.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
              {Array.from({ length: cols * rows }, (_, i) => (
                <span key={i} className="border border-white/80 p-1 font-mono text-2xs text-white [text-shadow:0_1px_2px_black]">{i + 1}</span>
              ))}
            </div>
          </div>
        </Panel>
      )}
    </ToolBody>
  );
}
