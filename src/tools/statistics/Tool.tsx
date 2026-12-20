import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtNum } from '@/lib/format';
import { CodeArea, CopyButton, Empty, KVList, Metrics, Panel, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { extractNumbers, histogram, summarize } from './core';

export default function Statistics({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('72 85 91 64 78 88 95 70 82 77 91 69 84 100 58');
  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);

  const deferred = useDeferredValue(text);
  const xs = useMemo(() => extractNumbers(deferred, lang), [deferred, lang]);
  const s = useMemo(() => summarize(xs), [xs]);
  const bins = useMemo(() => histogram(xs), [xs]);
  const f = (n: number, d = 4) => fmtNum(n, lang, d);
  const maxBin = Math.max(1, ...bins.map((b) => b.count));
  const report = s ? `n=${s.n}\nmean=${s.mean}\nmedian=${s.median}\nsd=${s.sdSample}\nmin=${s.min}\nmax=${s.max}` : '';

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel label={`${tr ? 'Sayılar' : 'Numbers'} · ${xs.length}`}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} placeholder={tr ? 'Sayıları yapıştırın (satır, virgül veya boşlukla ayrılmış)' : 'Paste numbers (lines, commas or spaces)'} />
        </Panel>
        {s ? (
          <div className="flex min-h-0 flex-col gap-3 overflow-auto">
            <Metrics
              items={[
                { label: tr ? 'Ortalama' : 'Mean', value: f(s.mean), accent: true },
                { label: tr ? 'Medyan' : 'Median', value: f(s.median) },
                { label: tr ? 'Std. sapma (örneklem)' : 'Std dev (sample)', value: f(s.sdSample) },
                { label: tr ? 'Toplam' : 'Sum', value: f(s.sum) },
              ]}
            />
            <Panel label="Histogram" bodyClassName="p-3">
              <div className="flex h-28 items-end gap-1">
                {bins.map((b, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1" title={`${f(b.from, 2)} – ${f(b.to, 2)}: ${b.count}`}>
                    <span className="font-mono text-[9px] text-faint">{b.count || ''}</span>
                    <div className="w-full rounded-t-sm bg-accent/70 transition-[height]" style={{ height: `${(b.count / maxBin) * 84}px` }} />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between font-mono text-[10px] text-faint">
                <span>{f(s.min, 2)}</span>
                <span>{f(s.max, 2)}</span>
              </div>
            </Panel>
            <Panel label={tr ? 'Ayrıntılar' : 'Details'} actions={<CopyButton text={report} compact />}>
              <KVList
                rows={[
                  ['n', s.n],
                  [tr ? 'Mod' : 'Mode', s.modes.length ? s.modes.map((m) => f(m)).join(', ') : '—'],
                  [tr ? 'En küçük / en büyük' : 'Min / max', `${f(s.min)} / ${f(s.max)}`],
                  [tr ? 'Açıklık' : 'Range', f(s.range)],
                  [tr ? 'Varyans (örneklem / kitle)' : 'Variance (sample / pop.)', `${f(s.varSample)} / ${f(s.varPop)}`],
                  [tr ? 'Std. sapma (kitle)' : 'Std dev (population)', f(s.sdPop)],
                  [tr ? 'Çeyrekler Q1 / Q3' : 'Quartiles Q1 / Q3', `${f(s.q1)} / ${f(s.q3)}`],
                  ['IQR', f(s.iqr)],
                  [tr ? 'Aykırı değerler' : 'Outliers', s.outliers.length ? s.outliers.map((o) => f(o)).join(', ') : '—'],
                  [tr ? 'Geometrik ortalama' : 'Geometric mean', f(s.geoMean)],
                  [tr ? 'Değişim katsayısı' : 'Coeff. of variation', Number.isFinite(s.cv) ? `%${f(s.cv * 100, 2)}` : '—'],
                ]}
              />
            </Panel>
          </div>
        ) : (
          <Panel>
            <Empty>{tr ? 'Sayı bulunamadı.' : 'No numbers found.'}</Empty>
          </Panel>
        )}
      </div>
    </ToolBody>
  );
}
