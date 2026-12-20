import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { fmtMoney } from '@/lib/format';
import { useRates } from '@/data/tr/useRates';
import { RatesPanel } from '@/design/RatesPanel';
import { KVList, Metrics, NumField, Panel, Segmented, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { smmFromGross, smmFromNet } from '@/tools/finance-core';

export default function FreelanceReceipt(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { rates, update, reset } = useRates();
  const [mode, setMode] = useState<'gross' | 'net'>('net');
  const [amount, setAmount] = useState(10000);
  const [withholding, setWithholding] = useState(true);
  const [vat, setVat] = useState(true);
  const s = withholding ? rates.stopaj : 0;
  const v = vat ? 0.2 : 0;
  const r = mode === 'gross' ? smmFromGross(amount || 0, s, v) : smmFromNet(amount || 0, s, v);
  const m = (x: number) => fmtMoney(x, lang);
  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="smm-mode" value={mode} onChange={setMode} options={[{ value: 'net', label: tr ? 'Eline geçecek net' : 'Net you receive' }, { value: 'gross', label: tr ? 'Brüt ücret' : 'Gross fee' }]} />
        <NumField lang={lang} value={amount} onChange={setAmount} suffix="₺" className="h-10 w-40 text-lg" />
        <Toggle checked={withholding} onChange={setWithholding} label={tr ? 'Stopaj var (şirkete kesim)' : 'Withholding applies'} />
        <Toggle checked={vat} onChange={setVat} label={tr ? 'KDV mükellefiyim' : 'VAT registered'} />
      </Toolbar>
      <Metrics
        items={[
          { label: tr ? 'Brüt ücret' : 'Gross fee', value: m(r.gross) },
          { label: tr ? 'Stopaj' : 'Withholding', value: m(r.stopaj) },
          { label: tr ? 'Net ücret' : 'Net fee', value: m(r.net), accent: true },
          { label: 'KDV', value: m(r.vat) },
        ]}
      />
      <Panel label={tr ? 'Makbuz' : 'Receipt'}>
        <KVList
          rows={[
            [tr ? 'Brüt ücret' : 'Gross', m(r.gross)],
            [`${tr ? 'Gelir vergisi stopajı' : 'Withholding'} (%${s * 100})`, `− ${m(r.stopaj)}`],
            [tr ? 'Net ücret' : 'Net', m(r.net)],
            [`KDV (%${v * 100})`, `+ ${m(r.vat)}`],
            [tr ? 'Tahsil edilen (net + KDV)' : 'Collected (net + VAT)', m(r.collected)],
            [tr ? 'Müşterinin ödediği toplam' : 'Client pays in total', m(r.collected + r.stopaj)],
          ]}
        />
      </Panel>
      <RatesPanel rates={rates} update={update} reset={reset} fields={[{ key: 'stopaj', tr: 'Stopaj oranı', en: 'Withholding rate', pct: true }]} />
      <p className="text-2xs text-faint">{tr ? 'Bireylere kesilen makbuzlarda stopaj yapılmaz. KDV tevkifatı bu hesaba dahil değildir.' : 'No withholding when billing individuals. VAT withholding (tevkifat) is not included.'}</p>
    </ToolBody>
  );
}
