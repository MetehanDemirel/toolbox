import { useEffect, useRef, useState } from 'react';
import { ClipboardCopy } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, downloadBlob, DropZone, Input, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage, type LoadedImage } from '@/design/useImage';
import { canvasOf, roundRect } from '@/lib/image';
import { GRADIENTS } from '@/design/gradients';
import type { ToolProps } from '@/lib/types';

const BACKGROUNDS = GRADIENTS;

type Frame = 'none' | 'mac' | 'browser';
type Ratio = 'auto' | '16:9' | '4:3' | '1:1';

export default function ScreenshotBeautifier({ input }: ToolProps) {
  const { lang } = useI18n();
  const { img, load } = useImage(input);
  if (!img) return <ToolBody><DropZone accept="image/*" onFiles={(f) => void load(f[0])} hint={lang === 'tr' ? 'Ekran görüntüsü bırak veya Ctrl+V ile yapıştır' : 'Drop a screenshot or paste with Ctrl+V'} className="py-16" /></ToolBody>;
  return <Editor img={img} onNew={load} />;
}

function Editor({ img, onNew }: { img: LoadedImage; onNew: (f: File) => void }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [bg, setBg] = useState(0);
  const [pad, setPad] = useState(64);
  const [radius, setRadius] = useState(12);
  const [shadow, setShadow] = useState(40);
  const [frame, setFrame] = useState<Frame>('mac');
  const [ratio, setRatio] = useState<Ratio>('auto');
  const [url, setUrl] = useState('toolbox.local');
  const [copied, setCopied] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  const render = () => {
    const { width: iw, height: ih } = img.bmp;
    const bar = frame === 'none' ? 0 : Math.round(Math.max(28, iw * 0.028));
    const cw = iw;
    const ch = ih + bar;
    let W = cw + pad * 2;
    let H = ch + pad * 2;
    const r = ratio === 'auto' ? null : ratio.split(':').map(Number);
    if (r) {
      const target = r[0] / r[1];
      if (W / H < target) W = Math.round(H * target);
      else H = Math.round(W / target);
    }
    const [c, ctx] = canvasOf(W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, BACKGROUNDS[bg][0]);
    g.addColorStop(1, BACKGROUNDS[bg][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const x = (W - cw) / 2;
    const y = (H - ch) / 2;
    ctx.save();
    ctx.shadowColor = `rgb(0 0 0 / ${shadow / 100})`;
    ctx.shadowBlur = shadow * 1.2;
    ctx.shadowOffsetY = shadow / 3;
    roundRect(ctx, x, y, cw, ch, radius);
    ctx.fillStyle = frame === 'browser' ? '#f1f3f4' : '#2b2d31';
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, cw, ch, radius);
    ctx.clip();
    if (bar) {
      ctx.fillStyle = frame === 'browser' ? '#e8eaed' : '#2b2d31';
      ctx.fillRect(x, y, cw, bar);
      const d = bar * 0.38;
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x + bar * 0.6 + i * d * 1.6, y + bar / 2, d / 2, 0, Math.PI * 2);
        ctx.fill();
      });
      if (frame === 'browser') {
        const uw = Math.min(cw * 0.5, 600);
        roundRect(ctx, x + (cw - uw) / 2, y + bar * 0.18, uw, bar * 0.64, bar * 0.32);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.fillStyle = '#5f6368';
        ctx.font = `${bar * 0.38}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(url, x + cw / 2, y + bar / 2);
      }
    }
    ctx.drawImage(img.bmp, x, y + bar);
    ctx.restore();
    return c;
  };

  useEffect(() => {
    const c = render();
    const v = view.current!;
    const k = Math.min(1, (v.parentElement!.clientWidth - 24) / c.width, 560 / c.height);
    v.width = c.width * k;
    v.height = c.height * k;
    v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    setFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, bg, pad, radius, shadow, frame, ratio, url]);

  const blob = () => new Promise<Blob>((res) => render().toBlob((b) => res(b!), 'image/png'));
  const copy = async () => {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  const save = async () => {
    const b = await blob();
    const f = new File([b], 'screenshot.png', { type: 'image/png' });
    setFile(f);
    downloadBlob(f, f.name, f.type);
  };

  const range = (label: string, v: number, set: (n: number) => void, max: number) => (
    <label className="flex items-center gap-2 text-xs text-muted">
      <span className="w-16">{label}</span>
      <input type="range" min={0} max={max} value={v} onChange={(e) => set(+e.target.value)} className="flex-1 accent-(--accent)" />
    </label>
  );

  return (
    <ToolBody>
      <div className="grid gap-3 lg:grid-cols-[1fr_280px]">
        <Panel bodyClassName="grid place-items-center p-3"><canvas ref={view} className="max-w-full" /></Panel>
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Arka plan' : 'Background'} bodyClassName="grid grid-cols-4 gap-2 p-3">
            {BACKGROUNDS.map((b, i) => (
              <button key={i} type="button" aria-label={`${b[0]} → ${b[1]}`} onClick={() => setBg(i)} className={cx('h-10 rounded-md border-2', i === bg ? 'border-accent' : 'border-transparent')} style={{ background: `linear-gradient(135deg, ${b[0]}, ${b[1]})` }} />
            ))}
          </Panel>
          <Panel label={tr ? 'Çerçeve' : 'Frame'} bodyClassName="flex flex-col gap-3 p-3">
            <Segmented id="frame" value={frame} onChange={setFrame} options={[{ value: 'none', label: tr ? 'Yok' : 'None' }, { value: 'mac', label: 'macOS' }, { value: 'browser', label: tr ? 'Tarayıcı' : 'Browser' }]} />
            {frame === 'browser' && <Input value={url} onChange={(e) => setUrl(e.target.value)} />}
            {range(tr ? 'Boşluk' : 'Padding', pad, setPad, 200)}
            {range(tr ? 'Köşe' : 'Radius', radius, setRadius, 40)}
            {range(tr ? 'Gölge' : 'Shadow', shadow, setShadow, 100)}
            <Segmented id="ratio" value={ratio} onChange={setRatio} options={(['auto', '16:9', '4:3', '1:1'] as Ratio[]).map((v) => ({ value: v, label: v === 'auto' ? (tr ? 'Otomatik' : 'Auto') : v }))} />
          </Panel>
          <Toolbar>
            <Button variant="accent" onClick={() => void save()}>PNG</Button>
            <Button onClick={() => void copy()}><ClipboardCopy size={13} /> {copied ? (tr ? 'Kopyalandı' : 'Copied') : tr ? 'Panoya kopyala' : 'Copy image'}</Button>
            {file && <SendTo payload={() => ({ type: 'image', files: [file], from: 'screenshot-beautifier' })} />}
          </Toolbar>
          <label className="cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'Başka görsel aç' : 'Open another'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onNew(e.target.files[0])} /></label>
          <Status items={[`${img.bmp.width}×${img.bmp.height}`]} />
        </div>
      </div>
    </ToolBody>
  );
}
