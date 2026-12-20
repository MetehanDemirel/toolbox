import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtNum } from '@/lib/format';
import { cx, KVList, Metrics, NumField, Panel, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { aspect, physical, ppi, retinaDistanceCm, scaleTo } from './core';

const PRESETS: [string, number, number, number][] = [
  ['FHD 24"', 1920, 1080, 24], ['QHD 27"', 2560, 1440, 27], ['4K 27"', 3840, 2160, 27], ['UW 34"', 3440, 1440, 34],
  ['4K 55" TV', 3840, 2160, 55], ['MacBook Air 13"', 2560, 1664, 13.6], ['iPhone 16', 2556, 1179, 6.1],
];

export default function ScreenCalc({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [w, setW] = useState(2560);
  const [h, setH] = useState(1440);
  const [d, setD] = useState(27);
  const [newW, setNewW] = useState(1280);

  useEffect(() => {
    const m = /(\d{3,5})\s*[x×]\s*(\d{3,5})/i.exec(input?.text ?? '');
    if (m) (setW(+m[1]), setH(+m[2]));
  }, [input]);

  const ok = w > 0 && h > 0 && d > 0;
  const p = ok ? ppi(w, h, d) : NaN;
  const size = ok ? physical(w, h, d) : { w: NaN, h: NaN };
  const f = (n: number, k = 1) => fmtNum(n, lang, k);
  const ratio = w / h;

  return (
    <ToolBody>
      <div className="flex flex-wrap gap-1">
        {PRESETS.map(([n, a, b, c]) => (
          <button key={n} type="button" onClick={() => (setW(a), setH(b), setD(c))} className={cx('h-7 rounded-md px-2.5 text-xs transition-colors', a === w && b === h && c === d ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
            {n}
          </button>
        ))}
      </div>
      <Panel bodyClassName="flex flex-wrap items-end gap-3 p-3">
        <NumField lang={lang} label={tr ? 'Genişlik' : 'Width'} value={w} onChange={setW} suffix="px" className="w-28" />
        <span className="pb-1.5 text-faint">×</span>
        <NumField lang={lang} label={tr ? 'Yükseklik' : 'Height'} value={h} onChange={setH} suffix="px" className="w-28" />
        <NumField lang={lang} label={tr ? 'Köşegen' : 'Diagonal'} value={d} onChange={setD} suffix={tr ? 'inç' : 'in'} className="w-24" />
      </Panel>
      {ok && (
        <>
          <Metrics
            items={[
              { label: 'PPI', value: f(p), accent: true },
              { label: tr ? 'En-boy oranı' : 'Aspect ratio', value: aspect(w, h) },
              { label: tr ? 'Fiziksel boyut' : 'Physical size', value: `${f(size.w)} × ${f(size.h)} cm` },
              { label: tr ? 'Piksel seçilemez mesafe' : '“Retina” distance', value: `${f(retinaDistanceCm(p), 0)} cm` },
            ]}
          />
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel label={tr ? 'Ayrıntılar' : 'Details'}>
              <KVList
                rows={[
                  [tr ? 'Toplam piksel' : 'Total pixels', `${(w * h).toLocaleString(lang)} (${f((w * h) / 1e6, 2)} MP)`],
                  [tr ? 'Piksel boyutu' : 'Pixel pitch', `${f(25.4 / p, 3)} mm`],
                  [tr ? 'Ekran alanı' : 'Screen area', `${f((size.w * size.h) / 100, 0)} dm²`],
                  [tr ? 'Oran (ondalık)' : 'Ratio (decimal)', f(ratio, 3)],
                ]}
              />
            </Panel>
            <Panel label={tr ? 'Orantılı boyutlandır' : 'Proportional resize'} bodyClassName="flex items-end gap-3 p-3">
              <NumField lang={lang} label={tr ? 'Yeni genişlik' : 'New width'} value={newW} onChange={setNewW} suffix="px" className="w-32" />
              <span className="pb-1.5 font-mono text-lg">
                × <span className="text-accent">{newW > 0 ? scaleTo(w, h, newW) : '—'}</span> px
              </span>
            </Panel>
          </div>
        </>
      )}
    </ToolBody>
  );
}
