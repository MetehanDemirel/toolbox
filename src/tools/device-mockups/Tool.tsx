import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, downloadBlob, DropZone, Panel, Segmented, SendTo, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { useImage } from '@/design/useImage';
import { canvasOf, roundRect } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { coverSrc } from '@/tools/collage/core';

type Device = 'phone' | 'tablet' | 'laptop' | 'monitor' | 'browser';
type Finish = 'dark' | 'silver';

/** Screen size per device (px at export scale) plus frame geometry. */
const DEV: Record<Device, { sw: number; sh: number; bezel: number; radius: number; screenR: number }> = {
  phone: { sw: 1170, sh: 2532, bezel: 54, radius: 190, screenR: 140 },
  tablet: { sw: 2048, sh: 2732, bezel: 90, radius: 120, screenR: 40 },
  laptop: { sw: 2560, sh: 1600, bezel: 70, radius: 48, screenR: 8 },
  monitor: { sw: 2560, sh: 1440, bezel: 60, radius: 30, screenR: 6 },
  browser: { sw: 2400, sh: 1500, bezel: 0, radius: 24, screenR: 0 },
};

export default function DeviceMockups({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [dev, setDev] = useState<Device>('phone');
  const [finish, setFinish] = useState<Finish>('dark');
  const [landscape, setLandscape] = useState(false);
  const [transparent, setTransparent] = useState(true);
  const [bg, setBg] = useState('#eef1f5');
  const [file, setFile] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  const render = () => {
    const d = DEV[dev];
    const rot = landscape && (dev === 'phone' || dev === 'tablet');
    const sw = rot ? d.sh : d.sw;
    const sh = rot ? d.sw : d.sh;
    const bar = dev === 'browser' ? 90 : 0;
    const fw = sw + d.bezel * 2;
    const fh = sh + d.bezel * 2 + bar;
    const base = dev === 'laptop' ? fw * 0.06 : dev === 'monitor' ? fh * 0.32 : 0;
    const extraW = dev === 'laptop' ? fw * 0.14 : 0;
    const margin = 120;
    const W = fw + extraW + margin * 2;
    const H = fh + base + margin * 2;
    const [c, ctx] = canvasOf(W, H);
    if (!transparent) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    }
    const x = (W - fw) / 2;
    const y = margin;
    const body = finish === 'dark' ? '#16181c' : '#d9dce1';
    const edge = finish === 'dark' ? '#3a3d44' : '#b6bac2';
    ctx.save();
    ctx.shadowColor = 'rgb(0 0 0 / 0.28)';
    ctx.shadowBlur = 80;
    ctx.shadowOffsetY = 40;
    roundRect(ctx, x, y, fw, fh, d.radius);
    ctx.fillStyle = dev === 'browser' ? '#f1f3f4' : body;
    ctx.fill();
    ctx.restore();
    if (dev !== 'browser') {
      ctx.lineWidth = 6;
      ctx.strokeStyle = edge;
      roundRect(ctx, x + 3, y + 3, fw - 6, fh - 6, d.radius - 3);
      ctx.stroke();
    }
    if (dev === 'browser') {
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x + 50 + i * 40, y + bar / 2, 13, 0, Math.PI * 2);
        ctx.fill();
      });
      roundRect(ctx, x + fw * 0.25, y + 20, fw * 0.5, bar - 40, 25);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    const sx = x + d.bezel;
    const sy = y + d.bezel + bar;
    ctx.save();
    roundRect(ctx, sx, sy, sw, sh, d.screenR);
    ctx.clip();
    ctx.fillStyle = '#000';
    ctx.fillRect(sx, sy, sw, sh);
    if (img) {
      const s = coverSrc(img.bmp.width, img.bmp.height, sw, sh);
      ctx.drawImage(img.bmp, s.x, s.y, s.w, s.h, sx, sy, sw, sh);
    }
    ctx.restore();
    if (dev === 'phone') {
      // Dynamic-island style cut-out.
      const iw = (rot ? sh : sw) * 0.3;
      ctx.fillStyle = '#000';
      if (rot) roundRect(ctx, sx + 36, sy + (sh - iw) / 2, 100, iw, 50);
      else roundRect(ctx, sx + (sw - iw) / 2, sy + 36, iw, 100, 50);
      ctx.fill();
    }
    if (dev === 'laptop') {
      const by = y + fh;
      ctx.fillStyle = finish === 'dark' ? '#2a2d33' : '#c5c9d0';
      ctx.beginPath();
      ctx.moveTo(x - extraW / 2, by);
      ctx.lineTo(x + fw + extraW / 2, by);
      ctx.lineTo(x + fw + extraW / 2 - 30, by + base);
      ctx.lineTo(x - extraW / 2 + 30, by + base);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = finish === 'dark' ? '#111' : '#a8adb5';
      roundRect(ctx, x + fw / 2 - fw * 0.08, by, fw * 0.16, base * 0.3, 10);
      ctx.fill();
    }
    if (dev === 'monitor') {
      ctx.fillStyle = body;
      ctx.fillRect(x + fw / 2 - fw * 0.05, y + fh, fw * 0.1, base * 0.8);
      roundRect(ctx, x + fw / 2 - fw * 0.17, y + fh + base * 0.78, fw * 0.34, base * 0.12, 20);
      ctx.fill();
    }
    return c;
  };

  useEffect(() => {
    const c = render();
    const v = view.current!;
    const k = Math.min((v.parentElement!.clientWidth - 24) / c.width, 560 / c.height);
    v.width = c.width * k;
    v.height = c.height * k;
    v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    setFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, dev, finish, landscape, transparent, bg]);

  const save = () =>
    render().toBlob((b) => {
      if (!b) return;
      const f = new File([b], `mockup-${dev}.png`, { type: 'image/png' });
      setFile(f);
      downloadBlob(f, f.name, f.type);
    }, 'image/png');

  return (
    <ToolBody>
      {!img && <DropZone accept="image/*" onFiles={(f) => void load(f[0])} hint={tr ? 'Uygulama veya site ekran görüntüsü bırak' : 'Drop an app or website screenshot'} className="py-6" />}
      <Toolbar>
        <Segmented id="dev" value={dev} onChange={setDev} options={[{ value: 'phone', label: tr ? 'Telefon' : 'Phone' }, { value: 'tablet', label: 'Tablet' }, { value: 'laptop', label: 'Laptop' }, { value: 'monitor', label: tr ? 'Monitör' : 'Monitor' }, { value: 'browser', label: tr ? 'Tarayıcı' : 'Browser' }]} />
        {dev !== 'browser' && <Segmented id="fin" value={finish} onChange={setFinish} options={[{ value: 'dark', label: tr ? 'Koyu' : 'Dark' }, { value: 'silver', label: tr ? 'Gümüş' : 'Silver' }]} />}
        {(dev === 'phone' || dev === 'tablet') && <Toggle checked={landscape} onChange={setLandscape} label={tr ? 'Yatay' : 'Landscape'} />}
        <Toggle checked={transparent} onChange={setTransparent} label={tr ? 'Saydam arka plan' : 'Transparent'} />
        {!transparent && <ColorSwatch value={bg} onChange={setBg} />}
        <Button variant="accent" onClick={save}>PNG</Button>
        {file && <SendTo payload={() => ({ type: 'image', files: [file], from: 'device-mockups' })} />}
        {img && <label className="cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'Görseli değiştir' : 'Change image'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void load(e.target.files[0])} /></label>}
      </Toolbar>
      <Panel bodyClassName="grid place-items-center bg-[repeating-conic-gradient(var(--surface-2)_0_25%,var(--surface)_0_50%)] bg-[length:16px_16px] p-3">
        <canvas ref={view} className="max-w-full" />
      </Panel>
    </ToolBody>
  );
}
