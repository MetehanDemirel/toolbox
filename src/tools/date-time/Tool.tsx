import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { trHolidays } from '@/data/tr/holidays';
import { cx, Field, Input, KVList, Metrics, NumField, Panel, Segmented, Select, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { addDays, addMonths, addWorkdays, day, diffYMD, iso, nextBirthday, totalDays, workdaysBetween } from './core';

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const DateInput = ({ value, onChange, label }: { value: string; onChange: (s: string) => void; label: string }) => (
  <Field label={label}>
    <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 font-mono [color-scheme:dark] dark:[color-scheme:dark]" />
  </Field>
);

function useFmt() {
  const { lang } = useI18n();
  return (d: Date) => d.toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export default function DateTime({ section = 'diff' }: ToolProps) {
  if (section === 'add') return <AddDates />;
  if (section === 'age') return <Age />;
  if (section === 'holidays') return <Holidays />;
  if (section === 'zones') return <Zones />;
  return <Diff />;
}

function Diff() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [a, setA] = useState(todayIso());
  const [b, setB] = useState(`${new Date().getFullYear() + 1}-01-01`);
  const [sat, setSat] = useState(false);
  const [hol, setHol] = useState(true);
  const ok = !!a && !!b;
  const d = ok ? diffYMD(day(a), day(b)) : null;
  const total = ok ? totalDays(day(a), day(b)) : 0;
  const wd = ok ? workdaysBetween(day(a), day(b), { saturdayWork: sat, holidays: hol }) : 0;
  return (
    <ToolBody>
      <div className="grid gap-3 sm:grid-cols-2">
        <DateInput label={tr ? 'Başlangıç' : 'Start'} value={a} onChange={setA} />
        <DateInput label={tr ? 'Bitiş' : 'End'} value={b} onChange={setB} />
      </div>
      {d && (
        <>
          <p className="text-center text-xl">
            {d.sign < 0 && '−'}
            {[d.years && `${d.years} ${tr ? 'yıl' : 'years'}`, d.months && `${d.months} ${tr ? 'ay' : 'months'}`, `${d.days} ${tr ? 'gün' : 'days'}`].filter(Boolean).join(' ')}
          </p>
          <Metrics
            items={[
              { label: tr ? 'Toplam gün' : 'Total days', value: Math.abs(total).toLocaleString(lang), accent: true },
              { label: tr ? 'Hafta' : 'Weeks', value: (Math.abs(total) / 7).toLocaleString(lang, { maximumFractionDigits: 1 }) },
              { label: tr ? 'İş günü' : 'Working days', value: wd.toLocaleString(lang) },
              { label: tr ? 'Saat' : 'Hours', value: (Math.abs(total) * 24).toLocaleString(lang) },
            ]}
          />
        </>
      )}
      <Toolbar>
        <Toggle checked={hol} onChange={setHol} label={tr ? 'Resmi tatilleri çıkar' : 'Exclude public holidays (TR)'} />
        <Toggle checked={sat} onChange={setSat} label={tr ? 'Cumartesi iş günü' : 'Saturday is a working day'} />
      </Toolbar>
      <p className="text-2xs text-faint">{tr ? 'İş günü sayımına bitiş günü dahil değildir. Arife yarım günleri iş günü sayılır.' : 'The end date is not counted. Half-day eves count as working days.'}</p>
    </ToolBody>
  );
}

function AddDates() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const fmt = useFmt();
  const [a, setA] = useState(todayIso());
  const [n, setN] = useState(30);
  const [unit, setUnit] = useState<'d' | 'wd' | 'w' | 'm' | 'y'>('d');
  const [sign, setSign] = useState<'+' | '-'>('+');
  const k = (sign === '-' ? -1 : 1) * (Number.isFinite(n) ? Math.round(n) : 0);
  const start = a ? day(a) : null;
  const res = start && (unit === 'd' ? addDays(start, k) : unit === 'w' ? addDays(start, k * 7) : unit === 'wd' ? addWorkdays(start, k, { saturdayWork: false, holidays: true }) : addMonths(start, unit === 'm' ? k : k * 12));
  return (
    <ToolBody>
      <Toolbar>
        <DateInput label={tr ? 'Tarih' : 'Date'} value={a} onChange={setA} />
        <Segmented id="add-sign" value={sign} onChange={setSign} options={[{ value: '+', label: '+' }, { value: '-', label: '−' }]} />
        <NumField lang={lang} value={n} onChange={setN} className="h-10 w-24" />
        <Segmented id="add-unit" value={unit} onChange={setUnit} options={[{ value: 'd', label: tr ? 'gün' : 'days' }, { value: 'wd', label: tr ? 'iş günü' : 'work days' }, { value: 'w', label: tr ? 'hafta' : 'weeks' }, { value: 'm', label: tr ? 'ay' : 'months' }, { value: 'y', label: tr ? 'yıl' : 'years' }]} />
      </Toolbar>
      {res && (
        <div className="rounded-lg border border-accent/30 bg-accent-soft p-6 text-center">
          <div className="text-2xl text-accent">{fmt(res)}</div>
          <div className="mt-1 font-mono text-xs text-muted">{iso(res)}</div>
        </div>
      )}
    </ToolBody>
  );
}

function Age() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const fmt = useFmt();
  const [b, setB] = useState('1995-06-15');
  const today = day(todayIso());
  const birth = b ? day(b) : null;
  const d = birth && diffYMD(birth, today);
  const nb = birth && nextBirthday(birth, today);
  return (
    <ToolBody>
      <DateInput label={tr ? 'Doğum tarihi' : 'Date of birth'} value={b} onChange={setB} />
      {d && nb && (
        <>
          <p className="text-center text-3xl">
            {d.years} <span className="text-base text-muted">{tr ? 'yaş' : 'years'}</span> {d.months} <span className="text-base text-muted">{tr ? 'ay' : 'months'}</span> {d.days} <span className="text-base text-muted">{tr ? 'gün' : 'days'}</span>
          </p>
          <Metrics
            items={[
              { label: tr ? 'Yaşanan gün' : 'Days lived', value: totalDays(birth!, today).toLocaleString(lang) },
              { label: tr ? 'Sonraki doğum günü' : 'Next birthday', value: nb.days === 0 ? (tr ? 'Bugün' : 'Today') : `${nb.days} ${tr ? 'gün' : 'days'}`, accent: true },
              { label: tr ? 'Doğduğun gün' : 'Born on', value: birth!.toLocaleDateString(lang, { weekday: 'long', timeZone: 'UTC' }) },
              { label: tr ? 'Yaşanan hafta' : 'Weeks lived', value: Math.floor(totalDays(birth!, today) / 7).toLocaleString(lang) },
            ]}
          />
          <p className="text-center text-xs text-muted">
            {tr ? `${nb.age}. yaş günü: ` : `${nb.age}th birthday: `}
            {fmt(nb.date)}
          </p>
        </>
      )}
    </ToolBody>
  );
}

function Holidays() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [year, setYear] = useState(new Date().getFullYear());
  const list = trHolidays(year);
  const today = todayIso();
  return (
    <ToolBody>
      <Toolbar>
        <Select value={String(year)} onChange={(v) => setYear(+v)} options={Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 3 + i).map((y) => ({ value: String(y), label: String(y) }))} className="w-28" />
        <span className="text-2xs text-faint">{tr ? 'Dini bayramlar Hicri takvimden hesaplanır.' : 'Religious holidays are computed from the Hijri calendar.'}</span>
      </Toolbar>
      <Panel bodyClassName="divide-y divide-line">
        {list.map((h) => (
          <div key={h.date + h.tr} className={cx('flex items-center gap-3 px-3 py-2 text-xs', h.date < today && 'opacity-50')}>
            <span className="w-24 font-mono text-muted">{h.date}</span>
            <span className="w-48 text-faint">{day(h.date).toLocaleDateString(lang, { weekday: 'long', timeZone: 'UTC' })}</span>
            <span className={h.half ? 'text-muted' : 'text-fg'}>{tr ? h.tr : h.en}</span>
            {h.half && <span className="ml-auto text-2xs text-faint">{tr ? 'yarım gün' : 'half day'}</span>}
          </div>
        ))}
      </Panel>
    </ToolBody>
  );
}

const ZONES = ['Europe/Istanbul', 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney'];

function Zones() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [now, setNow] = useState(new Date());
  const [offsetH, setOffsetH] = useState(0);
  const [zones, setZones] = useState(['Europe/Istanbul', 'Europe/London', 'America/New_York', 'Asia/Tokyo']);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const t = new Date(now.getTime() + offsetH * 3600000);
  return (
    <ToolBody>
      <Field label={`${tr ? 'Saati kaydır' : 'Shift time'}: ${offsetH >= 0 ? '+' : ''}${offsetH} ${tr ? 'sa' : 'h'}`} className="max-w-xl">
        <input type="range" min={-24} max={24} step={0.5} value={offsetH} onChange={(e) => setOffsetH(+e.target.value)} className="accent-[var(--accent)]" />
      </Field>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {zones.map((z) => {
          const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: 'numeric', hour12: false }).format(t));
          const work = h >= 9 && h < 18;
          return (
            <div key={z} className="rounded-lg border border-line bg-surface p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                {z.split('/').pop()!.replace('_', ' ')}
                <span className={cx('size-1.5 rounded-full', work ? 'bg-ok' : 'bg-faint')} title={work ? (tr ? 'Mesai saati' : 'Working hours') : ''} />
              </div>
              <div className="font-mono text-3xl tabular-nums">{t.toLocaleTimeString(tr ? 'tr-TR' : 'en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit' })}</div>
              <div className="text-2xs text-faint">{t.toLocaleDateString(lang, { timeZone: z, weekday: 'short', day: 'numeric', month: 'short' })}</div>
            </div>
          );
        })}
      </div>
      <Select value="" onChange={(z) => z && !zones.includes(z) && setZones([...zones, z])} options={[{ value: '', label: tr ? '+ Saat dilimi ekle' : '+ Add time zone' }, ...ZONES.filter((z) => !zones.includes(z)).map((z) => ({ value: z, label: z }))]} className="w-64" />
      <Panel label={tr ? 'Seçilen an' : 'Selected moment'}>
        <KVList rows={[['UTC', t.toISOString()], ['Unix', Math.floor(t.getTime() / 1000)]]} />
      </Panel>
    </ToolBody>
  );
}
