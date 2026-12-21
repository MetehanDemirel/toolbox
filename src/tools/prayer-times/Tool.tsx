import { useEffect, useMemo, useState } from 'react';
import { MapPin, Plus, Search, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { CITIES } from '@/data/tr/cities';
import { loadCities, searchCities, type City } from '@/data/world';
import { cx, IconButton, Input, Panel, Select, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { dayIn, defaultMethod, hijriDate, METHODS, NAMES, nextPrayer, prayerTimes, ramadanDays, type Method, type PrayerKey } from './core';

/** A saved place: any world city or a Turkish province. */
interface Place {
  name: string;
  country: string;
  cc: string;
  lat: number;
  lon: number;
  tz: string;
}
interface Prefs {
  place: Place;
  others: Place[];
  method: Method | 'auto';
  hanafi: boolean;
}

const IST: Place = { name: 'İstanbul', country: 'Türkiye', cc: 'TR', lat: 41.0082, lon: 28.9784, tz: 'Europe/Istanbul' };
const KEYS: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const hmIn = (d: Date, tz: string) => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: tz });
const trProvinces: Place[] = CITIES.map((c) => ({ name: c.name, country: 'Türkiye', cc: 'TR', lat: c.lat, lon: c.lng, tz: 'Europe/Istanbul' }));

function useTimes(p: Place, prefs: Prefs, now: Date) {
  const method = prefs.method === 'auto' ? defaultMethod(p.cc) : prefs.method;
  const day = dayIn(p.tz, now).toDateString();
  return useMemo(
    () => ({ times: prayerTimes(p.lat, p.lon, dayIn(p.tz, now), method, prefs.hanafi), method }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.lat, p.lon, p.tz, method, prefs.hanafi, day],
  );
}

export default function PrayerTimesTool({ section = 'today' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [prefs, setPrefs] = useState<Prefs>({ place: IST, others: [], method: 'auto', hanafi: false });
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    void Promise.all([kvGet<Partial<Prefs> | null>('prayer.prefs', null), kvGet<string | null>('prayer.city', null)]).then(([p, oldCity]) => {
      // older versions saved only a province name
      const legacy = oldCity ? trProvinces.find((x) => x.name === oldCity) : undefined;
      setPrefs((x) => ({ ...x, ...(legacy && { place: legacy }), ...p }));
    });
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const save = (p: Prefs) => {
    setPrefs(p);
    void kvSet('prayer.prefs', p);
  };

  const { place } = prefs;
  const { times, method } = useTimes(place, prefs, now);
  const next = nextPrayer(times, now);
  const target = next ? times[next] : prayerTimes(place.lat, place.lon, new Date(dayIn(place.tz, now).getTime() + 86400000), method, prefs.hanafi).fajr;
  const left = Math.max(0, target.getTime() - now.getTime());
  const pad = (n: number) => String(n).padStart(2, '0');
  const cd = `${pad(Math.floor(left / 3600000))}:${pad(Math.floor((left / 60000) % 60))}:${pad(Math.floor((left / 1000) % 60))}`;
  const localClock = now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', timeZone: place.tz });
  const awayFromHome = place.tz !== Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <ToolBody>
      <Toolbar>
        <PlacePicker tr={tr} value={place} onPick={(p) => save({ ...prefs, place: p })} />
        <Select<Method | 'auto'>
          value={prefs.method}
          onChange={(v) => save({ ...prefs, method: v })}
          options={[{ value: 'auto', label: `${tr ? 'Otomatik' : 'Auto'} · ${METHODS[defaultMethod(place.cc)][lang]}` }, ...(Object.keys(METHODS) as Method[]).map((m) => ({ value: m, label: METHODS[m][lang] }))]}
          className="w-56"
        />
        <Toggle checked={prefs.hanafi} onChange={(v) => save({ ...prefs, hanafi: v })} label={tr ? 'Hanefi ikindi' : 'Hanafi asr'} />
      </Toolbar>
      <Toolbar>
        <span className="text-xs text-muted">{dayIn(place.tz, now).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <span className="text-xs text-accent">{hijriDate(now, lang)}</span>
        {awayFromHome && (
          <span className="font-mono text-2xs text-faint">
            {tr ? 'Yerel saat' : 'Local time'} {localClock} · {place.tz}
          </span>
        )}
      </Toolbar>
      {section === 'ramadan' ? (
        <Ramadan place={place} method={method} hanafi={prefs.hanafi} year={now.getFullYear()} />
      ) : (
        <>
          <div className="rounded-lg border border-line bg-surface py-6 text-center">
            <div className="text-xs text-muted">
              {place.name} · {next ? `${NAMES[next][lang]} ${tr ? 'vaktine kalan' : 'in'}` : tr ? 'Yarınki imsaka kalan' : 'Until tomorrow’s Fajr'}
            </div>
            <div className="font-mono text-5xl tabular-nums tracking-tight">{cd}</div>
          </div>
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
            {KEYS.map((k) => (
              <div key={k} className={cx('rounded-lg border p-3 text-center', k === next ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface')}>
                <div className={cx('text-xs', k === next ? 'text-accent' : 'text-muted')}>{NAMES[k][lang]}</div>
                <div className="font-mono text-2xl tabular-nums">{hmIn(times[k], place.tz)}</div>
              </div>
            ))}
          </div>
          <OtherPlaces prefs={prefs} save={save} now={now} />
          <p className="text-2xs text-faint">
            {tr
              ? 'Vakitler çevrimdışı hesaplanır ve o yerin saat diliminde gösterilir. Türkiye için Diyanet yöntemi kullanılır; ilçelerde 1–3 dakika fark olabilir.'
              : 'Computed offline and shown in each place’s own time zone. Turkey uses the Diyanet method; districts may differ by 1–3 minutes.'}
          </p>
        </>
      )}
    </ToolBody>
  );
}

function OtherPlaces({ prefs, save, now }: { prefs: Prefs; save: (p: Prefs) => void; now: Date }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  return (
    <Panel
      label={tr ? 'Diğer yerler' : 'Other places'}
      actions={<PlacePicker tr={tr} compact onPick={(p) => !prefs.others.some((o) => o.name === p.name && o.cc === p.cc) && save({ ...prefs, others: [...prefs.others, p] })} />}
      bodyClassName="overflow-auto"
    >
      {prefs.others.length === 0 ? (
        <p className="p-3 text-2xs text-faint">{tr ? 'Başka şehirlerin vakitlerini yan yana görmek için ekleyin (ör. Mekke, Londra, Berlin).' : 'Add cities to compare their times side by side (e.g. Makkah, London, Berlin).'}</p>
      ) : (
        <table className="w-full font-mono text-xs tabular-nums">
          <thead className="text-faint">
            <tr>
              <th className="px-3 py-1.5 text-left font-normal">{tr ? 'Yer' : 'Place'}</th>
              {KEYS.map((k) => (
                <th key={k} className="px-2 py-1.5 text-left font-normal">
                  {NAMES[k][lang]}
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {prefs.others.map((p, i) => (
              <OtherRow key={`${p.name}${p.cc}`} p={p} prefs={prefs} now={now} onMain={() => save({ ...prefs, place: p, others: prefs.others.map((o, j) => (j === i ? prefs.place : o)) })} onRemove={() => save({ ...prefs, others: prefs.others.filter((_, j) => j !== i) })} />
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function OtherRow({ p, prefs, now, onMain, onRemove }: { p: Place; prefs: Prefs; now: Date; onMain: () => void; onRemove: () => void }) {
  const { times } = useTimes(p, prefs, now);
  const next = nextPrayer(times, now);
  return (
    <tr className="group border-t border-line">
      <td className="px-3 py-1 font-sans">
        <button type="button" onClick={onMain} className="text-left hover:text-accent">
          {p.name}
          <span className="ml-1 text-2xs text-faint">{p.cc}</span>
        </button>
      </td>
      {KEYS.map((k) => (
        <td key={k} className={cx('px-2', k === next ? 'text-accent' : 'text-muted')}>
          {hmIn(times[k], p.tz)}
        </td>
      ))}
      <td className="pr-2 text-right">
        <IconButton label="remove" className="opacity-0 group-hover:opacity-100" onClick={onRemove}>
          <X size={12} />
        </IconButton>
      </td>
    </tr>
  );
}

/** Search box over 81 provinces + ~34k world cities. */
function PlacePicker({ tr, value, onPick, compact }: { tr: boolean; value?: Place; onPick: (p: Place) => void; compact?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [world, setWorld] = useState<City[]>([]);
  useEffect(() => {
    if (open && !world.length) void loadCities().then(setWorld).catch(() => {});
  }, [open, world.length]);
  const results = useMemo<Place[]>(() => {
    if (!q.trim()) return trProvinces.slice(0, 0);
    const fq = q.trim().toLocaleLowerCase('tr');
    const tr81 = trProvinces.filter((p) => p.name.toLocaleLowerCase('tr').startsWith(fq)).slice(0, 4);
    const w = searchCities(world, q, 10)
      .filter((c) => !(c.cc === 'TR' && tr81.some((t) => t.name === c.name)))
      .map((c) => ({ name: c.name, country: c.country, cc: c.cc, lat: c.lat, lon: c.lon, tz: c.tz }));
    return [...tr81, ...w].slice(0, 10);
  }, [q, world]);
  return (
    <div className={cx('relative', compact ? 'w-48' : 'w-72')}>
      {compact ? <Plus size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-faint" /> : <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-faint" />}
      <Input
        value={q}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => setQ(e.target.value)}
        placeholder={compact ? (tr ? 'Şehir ekle' : 'Add a city') : value ? `${value.name}, ${value.country}` : tr ? 'Şehir ara' : 'Search a city'}
        className="w-full pl-7"
      />
      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-lg bg-surface p-1 shadow-pop">
          {results.map((p, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(p);
                setQ('');
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-surface-2"
            >
              <MapPin size={12} className="shrink-0 text-accent" />
              <span className="truncate">{p.name}</span>
              <span className="ml-auto shrink-0 text-2xs text-faint">{p.country}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Ramadan({ place, method, hanafi, year }: { place: Place; method: Method; hanafi: boolean; year: number }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [y, setY] = useState(year);
  const days = useMemo(() => ramadanDays(y).map((d) => ({ d, t: prayerTimes(place.lat, place.lon, d, method, hanafi) })), [y, place, method, hanafi]);
  const today = dayIn(place.tz, new Date()).toDateString();
  const hm = (d: Date) => hmIn(d, place.tz);
  return (
    <Panel
      label={tr ? `${place.name} · ${y} Ramazan imsakiyesi` : `${place.name} · Ramadan ${y}`}
      actions={<Select value={String(y)} onChange={(v) => setY(+v)} options={[year - 1, year, year + 1, year + 2].map((v) => ({ value: String(v), label: String(v) }))} className="w-24" />}
      className="min-h-0 flex-1"
      bodyClassName="overflow-auto"
    >
      <table className="w-full font-mono text-xs tabular-nums">
        <thead className="sticky top-0 bg-surface-2 text-faint">
          <tr>
            {['#', tr ? 'Tarih' : 'Date', ...KEYS.map((k) => NAMES[k][lang])].map((h) => (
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
