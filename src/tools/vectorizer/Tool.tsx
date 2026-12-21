import { useBusy } from '@/design/useBusy';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, downloadBlob, DropZone, formatBytes, NumField, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage } from '@/design/useImage';
import { canvasOf, fitSize } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

type Preset = 'logo' | 'poster' | 'detailed' | 'bw';

export default function Vectorizer({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { img, load } = useImage(input);
  const [preset, setPreset] = useState<Preset>('logo');
  const [colors, setColors] = useState(8);
  const [svg, setSvg] = useState('');
  const [busy, setBusy] = useBusy();
  const [ms, setMs] = useState(0);

  useEffect(() => {
    if (!img) return;
    let live = true;
    setBusy(true);
    // Let the spinner paint before the synchronous trace blocks the thread.
    const id = setTimeout(async () => {
      // @ts-expect-error untyped module
      const { default: Tracer } = await import('imagetracerjs');
      const { w, h } = fitSize(img.bmp.width, img.bmp.height, 900, 900);
      const [, ctx] = canvasOf(w, h);
      if (preset === 'bw') ctx.filter = 'grayscale(1) contrast(1.6)';
      ctx.drawImage(img.bmp, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      const t = performance.now();
      const base = { logo: 'default', poster: 'posterized2', detailed: 'detailed', bw: 'default' }[preset];
      const opts = { ...Tracer.optionpresets[base], numberofcolors: preset === 'bw' ? 2 : colors, ltres: preset === 'detailed' ? 0.5 : 1, qtres: preset === 'detailed' ? 0.5 : 1, pathomit: preset === 'detailed' ? 4 : 10, roundcoords: 1, viewbox: true, strokewidth: 0, blurradius: preset === 'poster' ? 2 : 0, blurdelta: 20 };
      const out: string = Tracer.imagedataToSVG(data, opts);
      if (live) {
        setSvg(out);
        setMs(performance.now() - t);
        setBusy(false);
      }
    }, 30);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [img, preset, colors]);

  return (
    <ToolBody>
      <DropZone accept="image/*" onFiles={(f) => void load(f[0])} hint={tr ? 'Logo, çizim veya simge bırak (az renkli görseller en iyi sonucu verir)' : 'Drop a logo, drawing or icon (flat images trace best)'} className="py-6" />
      <Toolbar>
        <Segmented id="vp" value={preset} onChange={setPreset} options={[{ value: 'logo', label: 'Logo' }, { value: 'poster', label: tr ? 'Poster' : 'Poster' }, { value: 'detailed', label: tr ? 'Detaylı' : 'Detailed' }, { value: 'bw', label: tr ? 'Siyah-beyaz' : 'Black & white' }]} />
        {preset !== 'bw' && <NumField lang={lang} label={tr ? 'Renk sayısı' : 'Colours'} value={colors} onChange={(n) => setColors(Math.max(2, Math.min(64, Math.round(n))))} className="w-16" />}
        <Status items={[busy ? (tr ? 'İzleniyor…' : 'Tracing…') : svg && `${formatBytes(svg.length)} SVG`, !busy && svg && `${Math.round(ms)} ms`]} />
      </Toolbar>
      {img && (
        <Split>
          <Panel label={tr ? 'Orijinal' : 'Original'} bodyClassName="grid place-items-center p-3"><img src={img.url} alt="" className="max-h-[60vh] max-w-full" /></Panel>
          <Panel
            label="SVG"
            actions={svg && <><CopyButton text={svg} /><Button variant="ghost" onClick={() => downloadBlob(svg, 'traced.svg', 'image/svg+xml')}>{tr ? 'İndir' : 'Download'}</Button><SendTo payload={() => ({ type: 'text', text: svg, from: 'vectorizer' })} /></>}
            bodyClassName="grid place-items-center bg-white p-3"
          >
            {svg && <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} alt="" className="max-h-[60vh] max-w-full" />}
          </Panel>
        </Split>
      )}
    </ToolBody>
  );
}
