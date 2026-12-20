import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, CopyButton, cx, downloadBlob, NumField, Panel, Split, ToolBody, Toolbar } from '@/design/ui';
import { dataUri, KINDS, tile, type Kind, type PatOpts } from './core';

const NAMES: Record<Kind, [string, string]> = {
  dots: ['Noktalar', 'Dots'],
  grid: ['Izgara', 'Grid'],
  stripes: ['Çizgiler', 'Stripes'],
  checker: ['Dama', 'Checker'],
  waves: ['Dalgalar', 'Waves'],
  zigzag: ['Zikzak', 'Zigzag'],
  cross: ['Artı', 'Plus'],
  triangles: ['Üçgenler', 'Triangles'],
  hex: ['Petek', 'Hexagons'],
};

export default function PatternGen() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [o, setO] = useState<PatOpts>({ kind: 'dots', size: 20, stroke: 1.5, fg: '#3a4250', bg: '#14171c', angle: 0 });
  const set = (p: Partial<PatOpts>) => setO({ ...o, ...p });
  const svg = tile(o);
  const css = `background-color: ${o.bg};\nbackground-image: ${dataUri(svg)};`;
  return (
    <ToolBody>
      <Toolbar>
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => set({ kind: k })}
            aria-pressed={o.kind === k}
            className={cx('flex w-20 flex-col items-center gap-1 rounded-md border p-1.5 text-2xs', o.kind === k ? 'border-accent text-fg' : 'border-line text-muted hover:border-line-strong')}
          >
            <span className="h-10 w-full rounded-sm" style={{ backgroundImage: dataUri(tile({ ...o, kind: k, size: 12 })) }} />
            {NAMES[k][tr ? 0 : 1]}
          </button>
        ))}
      </Toolbar>
      <Toolbar>
        <ColorSwatch value={o.fg} onChange={(fg) => set({ fg })} label={tr ? 'Desen' : 'Pattern'} />
        <ColorSwatch value={o.bg} onChange={(bg) => set({ bg })} label={tr ? 'Arka plan' : 'Background'} />
        <NumField lang={lang} label={tr ? 'Boyut' : 'Size'} value={o.size} onChange={(size) => set({ size: Math.max(4, Math.min(200, size)) })} className="w-16" />
        <NumField lang={lang} label={tr ? 'Kalınlık' : 'Stroke'} value={o.stroke} onChange={(stroke) => set({ stroke: Math.max(0.25, stroke) })} className="w-16" />
        <NumField lang={lang} label={tr ? 'Açı' : 'Angle'} value={o.angle} onChange={(angle) => set({ angle })} className="w-16" />
        <Button variant="ghost" onClick={() => set({ fg: o.bg, bg: o.fg })}>{tr ? 'Renkleri çevir' : 'Swap colours'}</Button>
      </Toolbar>
      <Split>
        <div className="min-h-64 rounded-lg border border-line" style={{ backgroundColor: o.bg, backgroundImage: dataUri(svg) }} />
        <Panel label="CSS" actions={<><CopyButton text={css} /><Button variant="ghost" onClick={() => downloadBlob(svg, `pattern-${o.kind}.svg`, 'image/svg+xml')}>SVG</Button></>}>
          <pre className="whitespace-pre-wrap break-all p-3 font-mono text-(length:--code-size)">{css}</pre>
        </Panel>
      </Split>
    </ToolBody>
  );
}
