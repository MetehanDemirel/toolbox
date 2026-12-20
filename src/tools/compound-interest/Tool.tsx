import { useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney } from '@/lib/format';
import { Metrics, NumField, Panel, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { compound } from '@/tools/finance-core';

export default function CompoundInterest(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [start, setStart] = useState(100000);
  const [monthly, setMonthly] = useState(5000);
  const [rate, setRate] = useState(40);
  const [years, setYears] = useState(5);
  const [tax, setTax] = useState(15);
  const [infl, setInfl] = useState(30);
  const y = Math.max(1, Math.min(60, Math.round(years) || 1));
  const pts = useMemo(() => compound(start || 0, monthly || 0, (rate || 0) / 100, y, (tax || 0) / 100), [start, monthly, rate, y, tax]);
  const last = pts.at(-1)!;
  const real = last.value / (1 + (infl || 0) / 100) ** y;
  const m = (x: number) => fmtMoney(x, lang);
  const max = last.value || 1;

  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Başlangıç' : 'Initial'} value={start} onChange={setStart} suffix="₺" className="w-36" />
        <NumField lang={lang} label={tr ? 'Aylık ekleme' : 'Monthly addition'} value={monthly} onChange={setMonthly} suffix="₺" className="w-32" />
        <NumField lang={lang} label={tr ? 'Yıllık faiz' : 'Annual rate'} value={rate} onChange={setRate} suffix="%" className="w-24" />
        <NumField lang={lang} label={tr ? 'Süre' : 'Years'} value={years} onChange={setYears} suffix={tr ? 'yıl' : 'y'} className="w-20" />
        <NumField lang={lang} label={tr ? 'Stopaj' : 'Withholding'} value={tax} onChange={setTax} suffix="%" className="w-20" />
        <NumField lang={lang} label={tr ? 'Beklenen enflasyon' : 'Expected inflation'} value={infl} onChange={setInfl} suffix="%" className="w-24" />
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Son değer' : 'Final value', value: m(last.value), accent: true },
          { label: tr ? 'Yatırılan' : 'Contributed', value: m(last.contributed) },
          { label: tr ? 'Net getiri' : 'Net gain', value: m(last.value - last.contributed) },
          { label: tr ? 'Bugünün parasıyla' : 'In today’s money', value: m(real) },
        ]}
      />
      <Panel label={tr ? 'Yıllara göre büyüme' : 'Growth by year'} bodyClassName="p-4">
        <div className="flex h-48 items-end gap-1">
          {pts.slice(1).map((p) => (
            <div key={p.year} className="group relative flex flex-1 flex-col justify-end" style={{ height: '100%' }} title={`${p.year}: ${m(p.value)}`}>
              <div className="w-full rounded-t-sm bg-accent/80" style={{ height: `${((p.value - p.contributed) / max) * 100}%` }} />
              <div className="w-full bg-line-strong" style={{ height: `${(p.contributed / max) * 100}%` }} />
              <span className="mt-1 text-center font-mono text-[9px] text-faint">{p.year}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-4 text-2xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-line-strong" /> {tr ? 'Yatırılan' : 'Contributed'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-accent/80" /> {tr ? 'Faiz getirisi' : 'Interest'}
          </span>
        </div>
      </Panel>
      <p className="text-2xs text-faint">{tr ? 'Aylık bileşik faiz; stopaj her ayın faizinden kesilir. Mevduat stopaj oranları vadeye göre değişir.' : 'Monthly compounding; withholding is deducted from each month’s interest.'}</p>
    </ToolBody>
  );
}
