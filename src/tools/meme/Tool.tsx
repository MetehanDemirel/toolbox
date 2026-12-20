import { useEffect, useRef, useState } from 'react';
import { ClipboardCopy } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, downloadBlob, DropZone, Field, Panel, Segmented, SendTo, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { useImage } from '@/design/useImage';
import { canvasOf, encode } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { upper, wrap } from './core';

type Style = 'classic' | 'caption';
const FONT = 'Impact, "Anton", "Arial Black", "Helvetica Neue", sans-serif';

export default function Meme({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [style, setStyle] = useState<Style>('classic');
  const [top, setTop] = useState(tr ? 'Bir araç daha mı?' : 'One more tool?');
  const [bottom, setBottom] = useState(tr ? 'Hepsi çevrimdışı' : 'All of them offline');
  const [caps, setCaps] = useState(true);
  const [size, setSize] = useState(10);
  const [file, setFile] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  const render = () => {
    const bmp = img?.bmp;
    const iw = bmp?.width ?? 1080;
    const ih = bmp?.height ?? 1080;
    const W = Math.min(1600, iw);
    const k = W / iw;
    const H = ih * k;
    const fs = (W * size) / 100;
    const t = caps && style === 'classic' ? upper(top, lang) : top;
    const b = caps && style === 'classic' ? upper(bottom, lang) : bottom;
    const probe = canvasOf(1, 1)[1];
    if (style === 'caption') {
      const cfs = fs * 0.6;
      probe.font = `600 ${cfs}px system-ui, sans-serif`;
      const lines = wrap(t, W * 0.92, (s) => probe.measureText(s).width);
      const barH = lines.length * cfs * 1.25 + cfs * 1.2;
      const [c, ctx] = canvasOf(W, H + barH);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, barH);
      ctx.fillStyle = '#000';
      ctx.font = probe.font;
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, W * 0.04, cfs * 0.6 + i * cfs * 1.25));
      if (bmp) ctx.drawImage(bmp, 0, barH, W, H);
      return c;
    }
    const [c, ctx] = canvasOf(W, H);
    if (bmp) ctx.drawImage(bmp, 0, 0, W, H);
    else {
      ctx.fillStyle = '#333';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.font = `${fs}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineJoin = 'round';
    ctx.lineWidth = fs / 7;
    const block = (text: string, fromTop: boolean) => {
      const lines = wrap(text, W * 0.94, (s) => ctx.measureText(s).width);
      const lh = fs * 1.08;
      lines.forEach((l, i) => {
        const y = fromTop ? fs * 0.25 + lh * (i + 0.85) : H - fs * 0.3 - lh * (lines.length - 1 - i);
        ctx.strokeText(l, W / 2, y);
        ctx.fillText(l, W / 2, y);
      });
    };
    if (t.trim()) block(t, true);
    if (b.trim()) block(b, false);
    return c;
  };

  useEffect(() => {
    const c = render();
    const v = view.current!;
    const kk = Math.min(1, 640 / c.width, 600 / c.height);
    v.width = c.width * kk;
    v.height = c.height * kk;
    v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    setFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, style, top, bottom, caps, size, lang]);

  const save = async () => {
    const b = await encode(render(), 'image/jpeg', 0.9);
    const f = new File([b], 'meme.jpg', { type: 'image/jpeg' });
    setFile(f);
    downloadBlob(f, f.name, f.type);
  };

  return (
    <ToolBody>
      {!img && <DropZone accept="image/*,.heic" onFiles={(f) => void load(f[0])} hint={tr ? 'Görsel bırak veya yapıştır' : 'Drop or paste an image'} className="py-6" />}
      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <Panel bodyClassName="grid place-items-center p-3"><canvas ref={view} className="max-w-full shadow-lg" /></Panel>
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <Segmented id="mstyle" value={style} onChange={setStyle} options={[{ value: 'classic', label: tr ? 'Klasik' : 'Classic' }, { value: 'caption', label: tr ? 'Üst yazı' : 'Caption' }]} />
          <Field label={style === 'caption' ? (tr ? 'Yazı' : 'Caption') : tr ? 'Üst yazı' : 'Top text'}>
            <CodeArea value={top} onChange={(e) => setTop(e.target.value)} className="min-h-16 rounded-md border border-line font-sans" />
          </Field>
          {style === 'classic' && (
            <Field label={tr ? 'Alt yazı' : 'Bottom text'}>
              <CodeArea value={bottom} onChange={(e) => setBottom(e.target.value)} className="min-h-16 rounded-md border border-line font-sans" />
            </Field>
          )}
          <label className="flex items-center gap-2 text-xs text-muted">
            {tr ? 'Yazı boyutu' : 'Text size'}
            <input type="range" min={4} max={18} step={0.5} value={size} onChange={(e) => setSize(+e.target.value)} className="flex-1 accent-(--accent)" />
          </label>
          {style === 'classic' && <Toggle checked={caps} onChange={setCaps} label={tr ? 'BÜYÜK HARF' : 'ALL CAPS'} />}
          <Toolbar>
            <Button variant="accent" onClick={() => void save()}>JPG</Button>
            <Button onClick={() => void navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise<Blob>((r) => render().toBlob((b) => r(b!), 'image/png')) })])}>
              <ClipboardCopy size={13} /> {tr ? 'Kopyala' : 'Copy'}
            </Button>
            {file && <SendTo payload={() => ({ type: 'image', files: [file], from: 'meme' })} />}
            {img && <label className="cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'Görseli değiştir' : 'Change image'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void load(e.target.files[0])} /></label>}
          </Toolbar>
        </Panel>
      </div>
    </ToolBody>
  );
}
