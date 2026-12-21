import { useBusy } from '@/design/useBusy';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, ColorSwatch, CopyButton, cx, downloadBlob, DropZone, Input, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { canvasOf, loadBitmap, roundRect } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { buildIco, HTML, manifest } from './core';

type Source = 'image' | 'text';

export default function FaviconPack({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [source, setSource] = useState<Source>('text');
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [svgText, setSvgText] = useState<string | null>(null);
  const [text, setText] = useState('tb');
  const [fg, setFg] = useState('#1a2a05');
  const [bg, setBg] = useState('#b4e33d');
  const [shape, setShape] = useState<'square' | 'rounded' | 'circle'>('rounded');
  const [name, setName] = useState('toolbox');
  const [busy, setBusy] = useBusy();
  const previews = useRef<(HTMLCanvasElement | null)[]>([]);

  const take = async (f?: File) => {
    if (!f) return;
    setSource('image');
    setSvgText(f.type === 'image/svg+xml' || f.name.endsWith('.svg') ? await f.text() : null);
    setBmp(await loadBitmap(f));
  };
  useEffect(() => {
    void take(input?.files?.[0]);
  }, [input]);

  /** Draw the icon at `size`; `pad` shrinks the art inside the safe zone (maskable icons). */
  const draw = (size: number, pad = 0) => {
    const [c, ctx] = canvasOf(size, size);
    const r = shape === 'circle' ? size / 2 : shape === 'rounded' ? size * 0.22 : 0;
    if (source === 'text' || pad) {
      ctx.fillStyle = bg;
      if (pad) ctx.fillRect(0, 0, size, size);
      else {
        roundRect(ctx, 0, 0, size, size, r);
        ctx.fill();
      }
    }
    const inner = size * (1 - pad * 2);
    const o = size * pad;
    if (source === 'image' && bmp) {
      ctx.save();
      if (!pad && r) {
        roundRect(ctx, 0, 0, size, size, r);
        ctx.clip();
      }
      const k = Math.min(inner / bmp.width, inner / bmp.height);
      ctx.drawImage(bmp, o + (inner - bmp.width * k) / 2, o + (inner - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      ctx.restore();
    } else {
      const t = text.slice(0, 3);
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${(inner * (t.length > 2 ? 0.42 : t.length > 1 ? 0.52 : 0.68))}px "Geist Variable", system-ui, sans-serif`;
      ctx.fillText(t, size / 2, size / 2 + inner * 0.03);
    }
    return c;
  };

  const SIZES = [16, 32, 48, 180, 192, 512];
  useEffect(() => {
    void document.fonts.ready.then(() =>
      SIZES.forEach((s, i) => {
        const v = previews.current[i];
        if (!v) return;
        v.width = v.height = Math.min(s, 96);
        v.getContext('2d')!.drawImage(draw(s), 0, 0, v.width, v.height);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, bmp, text, fg, bg, shape]);

  const png = (c: HTMLCanvasElement) => new Promise<Uint8Array>((res) => c.toBlob((b) => void b!.arrayBuffer().then((a) => res(new Uint8Array(a))), 'image/png'));

  const build = async () => {
    setBusy(true);
    const { zipSync, strToU8 } = await import('fflate');
    const ico = buildIco(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await png(draw(size)) }))));
    const files: Record<string, Uint8Array> = {
      'favicon.ico': ico,
      'apple-touch-icon.png': await png(draw(180, shape === 'square' ? 0 : 0.0001)),
      'icon-192.png': await png(draw(192)),
      'icon-512.png': await png(draw(512)),
      'icon-maskable-512.png': await png(draw(512, 0.1)),
      'site.webmanifest': strToU8(manifest(name, name.slice(0, 12), bg, bg)),
      'snippet.html': strToU8(HTML),
    };
    const svg =
      svgText ??
      (source === 'text'
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${shape === 'circle' ? 50 : shape === 'rounded' ? 22 : 0}" fill="${bg}"/><text x="50" y="53" font-family="system-ui,sans-serif" font-weight="700" font-size="${text.length > 2 ? 42 : text.length > 1 ? 52 : 68}" fill="${fg}" text-anchor="middle" dominant-baseline="central">${text.slice(0, 3).replace(/[<&>]/g, '')}</text></svg>`
        : null);
    if (svg) files['icon.svg'] = strToU8(svg);
    downloadBlob(new Blob([zipSync(files)]), 'favicons.zip', 'application/zip');
    setBusy(false);
  };

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="fsrc" value={source} onChange={setSource} options={[{ value: 'text', label: tr ? 'Harf / emoji' : 'Letters / emoji' }, { value: 'image', label: tr ? 'Görsel / SVG' : 'Image / SVG' }]} />
        {source === 'text' && <Input value={text} onChange={(e) => setText(e.target.value)} className="w-20 text-center" maxLength={3} />}
        <ColorSwatch value={bg} onChange={setBg} label={tr ? 'Arka plan' : 'Background'} />
        {source === 'text' && <ColorSwatch value={fg} onChange={setFg} label={tr ? 'Yazı' : 'Text'} />}
        <Segmented id="fshape" value={shape} onChange={setShape} options={[{ value: 'square', label: tr ? 'Kare' : 'Square' }, { value: 'rounded', label: tr ? 'Yuvarlak köşe' : 'Rounded' }, { value: 'circle', label: tr ? 'Daire' : 'Circle' }]} />
      </Toolbar>
      {source === 'image' && <DropZone accept="image/*,.svg" onFiles={(f) => void take(f[0])} hint={tr ? 'Logo bırak (kare SVG veya 512px+ PNG ideal)' : 'Drop a logo (square SVG or 512px+ PNG works best)'} className="py-6" />}
      <Panel label={tr ? 'Önizleme' : 'Preview'} bodyClassName="flex flex-wrap items-end gap-6 p-4">
        {SIZES.map((s, i) => (
          <div key={s} className="flex flex-col items-center gap-1">
            <canvas ref={(el) => { previews.current[i] = el; }} className={cx('rounded-sm', s <= 48 && '[image-rendering:pixelated]')} style={{ width: Math.min(s, 96) * (s <= 48 ? 2 : 1), height: Math.min(s, 96) * (s <= 48 ? 2 : 1) }} />
            <span className="font-mono text-2xs text-faint">{s}</span>
          </div>
        ))}
        <div className="flex items-center gap-2 rounded-t-md border border-b-0 border-line bg-surface-2 px-3 py-1.5 text-xs">
          <canvas ref={(el) => { previews.current[6] = el; if (el) { el.width = el.height = 16; el.getContext('2d')!.drawImage(draw(32), 0, 0, 16, 16); } }} className="size-4" />
          {name}
        </div>
      </Panel>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel label={tr ? 'Paket' : 'Package'} bodyClassName="flex flex-col gap-3 p-3">
          <Toolbar>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={tr ? 'Site adı' : 'Site name'} />
            <Button variant="accent" disabled={busy || (source === 'image' && !bmp)} onClick={() => void build()}>{tr ? 'ZIP indir' : 'Download ZIP'}</Button>
          </Toolbar>
          <Status items={['favicon.ico (16/32/48)', 'apple-touch-icon', '192/512', 'maskable', 'site.webmanifest']} />
        </Panel>
        <Panel label="HTML" actions={<CopyButton text={HTML} />}><CodeArea value={HTML} readOnly className="min-h-24" /></Panel>
      </div>
    </ToolBody>
  );
}
