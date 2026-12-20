import { useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney } from '@/lib/format';
import { useRates } from '@/data/tr/useRates';
import { RatesPanel } from '@/design/RatesPanel';
import { Metrics, NumField, Panel, Segmented, SendTo, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { amortize, cardPayoff } from '@/tools/finance-core';

export default function LoanCard({ section = 'loan' }: ToolProps) {
  return section === 'card' ? <Card /> : <Loan />;
}

function Loan() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { rates, update, reset } = useRates();
  const [amount, setAmount] = useState(500000);
  const [rate, setRate] = useState(3.49);
  const [months, setMonths] = useState(36);
  const [kind, setKind] = useState<'consumer' | 'housing' | 'business'>('consumer');
  const taxes = kind === 'consumer' ? { kkdf: rates.kkdf, bsmv: rates.bsmv } : kind === 'business' ? { kkdf: 0, bsmv: 0.05 } : { kkdf: 0, bsmv: 0 };
  const n = Math.max(1, Math.min(480, Math.round(months) || 1));
  const rows = useMemo(() => (amount > 0 ? amortize(amount, rate / 100, n, taxes.kkdf, taxes.bsmv) : []), [amount, rate, n, taxes.kkdf, taxes.bsmv]);
  const m = (x: number) => fmtMoney(x, lang);
  const sum = (k: 'interest' | 'kkdf' | 'bsmv') => rows.reduce((a, r) => a + r[k], 0);
  const total = rows.reduce((a, r) => a + r.payment, 0);
  const csv = () => ['taksit,odeme,anapara,faiz,kkdf,bsmv,kalan', ...rows.map((r) => [r.n, r.payment, r.principal, r.interest, r.kkdf, r.bsmv, r.balance].map((x) => x.toFixed(2)).join(','))].join('\n');

  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Kredi tutarı' : 'Amount'} value={amount} onChange={setAmount} suffix="₺" className="w-40" />
        <NumField lang={lang} label={tr ? 'Aylık faiz' : 'Monthly rate'} value={rate} onChange={setRate} suffix="%" className="w-28" />
        <NumField lang={lang} label={tr ? 'Vade' : 'Term'} value={months} onChange={setMonths} suffix={tr ? 'ay' : 'mo'} className="w-24" />
        <Segmented id="loan-kind" value={kind} onChange={setKind} options={[{ value: 'consumer', label: tr ? 'İhtiyaç / taşıt' : 'Consumer' }, { value: 'housing', label: tr ? 'Konut' : 'Housing' }, { value: 'business', label: tr ? 'Ticari' : 'Business' }]} />
      </Toolbar>
      {rows.length > 0 && (
        <>
          <Metrics
            items={[
              { label: tr ? 'Aylık taksit' : 'Monthly payment', value: m(rows[0].payment), accent: true },
              { label: tr ? 'Toplam geri ödeme' : 'Total repayment', value: m(total) },
              { label: tr ? 'Toplam faiz' : 'Total interest', value: m(sum('interest')) },
              { label: 'KKDF + BSMV', value: m(sum('kkdf') + sum('bsmv')) },
            ]}
          />
          <Panel label={tr ? 'Ödeme planı' : 'Schedule'} actions={<SendTo payload={() => ({ type: 'table', text: csv() })} />} className="min-h-0 flex-1" bodyClassName="overflow-auto">
            <table className="w-full font-mono text-xs tabular-nums">
              <thead className="sticky top-0 bg-surface-2 text-faint">
                <tr>
                  {['#', tr ? 'Taksit' : 'Payment', tr ? 'Anapara' : 'Principal', tr ? 'Faiz' : 'Interest', 'KKDF', 'BSMV', tr ? 'Kalan' : 'Balance'].map((h) => (
                    <th key={h} className="px-3 py-1.5 text-right font-normal">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.n} className="border-t border-line text-right">
                    <td className="px-3 py-1 text-faint">{r.n}</td>
                    <td className="px-3">{m(r.payment)}</td>
                    <td className="px-3 text-muted">{m(r.principal)}</td>
                    <td className="px-3 text-muted">{m(r.interest)}</td>
                    <td className="px-3 text-faint">{m(r.kkdf)}</td>
                    <td className="px-3 text-faint">{m(r.bsmv)}</td>
                    <td className="px-3">{m(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}
      <RatesPanel rates={rates} update={update} reset={reset} fields={[{ key: 'kkdf', tr: 'KKDF', en: 'KKDF', pct: true }, { key: 'bsmv', tr: 'BSMV', en: 'BSMV', pct: true }]} />
    </ToolBody>
  );
}

function Card() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { rates, update, reset } = useRates();
  const [debt, setDebt] = useState(40000);
  const [pay, setPay] = useState(5000);
  const [minPct, setMinPct] = useState(20);
  const taxes = rates.kkdf + rates.bsmv;
  const plan = debt > 0 && pay > 0 ? cardPayoff(debt, rates.cardMonthlyRate, pay, taxes) : null;
  const minPayment = (debt * minPct) / 100;
  const m = (x: number) => fmtMoney(x, lang);
  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Dönem borcu' : 'Statement balance'} value={debt} onChange={setDebt} suffix="₺" className="w-40" />
        <NumField lang={lang} label={tr ? 'Aylık ödeme' : 'Monthly payment'} value={pay} onChange={setPay} suffix="₺" className="w-36" />
        <NumField lang={lang} label={tr ? 'Asgari ödeme oranı' : 'Minimum payment rate'} value={minPct} onChange={setMinPct} suffix="%" className="w-28" />
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Asgari ödeme' : 'Minimum payment', value: m(minPayment) },
          { label: tr ? 'Borcun kapanması' : 'Paid off in', value: plan ? `${plan.months} ${tr ? 'ay' : 'months'}` : tr ? 'Hiç kapanmaz' : 'Never', accent: !!plan },
          { label: tr ? 'Ödenecek toplam faiz + vergi' : 'Total interest + taxes', value: plan ? m(plan.interest) : '—' },
          { label: tr ? 'Aylık akdi faiz' : 'Monthly rate', value: `%${(rates.cardMonthlyRate * 100).toFixed(2)}` },
        ]}
      />
      {!plan && debt > 0 && <p className="text-xs text-err">{tr ? 'Bu ödeme aylık faiz ve vergiyi bile karşılamıyor; borç büyür.' : 'This payment does not even cover the monthly interest and taxes; the debt grows.'}</p>}
      <RatesPanel
        rates={rates}
        update={update}
        reset={reset}
        fields={[
          { key: 'cardMonthlyRate', tr: 'Akdi faiz (aylık)', en: 'Contract rate (monthly)', pct: true },
          { key: 'cardLateRate', tr: 'Gecikme faizi (aylık)', en: 'Late rate (monthly)', pct: true },
        ]}
      />
      <p className="text-2xs text-faint">{tr ? 'Faize KKDF ve BSMV eklenir. Asgari ödeme yapılmazsa gecikme faizi uygulanır. Oranları TCMB belirler.' : 'KKDF and BSMV are added to interest. Missing the minimum triggers the late rate. TCMB sets the rates.'}</p>
    </ToolBody>
  );
}
