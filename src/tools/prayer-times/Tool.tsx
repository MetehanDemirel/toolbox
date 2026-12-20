import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { CITIES } from '@/data/tr/cities';
import { cx, Panel, Select, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { hijriDate, NAMES, nextPrayer, prayerTimes, ramadanDays, type PrayerKey } from './core';

const hm = (d: Date) => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export default function PrayerTimesTool({ section = 'today' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [city, setCity] = useState('İstanbul');
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    void kvGet<string>('prayer.city', 'İstanbul').then(setCity);
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const c = CITIES.find((x) => x.name === city) ?? CITIES[33];
  const times = useMemo(() => prayerTimes(c.lat, c.lng, now), [c, now.toDateString()]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = nextPrayer(times, now);
  const target = next ? times[next] : prayerTimes(c.lat, c.lng, new Date(now.getTime() + 86400000)).fajr;
  const left = Math.max(0, target.getTime() - now.getTime());
  const pad = (n: number) => String(n).padStart(2, '0');
  const cd = `${pad(Math.floor(left / 3600000))}:${pad(Math.floor((left / 60000) % 60))}:${pad(Math.floor((left / 1000) % 60))}`;

  return (
    <ToolBody>
      <Toolbar>
        <Select value={city} onChange={(v) => (setCity(v), void kvSet('prayer.city', v))} options={[...CITIES].sort((a, b) => a.name.localeCompare(b.name, 'tr')).map((x) => ({ value: x.name, label: x.name }))} className="w-48" />
        <span className="text-xs text-muted">{now.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <span className="text-xs text-accent">{hijriDate(now, lang)}</span>
      </Toolbar>
      {section === 'ramadan' ? (
        <Ramadan lat={c.lat} lng={c.lng} year={now.getFullYear()} />
      ) : (
        <>
          <div className="rounded-lg border border-line bg-surface py-6 text-center">
            <div className="text-xs text-muted">{next ? `${NAMES[next][lang]} ${tr ? 'vaktine kalan' : 'in'}` : tr ? 'Yarınki imsaka kalan' : 'Until tomorrow’s Fajr'}</div>
            <div className="font-mono text-5xl tabular-nums tracking-tight">{cd}</div>
          </div>
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
            {(Object.keys(NAMES) as PrayerKey[]).map((k) => (
              <div key={k} className={cx('rounded-lg border p-3 text-center', k === next ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface')}>
                <div className={cx('text-xs', k === next ? 'text-accent' : 'text-muted')}>{NAMES[k][lang]}</div>
                <div className="font-mono text-2xl tabular-nums">{hm(times[k])}</div>
              </div>
            ))}
          </div>
          <p className="text-2xs text-faint">{tr ? 'Diyanet hesaplama yöntemiyle, il merkezi koordinatlarına göre çevrimdışı hesaplanır; ilçelerde 1–3 dakika fark olabilir.' : 'Computed offline with the Diyanet method for the province centre; districts may differ by 1–3 minutes.'}</p>
        </>
      )}
    </ToolBody>
  );
}

function Ramadan({ lat, lng, year }: { lat: number; lng: number; year: number }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [y, setY] = useState(year);
  const days = useMemo(() => ramadanDays(y).map((d) => ({ d, t: prayerTimes(lat, lng, d) })), [y, lat, lng]);
  const today = new Date().toDateString();
  return (
    <Panel
      label={tr ? `${y} Ramazan imsakiyesi` : `Ramadan ${y}`}
      actions={<Select value={String(y)} onChange={(v) => setY(+v)} options={[year - 1, year, year + 1, year + 2].map((v) => ({ value: String(v), label: String(v) }))} className="w-24" />}
      className="min-h-0 flex-1"
      bodyClassName="overflow-auto"
    >
      <table className="w-full font-mono text-xs tabular-nums">
        <thead className="sticky top-0 bg-surface-2 text-faint">
          <tr>
            {['#', tr ? 'Tarih' : 'Date', ...(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).map((k) => NAMES[k][lang])].map((h) => (
              <th key={h} className="px-3 py-1.5 text-left font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map(({ d, t }, i) => (
            <tr key={i} className={cx('border-t border-line', d.toDateString() === today && 'bg-accent-soft')}>
              <td className="px-3 py-1 text-faint">{i + 1}</td>
              <td className="px-3">{d.toLocaleDateString(lang, { day: 'numeric', month: 'short', weekday: 'short' })}</td>
              <td className="px-3 text-accent">{hm(t.fajr)}</td>
              <td className="px-3 text-muted">{hm(t.sunrise)}</td>
              <td className="px-3 text-muted">{hm(t.dhuhr)}</td>
              <td className="px-3 text-muted">{hm(t.asr)}</td>
              <td className="px-3 text-accent">{hm(t.maghrib)}</td>
              <td className="px-3 text-muted">{hm(t.isha)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
