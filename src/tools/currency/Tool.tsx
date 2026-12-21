import { useBusy } from '@/design/useBusy';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, CloudDownload } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, IconButton, NumField, Panel, Segmented, Select, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox } from '@/design/native-ui';
import { kvGet, kvSet } from '@/lib/storage';
import { NativeError } from '@/lib/native';
import type { ToolProps } from '@/lib/types';
import { convert, parseTcmb, type Rate } from './core';

interface Saved { date: string; fetched: number; rates: Rate[] }
const POPULAR = ['USD', 'EUR', 'GBP', 'CHF', 'SAR', 'JPY', 'RUB', 'AZN'];

export default function Currency(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [saved, setSaved] = useState<Saved | null>(null);
  const [amount, setAmount] = useState(100);
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('TRY');
  const [side, setSide] = useState<'mid' | 'buy' | 'sell'>('mid');
  const [busy, setBusy] = useBusy();
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    void kvGet<Saved | null>('tcmb-rates', null).then(setSaved);
  }, []);

  const update = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/native/tcmb');
      if (!r.ok) throw new NativeError(r.status === 502 ? (await r.text()) || 'app-not-running' : r.statusText, r.status);
      const p = parseTcmb(await r.text());
      const s = { date: p.date, fetched: Date.now(), rates: p.rates };
      setSaved(s);
      void kvSet('tcmb-rates', s);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const rates = saved?.rates ?? [];
  const codes = useMemo(() => ['TRY', ...POPULAR.filter((c) => rates.some((r) => r.code === c)), ...rates.map((r) => r.code).filter((c) => !POPULAR.includes(c))], [rates]);
  const result = convert(amount, from, to, rates, side);
  const fmt = (n: number, c: string) => new Intl.NumberFormat(tr ? 'tr-TR' : 'en-US', { style: 'currency', currency: c, maximumFractionDigits: 4 }).format(n);
  const age = saved ? (Date.now() - saved.fetched) / 86400000 : null;

  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-col gap-2 p-3">
        <Toolbar>
          <Button variant="accent" disabled={busy} onClick={() => void update()}><CloudDownload size={13} /> {busy ? '…' : tr ? 'TCMB kurlarını güncelle' : 'Update TCMB rates'}</Button>
          {saved && <Status tone={age! > 3 ? 'warn' : 'ok'} items={[`${tr ? 'TCMB bülteni' : 'TCMB bulletin'} ${saved.date}`, `${rates.length} ${tr ? 'döviz' : 'currencies'}`, age! > 3 && (tr ? 'Kurlar eski olabilir' : 'Rates may be stale')]} />}
        </Toolbar>
        <p className="text-2xs text-faint">{tr ? 'Bu, toolbox’ın internete çıktığı tek yerlerden biridir ve yalnızca düğmeye bastığınızda tcmb.gov.tr’den günlük kurları indirir. Kurlar cihazda saklanır, sonra çevrimdışı çalışır.' : 'One of the few places toolbox goes online, and only when you press the button: it downloads daily rates from tcmb.gov.tr. Rates are stored on this device and then work offline.'}</p>
      </Panel>
      <NativeErrorBox error={error} />
      {rates.length > 0 && (
        <>
          <Panel bodyClassName="flex flex-col gap-4 p-4">
            <Toolbar>
              <NumField lang={lang} value={amount} onChange={setAmount} className="h-10 w-40 text-lg" />
              <Select value={from} onChange={setFrom} options={codes.map((c) => ({ value: c, label: c }))} className="h-10" />
              <IconButton label={tr ? 'Çevir' : 'Swap'} onClick={() => { setFrom(to); setTo(from); }}><ArrowLeftRight size={15} /></IconButton>
              <Select value={to} onChange={setTo} options={codes.map((c) => ({ value: c, label: c }))} className="h-10" />
              <Segmented id="cside" value={side} onChange={setSide} options={[{ value: 'mid', label: tr ? 'Orta' : 'Mid' }, { value: 'buy', label: tr ? 'Alış' : 'Buying' }, { value: 'sell', label: tr ? 'Satış' : 'Selling' }]} />
            </Toolbar>
            {result !== null && (
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl">{fmt(result, to)}</span>
                <CopyButton text={result.toFixed(4)} compact />
              </div>
            )}
          </Panel>
          <Panel label={tr ? 'Kurlar (1 birim = ₺)' : 'Rates (1 unit = ₺)'} bodyClassName="overflow-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-faint"><tr><th className="px-3 py-1.5">{tr ? 'Kod' : 'Code'}</th><th className="px-3">{tr ? 'Ad' : 'Name'}</th><th className="px-3 text-right">{tr ? 'Alış' : 'Buy'}</th><th className="px-3 text-right">{tr ? 'Satış' : 'Sell'}</th></tr></thead>
              <tbody className="divide-y divide-line">
                {rates.map((r) => (
                  <tr key={r.code} className="cursor-pointer hover:bg-surface-2/50" onClick={() => { setFrom(r.code); setTo('TRY'); }}>
                    <td className="px-3 py-1 font-mono">{r.code}{r.unit > 1 && <span className="text-faint"> ×{r.unit}</span>}</td>
                    <td className="px-3 text-muted">{r.name}</td>
                    <td className="px-3 text-right font-mono">{(r.buy / r.unit).toFixed(4)}</td>
                    <td className="px-3 text-right font-mono">{(r.sell / r.unit).toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </>
      )}
    </ToolBody>
  );
}
