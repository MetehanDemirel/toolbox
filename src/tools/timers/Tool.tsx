import { useEffect, useRef, useState } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { beep, notify } from '@/lib/beep';
import { Button, cx, NumField, Panel, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

const fmt = (ms: number, cs = false) => {
  const s = Math.max(0, ms) / 1000;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s / 60) % 60);
  const sec = Math.floor(s % 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${h ? `${h}:` : ''}${p(m)}:${p(sec)}${cs ? `.${p(Math.floor((ms % 1000) / 10))}` : ''}`;
};

/** Wall-clock based ticker so timers stay accurate when the window is throttled. */
function useClock(running: boolean, interval = 100) {
  const [, setT] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setT((x) => x + 1), interval);
    return () => clearInterval(id);
  }, [running, interval]);
}

function Ring({ fraction, children, tone = 'accent' }: { fraction: number; children: React.ReactNode; tone?: 'accent' | 'ok' }) {
  const r = 120;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto grid size-[280px] place-items-center">
      <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90">
        <circle cx="140" cy="140" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
        <circle cx="140" cy="140" r={r} fill="none" stroke={tone === 'ok' ? 'var(--ok)' : 'var(--accent)'} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} className="transition-[stroke-dashoffset] duration-200" />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

export default function Timers({ section = 'pomodoro' }: ToolProps) {
  if (section === 'countdown') return <Countdown />;
  if (section === 'stopwatch') return <Stopwatch />;
  return <Pomodoro />;
}

function Pomodoro() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [work, setWork] = useState(25);
  const [brk, setBrk] = useState(5);
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [endAt, setEndAt] = useState<number | null>(null);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [stats, setStats] = useState<Record<string, number>>({});
  const total = (phase === 'work' ? work : brk) * 60000;
  const left = endAt ? endAt - Date.now() : (pausedLeft ?? total);
  useClock(!!endAt, 200);

  useEffect(() => {
    void kvGet<Record<string, number>>('pomodoro.stats', {}).then(setStats);
  }, []);

  useEffect(() => {
    if (!endAt || left > 0) return;
    beep(phase === 'work' ? 660 : 880, 180, 3);
    void notify(phase === 'work' ? (tr ? 'Mola zamanı' : 'Break time') : tr ? 'Odak zamanı' : 'Focus time', 'toolbox');
    if (phase === 'work') {
      const key = new Date().toISOString().slice(0, 10);
      const next = { ...stats, [key]: (stats[key] ?? 0) + 1 };
      setStats(next);
      void kvSet('pomodoro.stats', next);
    }
    const np = phase === 'work' ? 'break' : 'work';
    setPhase(np);
    setEndAt(Date.now() + (np === 'work' ? work : brk) * 60000);
  }, [left, endAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = stats[new Date().toISOString().slice(0, 10)] ?? 0;
  const week = Object.entries(stats)
    .filter(([d]) => Date.now() - new Date(d).getTime() < 7 * 86400000)
    .reduce((a, [, n]) => a + n, 0);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { d, n: stats[d] ?? 0 };
  });
  const maxN = Math.max(1, ...days.map((x) => x.n));

  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Odak (dk)' : 'Focus (min)'} value={work} onChange={(v) => setWork(Math.max(1, v || 25))} className="w-24" />
        <NumField lang={lang} label={tr ? 'Mola (dk)' : 'Break (min)'} value={brk} onChange={(v) => setBrk(Math.max(1, v || 5))} className="w-24" />
      </Toolbar>
      <Ring fraction={1 - left / total} tone={phase === 'break' ? 'ok' : 'accent'}>
        <div className={cx('text-xs', phase === 'work' ? 'text-accent' : 'text-ok')}>{phase === 'work' ? (tr ? 'Odak' : 'Focus') : tr ? 'Mola' : 'Break'}</div>
        <div className="font-mono text-6xl tabular-nums">{fmt(left)}</div>
      </Ring>
      <div className="flex justify-center gap-2">
        <Button
          variant="accent"
          className="h-9 px-5"
          onClick={() => {
            if (endAt) {
              setPausedLeft(endAt - Date.now());
              setEndAt(null);
            } else {
              setEndAt(Date.now() + (pausedLeft ?? total));
              setPausedLeft(null);
            }
          }}
        >
          {endAt ? <Pause size={14} /> : <Play size={14} />} {endAt ? (tr ? 'Duraklat' : 'Pause') : tr ? 'Başlat' : 'Start'}
        </Button>
        <Button className="h-9" onClick={() => (setEndAt(null), setPausedLeft(null), setPhase('work'))}>
          <RotateCcw size={14} />
        </Button>
      </div>
      <Panel label={`${tr ? 'Bugün' : 'Today'} ${today} · ${tr ? 'Son 7 gün' : 'Last 7 days'} ${week}`} bodyClassName="p-3">
        <div className="flex h-20 items-end gap-1">
          {days.map((x) => (
            <div key={x.d} className="flex flex-1 flex-col items-center gap-1" title={`${x.d}: ${x.n}`}>
              <div className="w-full rounded-t-sm bg-accent/70" style={{ height: `${(x.n / maxN) * 56}px` }} />
              <span className="font-mono text-[9px] text-faint">{x.d.slice(8)}</span>
            </div>
          ))}
        </div>
      </Panel>
    </ToolBody>
  );
}

function Countdown() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [mins, setMins] = useState(10);
  const [secs, setSecs] = useState(0);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [paused, setPaused] = useState<number | null>(null);
  const total = ((mins || 0) * 60 + (secs || 0)) * 1000;
  const left = endAt ? endAt - Date.now() : (paused ?? total);
  const fired = useRef(false);
  useClock(!!endAt, 100);
  useEffect(() => {
    if (endAt && left <= 0 && !fired.current) {
      fired.current = true;
      beep(880, 220, 4);
      void notify(tr ? 'Süre doldu' : 'Time is up', 'toolbox');
      setEndAt(null);
      setPaused(0);
    }
  }, [left, endAt, tr]);
  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Dakika' : 'Minutes'} value={mins} onChange={setMins} className="w-24" />
        <NumField lang={lang} label={tr ? 'Saniye' : 'Seconds'} value={secs} onChange={setSecs} className="w-24" />
        {[1, 3, 5, 10, 15, 30, 60].map((m) => (
          <Button key={m} variant="ghost" onClick={() => (setMins(m), setSecs(0), setPaused(null), setEndAt(null))}>
            {m} {tr ? 'dk' : 'min'}
          </Button>
        ))}
      </Toolbar>
      <Ring fraction={total ? 1 - left / total : 0}>
        <div className={cx('font-mono text-6xl tabular-nums', left <= 0 && paused === 0 && 'animate-pulse text-err')}>{fmt(left)}</div>
      </Ring>
      <div className="flex justify-center gap-2">
        <Button
          variant="accent"
          className="h-9 px-5"
          disabled={!total}
          onClick={() => {
            fired.current = false;
            if (endAt) (setPaused(endAt - Date.now()), setEndAt(null));
            else (setEndAt(Date.now() + (paused || total)), setPaused(null));
          }}
        >
          {endAt ? <Pause size={14} /> : <Play size={14} />}
        </Button>
        <Button className="h-9" onClick={() => (setEndAt(null), setPaused(null))}>
          <RotateCcw size={14} />
        </Button>
      </div>
    </ToolBody>
  );
}

function Stopwatch() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [start, setStart] = useState<number | null>(null);
  const [acc, setAcc] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  useClock(start !== null, 30);
  const elapsed = acc + (start ? Date.now() - start : 0);
  const splits = laps.map((l, i) => l - (laps[i - 1] ?? 0));
  const best = splits.length > 1 ? Math.min(...splits) : -1;
  const worst = splits.length > 1 ? Math.max(...splits) : -1;
  return (
    <ToolBody>
      <div className="py-6 text-center font-mono text-7xl tabular-nums">{fmt(elapsed, true)}</div>
      <div className="flex justify-center gap-2">
        <Button variant="accent" className="h-9 px-5" onClick={() => (start ? (setAcc(elapsed), setStart(null)) : setStart(Date.now()))}>
          {start ? <Pause size={14} /> : <Play size={14} />} {start ? (tr ? 'Durdur' : 'Stop') : tr ? 'Başlat' : 'Start'}
        </Button>
        <Button className="h-9" disabled={!start} onClick={() => setLaps([...laps, elapsed])}>
          <Flag size={14} /> {tr ? 'Tur' : 'Lap'}
        </Button>
        <Button className="h-9" onClick={() => (setStart(null), setAcc(0), setLaps([]))}>
          <RotateCcw size={14} />
        </Button>
      </div>
      {laps.length > 0 && (
        <Panel bodyClassName="max-h-72 overflow-auto">
          {[...laps].reverse().map((l, ri) => {
            const i = laps.length - 1 - ri;
            return (
              <div key={i} className={cx('flex justify-between border-b border-line px-4 py-1.5 font-mono text-sm', splits[i] === best && 'text-ok', splits[i] === worst && 'text-err')}>
                <span className="text-faint">{tr ? 'Tur' : 'Lap'} {i + 1}</span>
                <span>{fmt(splits[i], true)}</span>
                <span className="text-muted">{fmt(l, true)}</span>
              </div>
            );
          })}
        </Panel>
      )}
    </ToolBody>
  );
}
