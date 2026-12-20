import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney, fmtNum } from '@/lib/format';
import { TUFE_ANNUAL } from '@/data/tr/rates';
import { Metrics, NumField, Panel, Select, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { inflationFactor } from '@/tools/finance-core';

const YEARS = Object.keys(TUFE_ANNUAL).map(Number);
const LAST = Math.max(...YEARS);

export default function InflationRent({ section = 'inflation' }: ToolProps) {
  return section === 'rent' ? <Rent /> : <Inflation />;
}

function Inflation() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [amount, setAmount] = useState(1000);
  const [from, setFrom] = useState(2015);
  const [to, setTo] = useState(LAST);
  const f = from <= to ? inflationFactor(TUFE_ANNUAL, from, to) : 1 / inflationFactor(TUFE_ANNUAL, to, from);
  const m = (x: number) => fmtMoney(x, lang);
  const yearOpts = YEARS.map((y) => ({ value: String(y), label: String(y) }));
  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Tutar' : 'Amount'} value={amount} onChange={setAmount} suffix="₺" className="w-36" />
        <label className="flex flex-col gap-1">
          <span className="text-2xs text-faint">{tr ? 'Yılın başında' : 'At the start of'}</span>
          <Select value={String(from)} onChange={(v) => setFrom(+v)} options={yearOpts} className="w-24" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-2xs text-faint">{tr ? 'Yılın sonunda' : 'At the end of'}</span>
          <Select value={String(to)} onChange={(v) => setTo(+v)} options={yearOpts} className="w-24" />
        </label>
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Eşdeğer tutar' : 'Equivalent amount', value: m(amount * f), accent: true },
          { label: tr ? 'Toplam enflasyon' : 'Cumulative inflation', value: `%${fmtNum((f - 1) * 100, lang, 1)}` },
          { label: tr ? 'Fiyatlar kaç kat' : 'Price multiple', value: `${fmtNum(f, lang, 2)}×` },
          { label: tr ? 'Yıllık ortalama' : 'Avg per year', value: `%${fmtNum((f ** (1 / (Math.abs(to - from) + 1)) - 1) * 100, lang, 1)}` },
        ]}
      />
      <Panel label={tr ? 'Yıllık TÜFE (Aralık, yıllık %)' : 'Annual CPI (December, y/y %)'} bodyClassName="p-3">
        <div className="flex h-32 items-end gap-0.5">
          {YEARS.map((y) => (
            <div key={y} className="flex flex-1 flex-col items-center gap-1" title={`${y}: %${TUFE_ANNUAL[y]}`}>
              <div className={y >= from && y <= to ? 'w-full rounded-t-sm bg-accent/80' : 'w-full rounded-t-sm bg-line-strong'} style={{ height: `${(TUFE_ANNUAL[y] / 70) * 100}px` }} />
              <span className="rotate-[-60deg] font-mono text-[8px] text-faint">{String(y).slice(2)}</span>
            </div>
          ))}
        </div>
      </Panel>
      <p className="text-2xs text-faint">{tr ? `Kaynak: TÜİK yıllık TÜFE. ${LAST} değeri yeni sürümlerde güncellenir.` : `Source: TÜİK annual CPI. The ${LAST} value is refreshed in new releases.`}</p>
    </ToolBody>
  );
}

function Rent() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [rent, setRent] = useState(20000);
  const [avg, setAvg] = useState(35);
  const m = (x: number) => fmtMoney(x, lang);
  const next = rent * (1 + (avg || 0) / 100);
  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Mevcut kira' : 'Current rent'} value={rent} onChange={setRent} suffix="₺" className="w-36" />
        <NumField lang={lang} label={tr ? '12 aylık TÜFE ortalaması' : '12-month average CPI'} value={avg} onChange={setAvg} suffix="%" className="w-40" />
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Yeni kira (üst sınır)' : 'New rent (maximum)', value: m(next), accent: true },
          { label: tr ? 'Aylık artış' : 'Monthly increase', value: m(next - rent) },
          { label: tr ? 'Yıllık ek maliyet' : 'Extra per year', value: m((next - rent) * 12) },
        ]}
      />
      <p className="text-xs leading-relaxed text-muted">
        {tr
          ? 'Konut kira artışı, sözleşmenin yenilendiği aydan önceki 12 ayın TÜFE ortalamasını geçemez (TBK 344). Bu oranı TÜİK her ay açıklar; yenileme ayınıza ait oranı girin.'
          : 'Residential rent increases cannot exceed the 12-month average CPI for the month before renewal (TBK 344). TÜİK publishes it monthly; enter the rate for your renewal month.'}
      </p>
    </ToolBody>
  );
}
