import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, ColorSwatch, CopyButton, cx, downloadBlob, Field, Input, Panel, SendTo, ToolBody, Toolbar } from '@/design/ui';
import { canvasOf, roundRect } from '@/lib/image';
import { wrap } from '@/tools/meme/core';
import type { ToolProps } from '@/lib/types';

type Tpl = 'bold' | 'split' | 'minimal' | 'grid';
const W = 1200;
const H = 630;

export default function OgCard(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [tpl, setTpl] = useState<Tpl>('bold');
  const [title, setTitle] = useState(tr ? 'Çevrimdışı çalışan 100+ küçük araç' : '100+ small tools that work offline');
  const [sub, setSub] = useState(tr ? 'Hiçbir veri cihazınızdan çıkmaz.' : 'Nothing ever leaves your device.');
  const [site, setSite] = useState('toolbox.local');
  const [accent, setAccent] = useState('#b4e33d');
  const [dark, setDark] = useState('#111315');
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  const render = () => {
    const [c, ctx] = canvasOf(W, H);
    const light = tpl === 'minimal';
    ctx.fillStyle = light ? '#fafafa' : dark;
    ctx.fillRect(0, 0, W, H);
    const fg = light ? '#111' : '#fff';
    let textW = W - 160;
    if (tpl === 'grid') {
      ctx.strokeStyle = 'rgb(255 255 255 / 0.06)';
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      const g = ctx.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, 600);
      g.addColorStop(0, accent + '66');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (tpl === 'bold') {
      ctx.fillStyle = accent;
      ctx.fillRect(0, H - 14, W, 14);
    }
    if (tpl === 'split') {
      textW = W * 0.55 - 120;
      ctx.save();
      ctx.beginPath();
      ctx.rect(W * 0.58, 0, W * 0.42, H);
      ctx.clip();
      if (photo) {
        const k = Math.max((W * 0.42) / photo.width, H / photo.height);
        ctx.drawImage(photo, W * 0.79 - (photo.width * k) / 2, H / 2 - (photo.height * k) / 2, photo.width * k, photo.height * k);
      } else {
        ctx.fillStyle = accent;
        ctx.fillRect(W * 0.58, 0, W * 0.42, H);
      }
      ctx.restore();
    }
    if (tpl === 'minimal') {
      ctx.fillStyle = accent;
      roundRect(ctx, 80, 80, 56, 8, 4);
      ctx.fill();
    }
    ctx.fillStyle = fg;
    ctx.textBaseline = 'alphabetic';
    let fs = 72;
    ctx.font = `700 ${fs}px "Geist Variable", system-ui, sans-serif`;
    let lines = wrap(title, textW, (s) => ctx.measureText(s).width);
    while (lines.length > 3 && fs > 40) {
      fs -= 4;
      ctx.font = `700 ${fs}px "Geist Variable", system-ui, sans-serif`;
      lines = wrap(title, textW, (s) => ctx.measureText(s).width);
    }
    const top = tpl === 'minimal' ? 200 : 170;
    lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, 80, top + i * fs * 1.12));
    ctx.font = `400 30px "Geist Variable", system-ui, sans-serif`;
    ctx.fillStyle = light ? '#555' : 'rgb(255 255 255 / 0.7)';
    wrap(sub, textW, (s) => ctx.measureText(s).width).slice(0, 2).forEach((l, i) => ctx.fillText(l, 80, top + lines.length * fs * 1.12 + 30 + i * 40));
    ctx.font = `500 26px "Geist Mono Variable", monospace`;
    ctx.fillStyle = tpl === 'bold' || tpl === 'grid' ? accent : light ? '#333' : '#ddd';
    let sx = 80;
    if (logo) {
      ctx.drawImage(logo, 80, H - 120, 48, (48 * logo.height) / logo.width);
      sx = 144;
    }
    ctx.fillText(site, sx, H - 84);
    return c;
  };

  useEffect(() => {
    void document.fonts.ready.then(() => {
      const v = view.current!;
      const k = Math.min(1, (v.parentElement!.clientWidth - 24) / W);
      v.width = W * k;
      v.height = H * k;
      v.getContext('2d')!.drawImage(render(), 0, 0, v.width, v.height);
    });
    setFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tpl, title, sub, site, accent, dark, logo, photo]);

  const meta = `<meta property="og:title" content="${title.replace(/"/g, '&quot;')}">
<meta property="og:description" content="${sub.replace(/"/g, '&quot;')}">
<meta property="og:image" content="https://${site}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;

  const pick = (set: (b: ImageBitmap) => void) => (e: React.ChangeEvent<HTMLInputElement>) => e.target.files?.[0] && void createImageBitmap(e.target.files[0]).then(set);

  return (
    <ToolBody>
      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-3">
          <Panel bodyClassName="grid place-items-center p-3"><canvas ref={view} className="max-w-full rounded-md" /></Panel>
          <Toolbar>
            <Button variant="accent" onClick={() => render().toBlob((b) => { if (!b) return; const f = new File([b], 'og.png', { type: 'image/png' }); setFile(f); downloadBlob(f, f.name, f.type); }, 'image/png')}>PNG 1200×630</Button>
            {file && <SendTo payload={() => ({ type: 'image', files: [file], from: 'og-card' })} />}
          </Toolbar>
          <Panel label="HTML meta" actions={<CopyButton text={meta} />}><CodeArea value={meta} readOnly className="min-h-32" /></Panel>
        </div>
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <div className="grid grid-cols-4 gap-1">
            {(['bold', 'split', 'minimal', 'grid'] as Tpl[]).map((t) => (
              <Button key={t} variant={t === tpl ? 'solid' : 'ghost'} onClick={() => setTpl(t)} className={cx('capitalize')}>{t}</Button>
            ))}
          </div>
          <Field label={tr ? 'Başlık' : 'Title'}><CodeArea value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-20 rounded-md border border-line font-sans" /></Field>
          <Field label={tr ? 'Alt başlık' : 'Subtitle'}><Input value={sub} onChange={(e) => setSub(e.target.value)} /></Field>
          <Field label={tr ? 'Site / marka' : 'Site / brand'}><Input value={site} onChange={(e) => setSite(e.target.value)} /></Field>
          <Toolbar>
            <ColorSwatch value={accent} onChange={setAccent} label={tr ? 'Vurgu' : 'Accent'} />
            {tpl !== 'minimal' && <ColorSwatch value={dark} onChange={setDark} label={tr ? 'Zemin' : 'Base'} />}
          </Toolbar>
          <label className="cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'Logo ekle' : 'Add logo'}<input type="file" accept="image/*" className="hidden" onChange={pick(setLogo)} /></label>
          {tpl === 'split' && <label className="cursor-pointer text-xs text-muted hover:text-fg">{tr ? 'Sağ taraf için fotoğraf' : 'Photo for the right side'}<input type="file" accept="image/*" className="hidden" onChange={pick(setPhoto)} /></label>}
        </Panel>
      </div>
    </ToolBody>
  );
}
