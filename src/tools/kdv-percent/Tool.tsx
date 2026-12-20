import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney, fmtNum } from '@/lib/format';
import { cx, KVList, Metrics, NumField, Panel, Segmented, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { addVat, pctChange, pctOf, removeVat, whatPct } from '@/tools/finance-core';

export default function KdvPercent({ section = 'kdv' }: ToolProps) {
  if (section === 'percent') return <Percentages />;
  if (section === 'discount') return <Discount />;
  return <Kdv />;
}

function Kdv() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [amount, setAmount] = useState(1000);
  const [rate, setRate] = useState(20);
  const [dir, setDir] = useState<'add' | 'remove'>('add');
  const r = dir === 'add' ? addVat(amount, rate / 100) : removeVat(amount, rate / 100);
  const m = (n: number) => fmtMoney(n, lang);
  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="kdv-dir" value={dir} onChange={setDir} options={[{ value: 'add', label: tr ? 'KDV hariç → dahil' : 'Excl. → incl.' }, { value: 'remove', label: tr ? 'KDV dahil → hariç' : 'Incl. → excl.' }]} />
        <NumField lang={lang} value={amount} onChange={setAmount} suffix="₺" className="h-10 w-40 text-lg" />
        <div className="flex gap-1">
          {[1, 10, 20].map((v) => (
            <button key={v} type="button" onClick={() => setRate(v)} className={cx('h-8 rounded-md px-3 font-mono text-xs', rate === v ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2')}>
              %{v}
            </button>
          ))}
          <NumField lang={lang} value={rate} onChange={setRate} suffix="%" className="w-20" />
        </div>
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'KDV hariç' : 'Excl. VAT', value: m(r.net) },
          { label: `KDV (%${fmtNum(rate, lang)})`, value: m(r.vat) },
          { label: tr ? 'KDV dahil' : 'Incl. VAT', value: m(r.gross), accent: true },
        ]}
      />
      <p className="text-2xs text-faint">{tr ? 'Genel oran %20, temel gıda %1, bazı hizmetler %10.' : 'Standard rate 20%, basic food 1%, some services 10%.'}</p>
    </ToolBody>
  );
}

function Percentages() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [a, setA] = useState(15);
  const [b, setB] = useState(240);
  const [c, setC] = useState(36);
  const [d, setD] = useState(240);
  const [e, setE] = useState(80);
  const [f, setF] = useState(100);
  const n = (x: number) => fmtNum(x, lang, 4);
  const Row = ({ children, result }: { children: React.ReactNode; result: string }) => (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-3 text-sm last:border-0">
      {children}
      <span className="ml-auto font-mono text-lg text-accent">{result}</span>
    </div>
  );
  return (
    <ToolBody>
      <Panel>
        <Row result={n(pctOf(a, b))}>
          <NumField lang={lang} value={a} onChange={setA} suffix="%" className="w-24" /> <span className="text-muted">{tr ? 'kaçtır:' : 'of'}</span> <NumField lang={lang} value={b} onChange={setB} className="w-28" />
        </Row>
        <Row result={`%${n(whatPct(c, d))}`}>
          <NumField lang={lang} value={c} onChange={setC} className="w-24" /> <span className="text-muted">{tr ? 'sayısı' : 'is what % of'}</span> <NumField lang={lang} value={d} onChange={setD} className="w-28" /> <span className="text-muted">{tr ? 'sayısının yüzde kaçı?' : ''}</span>
        </Row>
        <Row result={`${pctChange(e, f) >= 0 ? '+' : ''}%${n(pctChange(e, f))}`}>
          <NumField lang={lang} value={e} onChange={setE} className="w-24" /> <span className="text-muted">→</span> <NumField lang={lang} value={f} onChange={setF} className="w-28" /> <span className="text-muted">{tr ? 'değişim oranı' : 'percent change'}</span>
        </Row>
      </Panel>
    </ToolBody>
  );
}

function Discount() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [price, setPrice] = useState(1250);
  const [pct, setPct] = useState(25);
  const [second, setSecond] = useState(0);
  const [mode, setMode] = useState<'discount' | 'markup'>('discount');
  const sign = mode === 'discount' ? -1 : 1;
  const after1 = price * (1 + (sign * pct) / 100);
  const final = after1 * (1 + (sign * second) / 100);
  const m = (x: number) => fmtMoney(x, lang);
  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="disc-mode" value={mode} onChange={setMode} options={[{ value: 'discount', label: tr ? 'İndirim' : 'Discount' }, { value: 'markup', label: tr ? 'Zam' : 'Markup' }]} />
        <NumField lang={lang} label={tr ? 'Fiyat' : 'Price'} value={price} onChange={setPrice} suffix="₺" className="w-36" />
        <NumField lang={lang} label={tr ? 'Oran' : 'Rate'} value={pct} onChange={setPct} suffix="%" className="w-24" />
        <NumField lang={lang} label={tr ? 'Ek oran (sepette)' : 'Extra rate'} value={second} onChange={setSecond} suffix="%" className="w-28" />
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Son fiyat' : 'Final price', value: m(final), accent: true },
          { label: mode === 'discount' ? (tr ? 'Kazancınız' : 'You save') : tr ? 'Artış' : 'Increase', value: m(Math.abs(price - final)) },
          { label: tr ? 'Toplam etkin oran' : 'Effective total rate', value: `%${fmtNum(Math.abs(pctChange(price, final)), lang, 2)}` },
        ]}
      />
      {second > 0 && (
        <Panel>
          <KVList rows={[[tr ? 'İlk oran sonrası' : 'After first rate', m(after1)], [tr ? 'Not' : 'Note', tr ? '%25 + %10 indirim = %32,5 indirimdir, %35 değil.' : '25% + 10% off = 32.5% off, not 35%.']]} />
        </Panel>
      )}
    </ToolBody>
  );
}
