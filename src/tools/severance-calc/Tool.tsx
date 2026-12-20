import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney } from '@/lib/format';
import { useRates } from '@/data/tr/useRates';
import { RatesPanel } from '@/design/RatesPanel';
import { Field, Input, KVList, Metrics, NumField, Panel, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { noticeWeeks, serviceLength, severance } from '@/tools/finance-core';
import { taxOn } from '@/tools/salary-calc/core';

export default function SeveranceCalc(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { rates, update, reset } = useRates();
  const [start, setStart] = useState('2019-03-01');
  const [end, setEnd] = useState(new Date().toISOString().slice(0, 10));
  const [gross, setGross] = useState(60000);
  const [extras, setExtras] = useState(0);
  const ok = start && end && start < end && gross > 0;
  const len = ok ? serviceLength(new Date(start), new Date(end)) : null;
  const daily = (gross + (extras || 0)) / 30;
  const sev = len ? severance(daily, len.totalDays, rates.severanceCap, rates.stampTax) : null;
  const weeks = len ? noticeWeeks(len.totalDays) : 0;
  const noticeGross = (gross / 30) * weeks * 7;
  // notice pay is taxed as wages; approximated as if it were the year's first income (real tax depends on the cumulative base)
  const noticeTax = taxOn(noticeGross, rates.taxBrackets);
  const noticeNet = noticeGross - noticeTax - noticeGross * rates.stampTax;
  const m = (x: number) => fmtMoney(x, lang);

  return (
    <ToolBody>
      <Toolbar>
        <Field label={tr ? 'İşe giriş' : 'Start date'}>
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-9 font-mono" />
        </Field>
        <Field label={tr ? 'İşten çıkış' : 'End date'}>
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-9 font-mono" />
        </Field>
        <NumField lang={lang} label={tr ? 'Son brüt maaş' : 'Last gross salary'} value={gross} onChange={setGross} suffix="₺" className="w-36" />
        <NumField lang={lang} label={tr ? 'Düzenli yan haklar (aylık)' : 'Regular benefits (monthly)'} value={extras} onChange={setExtras} suffix="₺" className="w-40" />
      </Toolbar>
      {len && sev && (
        <>
          <Metrics
            items={[
              { label: tr ? 'Net kıdem tazminatı' : 'Net severance', value: sev.eligible ? m(sev.net) : '—', accent: sev.eligible },
              { label: tr ? 'Net ihbar tazminatı' : 'Net notice pay', value: m(noticeNet) },
              { label: tr ? 'Çalışma süresi' : 'Service', value: `${len.years} ${tr ? 'yıl' : 'y'} ${len.days} ${tr ? 'gün' : 'd'}` },
              { label: tr ? 'İhbar süresi' : 'Notice period', value: `${weeks} ${tr ? 'hafta' : 'weeks'}` },
            ]}
          />
          <Panel>
            <KVList
              rows={[
                [tr ? 'Kıdem brüt' : 'Severance gross', m(sev.gross)],
                [tr ? 'Kıdem damga vergisi' : 'Severance stamp tax', m(sev.stamp)],
                [tr ? 'Tavan uygulandı mı' : 'Cap applied', sev.capped ? (tr ? `Evet (${m(rates.severanceCap)})` : `Yes (${m(rates.severanceCap)})`) : tr ? 'Hayır' : 'No'],
                [tr ? 'İhbar brüt' : 'Notice gross', m(noticeGross)],
                [tr ? 'İhbar gelir + damga vergisi (yaklaşık)' : 'Notice income + stamp tax (approx.)', m(noticeTax + noticeGross * rates.stampTax)],
              ]}
            />
          </Panel>
          {!sev.eligible && <p className="text-xs text-warn">{tr ? 'Kıdem tazminatı için en az 1 yıl çalışmış olmak gerekir.' : 'Severance requires at least one year of service.'}</p>}
        </>
      )}
      <RatesPanel rates={rates} update={update} reset={reset} fields={[{ key: 'severanceCap', tr: 'Kıdem tavanı', en: 'Severance cap' }, { key: 'stampTax', tr: 'Damga vergisi', en: 'Stamp tax', pct: true }]} />
      <p className="text-2xs text-faint">{tr ? 'Kıdem tazminatı gelir vergisinden muaftır, yalnız damga vergisi kesilir. Hak kazanma koşulları (haklı fesih, emeklilik, evlilik vb.) için hukuki destek alın.' : 'Severance is income-tax exempt; only stamp tax applies. Eligibility depends on how employment ended.'}</p>
    </ToolBody>
  );
}
