import { useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney } from '@/lib/format';
import { useRates } from '@/data/tr/useRates';
import { RatesPanel } from '@/design/RatesPanel';
import { cx, Metrics, NumField, Panel, Segmented, SendTo, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { totals, yearFromGross, yearFromNet } from './core';

const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function SalaryCalc(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { rates, update, reset } = useRates();
  const [mode, setMode] = useState<'gross' | 'net'>('gross');
  const [amount, setAmount] = useState(75000);
  const [incentive, setIncentive] = useState(true);
  const rows = useMemo(() => (amount > 0 ? (mode === 'gross' ? yearFromGross(amount, rates, incentive) : yearFromNet(amount, rates, incentive)) : []), [amount, mode, rates, incentive]);
  const t = totals(rows);
  const m = (n: number) => fmtMoney(n, lang);
  const months = tr ? MONTHS_TR : MONTHS_EN;
  const csv = () => ['ay,brut,sgk,issizlik,gelir_vergisi,damga,net,isveren_maliyeti', ...rows.map((r) => [months[r.month], r.gross, r.sgk, r.unemp, r.incomeTax, r.stamp, r.net, r.employerCost].map((x) => (typeof x === 'number' ? x.toFixed(2) : x)).join(','))].join('\n');

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="sal-mode" value={mode} onChange={setMode} options={[{ value: 'gross', label: tr ? 'Brütten nete' : 'Gross → net' }, { value: 'net', label: tr ? 'Netten brüte' : 'Net → gross' }]} />
        <NumField lang={lang} value={amount} onChange={setAmount} suffix="₺" className="h-10 w-44 text-lg" />
        <Toggle checked={incentive} onChange={setIncentive} label={tr ? '5 puanlık işveren teşviki' : '5-pt employer incentive'} />
        <span className="ml-auto text-2xs text-faint">
          {tr ? 'Asgari ücret' : 'Minimum wage'} {rates.year}: {m(rates.minWageGross)}
        </span>
      </Toolbar>
      {rows.length > 0 && (
        <>
          <Metrics
            items={[
              { label: tr ? 'Ortalama net / ay' : 'Avg net / month', value: m(t.net / 12), accent: true },
              { label: tr ? 'Yıllık net' : 'Annual net', value: m(t.net) },
              { label: tr ? 'Yıllık vergi + SGK' : 'Annual tax + SGK', value: m(t.incomeTax + t.stamp + t.sgk) },
              { label: tr ? 'İşverene yıllık maliyet' : 'Annual employer cost', value: m(t.employerCost) },
            ]}
          />
          <Panel label={tr ? 'Aylık döküm' : 'Monthly breakdown'} actions={<SendTo payload={() => ({ type: 'table', text: csv() })} />} bodyClassName="overflow-auto">
            <table className="w-full font-mono text-xs tabular-nums">
              <thead className="bg-surface-2 text-faint">
                <tr>
                  {[tr ? 'Ay' : 'Month', tr ? 'Brüt' : 'Gross', 'SGK + işsizlik', tr ? 'Gelir vergisi' : 'Income tax', tr ? 'Dilim' : 'Bracket', tr ? 'Damga' : 'Stamp', 'Net', tr ? 'İşveren maliyeti' : 'Employer cost'].map((h, i) => (
                    <th key={h} className={cx('px-3 py-1.5 font-normal', i === 0 ? 'text-left' : 'text-right')}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month} className="border-t border-line">
                    <td className="px-3 py-1.5 text-muted">{months[r.month]}</td>
                    <td className="px-3 text-right">{m(r.gross)}</td>
                    <td className="px-3 text-right text-muted">{m(r.sgk + r.unemp)}</td>
                    <td className="px-3 text-right text-muted">{m(r.incomeTax)}</td>
                    <td className="px-3 text-right text-faint">%{(r.bracket * 100).toFixed(0)}</td>
                    <td className="px-3 text-right text-muted">{m(r.stamp)}</td>
                    <td className="px-3 text-right text-accent">{m(r.net)}</td>
                    <td className="px-3 text-right text-muted">{m(r.employerCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}
      <RatesPanel
        rates={rates}
        update={update}
        reset={reset}
        fields={[
          { key: 'minWageGross', tr: 'Brüt asgari ücret', en: 'Gross minimum wage' },
          { key: 'sgkEmployee', tr: 'SGK işçi', en: 'SGK employee', pct: true },
          { key: 'unempEmployee', tr: 'İşsizlik işçi', en: 'Unemployment (employee)', pct: true },
          { key: 'sgkEmployer', tr: 'SGK işveren', en: 'SGK employer', pct: true },
          { key: 'stampTax', tr: 'Damga vergisi', en: 'Stamp tax', pct: true },
        ]}
      />
      <p className="text-2xs text-faint">{tr ? 'Gelir vergisi dilimleri yıllık kümülatif matraha uygulanır; bu yüzden yıl içinde net maaş düşebilir. Engellilik indirimi ve AGİ dahil değildir.' : 'Tax brackets apply to the cumulative annual base, so net pay can drop later in the year. Disability allowances are not included.'}</p>
    </ToolBody>
  );
}
