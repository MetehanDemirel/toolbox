import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, downloadBlob, DropZone, Panel, Select, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { useImage, type LoadedImage } from '@/design/useImage';
import { canvasOf, encode } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { DPI, layout, mmToPx, SHEETS, SPECS } from './core';

export default function PassportPhoto({ input }: ToolProps) {
  const { lang } = useI18n();
  const { img, load } = useImage(input);
  if (!img) return <ToolBody><DropZone accept="image/*,.heic,.heif" onFiles={(f) => void load(f[0])} hint={lang === 'tr' ? 'Düz, açık renk arka planlı, yüzün tam karşıdan çekildiği bir fotoğraf bırak' : 'Drop a front-facing photo on a plain, light background'} className="py-16" /></ToolBody>;
  return <Editor key={img.url} img={img} />;
}

function Editor({ img }: { img: LoadedImage }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [specId, setSpecId] = useState('tr-bio');
  const spec = SPECS.find((s) => s.id === specId)!;
  const W = mmToPx(spec.wMm);
  const H = mmToPx(spec.hMm);
  // View transform: zoom relative to "cover", plus pan in output pixels.
  const [zoom, setZoom] = useState(1.6);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [bright, setBright] = useState(100);
  const [sheet, setSheet] = useState('10x15');
  const [cut, setCut] = useState(true);
  const [bg, setBg] = useState('#ffffff');
  const view = useRef<HTMLCanvasElement>(null);
  const VIEW_H = 420;
  const k = VIEW_H / H;

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const cover = Math.max(w / img.bmp.width, h / img.bmp.height) * zoom;
    const dw = img.bmp.width * cover;
    const dh = img.bmp.height * cover;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.filter = `brightness(${bright}%)`;
    ctx.drawImage(img.bmp, (w - dw) / 2 + pan.x * (w / W), (h - dh) / 2 + pan.y * (h / H), dw, dh);
    ctx.filter = 'none';
  };

  const photo = () => {
    const [c, ctx] = canvasOf(W, H);
    draw(ctx, W, H);
    return c;
  };

  useEffect(() => {
    const v = view.current!;
    v.width = W * k;
    v.height = H * k;
    const ctx = v.getContext('2d')!;
    draw(ctx, v.width, v.height);
    // Head guide: crown-to-chin band and eye line.
    const [lo, hi] = spec.head;
    const top = v.height * 0.08;
    ctx.strokeStyle = 'rgb(180 227 61 / 0.9)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    const hh = (v.height * (lo + hi)) / 2;
    ctx.beginPath();
    ctx.ellipse(v.width / 2, top + hh / 2, hh * 0.37, hh / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgb(180 227 61 / 0.45)';
    for (const y of [top, top + v.height * lo, top + v.height * hi]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(v.width, y);
      ctx.stroke();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, pan, bright, specId, bg]);

  const drag = (e: React.PointerEvent) => {
    const sx = e.clientX;
    const sy = e.clientY;
    const start = pan;
    const move = (ev: PointerEvent) => setPan({ x: start.x + (ev.clientX - sx) / k, y: start.y + (ev.clientY - sy) / k });
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const saveSingle = async () => downloadBlob(await encode(photo(), 'image/jpeg', 0.95), `biometric-${spec.wMm}x${spec.hMm}.jpg`, 'image/jpeg');
  const s = SHEETS.find((x) => x.id === sheet)!;
  const lay = layout(s.wMm, s.hMm, spec.wMm, spec.hMm, 3);
  const saveSheet = async () => {
    const [c, ctx] = canvasOf(mmToPx(s.wMm), mmToPx(s.hMm));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    const p = photo();
    for (let r = 0; r < lay.rows; r++)
      for (let col = 0; col < lay.cols; col++) {
        const x = mmToPx(lay.offX + col * (spec.wMm + 3));
        const y = mmToPx(lay.offY + r * (spec.hMm + 3));
        ctx.drawImage(p, x, y, W, H);
        if (cut) {
          ctx.strokeStyle = '#bbb';
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 0.5, y - 0.5, W + 1, H + 1);
        }
      }
    downloadBlob(await encode(c, 'image/jpeg', 0.95), `print-${s.id}-${lay.count}x.jpg`, 'image/jpeg');
  };

  return (
    <ToolBody>
      <Toolbar>
        <Select value={specId} onChange={(v) => { setSpecId(v); setPan({ x: 0, y: 0 }); }} options={SPECS.map((x) => ({ value: x.id, label: `${x.name[lang]} · ${x.wMm}×${x.hMm} mm` }))} />
      </Toolbar>
      <div className="grid gap-3 lg:grid-cols-[auto_1fr]">
        <Panel bodyClassName="p-3">
          <canvas ref={view} onPointerDown={drag} onWheel={(e) => setZoom((z) => Math.min(6, Math.max(1, z * (e.deltaY < 0 ? 1.05 : 0.95))))} className="cursor-grab touch-none rounded-sm shadow-lg active:cursor-grabbing" />
        </Panel>
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Hizala' : 'Align'} bodyClassName="flex flex-col gap-3 p-3">
            <p className="text-xs text-muted">{tr ? 'Fotoğrafı sürükle, tekerlekle yakınlaştır. Yüz ovalin içinde, çene ve tepe alttaki iki çizgi arasında kalmalı; gözler yaklaşık üstten üçte birde.' : 'Drag the photo and scroll to zoom. Keep the face in the oval, with chin and crown between the lower guide lines.'}</p>
            <label className="flex items-center gap-2 text-xs text-muted">
              {tr ? 'Yakınlık' : 'Zoom'}
              <input type="range" min={1} max={6} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="flex-1 accent-(--accent)" />
            </label>
            <label className="flex items-center gap-2 text-xs text-muted">
              {tr ? 'Parlaklık' : 'Brightness'}
              <input type="range" min={70} max={140} value={bright} onChange={(e) => setBright(+e.target.value)} className="flex-1 accent-(--accent)" />
            </label>
            <ColorSwatch value={bg} onChange={setBg} label={tr ? 'Kenar dolgu rengi' : 'Edge fill colour'} />
          </Panel>
          <Panel label={tr ? 'Kaydet' : 'Save'} bodyClassName="flex flex-col gap-3 p-3">
            <Toolbar>
              <Button variant="accent" onClick={() => void saveSingle()}>{tr ? 'Tek fotoğraf' : 'Single photo'} ({W}×{H})</Button>
            </Toolbar>
            <Toolbar>
              <Select value={sheet} onChange={setSheet} options={SHEETS.map((x) => ({ value: x.id, label: x.name }))} />
              <Toggle checked={cut} onChange={setCut} label={tr ? 'Kesim çizgisi' : 'Cut lines'} />
              <Button onClick={() => void saveSheet()}>{tr ? `Baskı sayfası (${lay.count} adet)` : `Print sheet (${lay.count} copies)`}</Button>
            </Toolbar>
            <Status items={[`${DPI} DPI`, tr ? 'Fotoğrafçıda “ölçeklemeden, %100” bastırın' : 'Print at 100% with no scaling']} />
          </Panel>
        </div>
      </div>
    </ToolBody>
  );
}
