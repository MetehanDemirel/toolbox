import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, downloadBlob, Button, DropZone, formatBytes, NumField, Panel, Segmented, SendTo, Split, Status, Toggle, ToolBody, Toolbar, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { svgDataUri, toJsx } from './core';

type Out = 'svg' | 'uri' | 'base64' | 'jsx';

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Illustrator -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="24px" height="24px" viewBox="0 0 24 24">
  <g id="Layer_1">
    <path fill="#B4E33D" stroke="none" d="M 12.000 2.000 L 22.000 12.000 L 12.000 22.000 L 2.000 12.000 Z"/>
  </g>
</svg>`;

export default function SvgOptimizer({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [src, setSrc, demo] = useSample(SAMPLE);
  const [precision, setPrecision] = useState(2);
  const [multipass, setMultipass] = useState(true);
  const [keepIds, setKeepIds] = useState(false);
  const [out, setOut] = useState<Out>('svg');
  const [result, setResult] = useState<{ svg: string; error?: string }>({ svg: '' });

  useEffect(() => {
    if (input?.text && /<svg/i.test(input.text)) setSrc(input.text);
    const f = input?.files?.find((x) => x.type === 'image/svg+xml' || x.name.endsWith('.svg'));
    if (f) void f.text().then(setSrc);
  }, [input]);

  useEffect(() => {
    let live = true;
    void import('svgo/browser').then(({ optimize }) => {
      try {
        const r = optimize(src, {
          multipass,
          floatPrecision: precision,
          plugins: [{ name: 'preset-default', params: { overrides: { cleanupIds: keepIds ? false : {}, removeViewBox: false } } } as never, 'removeDimensions', 'sortAttrs'],
        });
        if (live) setResult({ svg: r.data });
      } catch (e) {
        if (live) setResult({ svg: '', error: (e as Error).message.split('\n')[0] });
      }
    });
    return () => {
      live = false;
    };
  }, [src, precision, multipass, keepIds]);

  const text = useMemo(() => {
    const s = result.svg;
    if (!s) return '';
    if (out === 'uri') return svgDataUri(s);
    if (out === 'base64') return `data:image/svg+xml;base64,${btoa(String.fromCharCode(...new TextEncoder().encode(s)))}`;
    if (out === 'jsx') return toJsx(s);
    return s;
  }, [result.svg, out]);

  const before = new TextEncoder().encode(src).length;
  const after = new TextEncoder().encode(result.svg).length;

  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Ondalık hassasiyet' : 'Precision'} value={precision} onChange={(n) => setPrecision(Math.max(0, Math.min(8, Math.round(n))))} className="w-14" />
        <Toggle checked={multipass} onChange={setMultipass} label={tr ? 'Çok geçişli' : 'Multipass'} />
        <Toggle checked={keepIds} onChange={setKeepIds} label={tr ? 'ID’leri koru' : 'Keep IDs'} />
        {result.svg && <Status tone="ok" items={[`${formatBytes(before)} → ${formatBytes(after)}`, `−${Math.round((1 - after / before) * 100)}%`]} />}
        {result.error && <Status tone="err" items={[result.error]} />}
      </Toolbar>
      <Split>
        <div className="flex min-h-0 flex-col gap-3">
          <DropZone accept=".svg,image/svg+xml" onFiles={(f) => void f[0].text().then(setSrc)} hint={tr ? 'SVG dosyası bırak veya aşağıya yapıştır' : 'Drop an SVG or paste below'} className="py-3" />
          <Panel label={tr ? 'Girdi' : 'Input'} className="flex-1"><CodeArea value={src} data-demo={demo || undefined} onChange={(e) => setSrc(e.target.value)} /></Panel>
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Panel bodyClassName="grid h-40 place-items-center bg-[repeating-conic-gradient(var(--surface-2)_0_25%,var(--surface)_0_50%)] bg-[length:16px_16px] p-3">
            {result.svg && <img src={svgDataUri(result.svg)} alt="" className="max-h-full max-w-full" style={{ minWidth: 48 }} />}
          </Panel>
          <Panel
            className="flex-1"
            label={<Segmented id="sout" value={out} onChange={setOut} options={[{ value: 'svg', label: 'SVG' }, { value: 'uri', label: 'Data URI' }, { value: 'base64', label: 'Base64' }, { value: 'jsx', label: 'React' }]} />}
            actions={<><CopyButton text={text} /><Button variant="ghost" onClick={() => downloadBlob(result.svg, 'optimized.svg', 'image/svg+xml')}>{tr ? 'İndir' : 'Download'}</Button><SendTo payload={() => ({ type: 'text', text, from: 'svg-optimizer' })} /></>}
          >
            <CodeArea value={text} readOnly />
          </Panel>
        </div>
      </Split>
    </ToolBody>
  );
}
