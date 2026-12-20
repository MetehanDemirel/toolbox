import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Play, Square } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, Field, NumField, Segmented, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { detectPitch, noteFromFreq } from './core';

export default function MetronomeTuner({ section = 'metronome' }: ToolProps) {
  return section === 'tuner' ? <Tuner /> : <Metronome />;
}

function Metronome() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [bpm, setBpm] = useState(100);
  const [beats, setBeats] = useState<'2' | '3' | '4' | '6'>('4');
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  const cfg = useRef({ bpm, beats: +beats });
  cfg.current = { bpm, beats: +beats };

  // look-ahead scheduler: audio is scheduled ~100ms ahead so timing doesn't depend on the UI thread
  useEffect(() => {
    if (!running) return;
    const ctx = new AudioContext();
    let next = ctx.currentTime + 0.05;
    let n = 0;
    const id = setInterval(() => {
      while (next < ctx.currentTime + 0.1) {
        const accent = n % cfg.current.beats === 0;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = accent ? 1600 : 1000;
        g.gain.setValueAtTime(accent ? 0.4 : 0.25, next);
        g.gain.exponentialRampToValueAtTime(0.001, next + 0.05);
        o.connect(g).connect(ctx.destination);
        o.start(next);
        o.stop(next + 0.06);
        const which = n % cfg.current.beats;
        setTimeout(() => setBeat(which), Math.max(0, (next - ctx.currentTime) * 1000));
        next += 60 / Math.max(20, Math.min(300, cfg.current.bpm || 100));
        n++;
      }
    }, 25);
    return () => {
      clearInterval(id);
      void ctx.close();
      setBeat(-1);
    };
  }, [running]);

  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now].slice(-6);
    if (taps.current.length >= 2) {
      const gaps = taps.current.slice(1).map((t, i) => t - taps.current[i]);
      setBpm(Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)));
    }
  };

  return (
    <ToolBody className="items-center">
      <div className="font-mono text-8xl tabular-nums">{bpm}</div>
      <div className="text-xs text-muted">BPM</div>
      <Field label="" className="w-full max-w-md">
        <input type="range" min={30} max={240} value={bpm} onChange={(e) => setBpm(+e.target.value)} className="accent-[var(--accent)]" />
      </Field>
      <div className="flex gap-3">
        {Array.from({ length: +beats }, (_, i) => (
          <span key={i} className={cx('size-5 rounded-full border-2 transition-colors duration-75', beat === i ? (i === 0 ? 'border-accent bg-accent' : 'border-fg bg-fg') : 'border-line-strong')} />
        ))}
      </div>
      <Toolbar>
        <Segmented id="beats" value={beats} onChange={setBeats} options={['2', '3', '4', '6'].map((b) => ({ value: b as '4', label: `${b}/4` }))} />
        <NumField lang={lang} value={bpm} onChange={(v) => setBpm(Math.max(20, Math.min(300, Math.round(v) || 100)))} className="w-20" />
        <Button onClick={tap}>{tr ? 'Tap tempo' : 'Tap tempo'}</Button>
        <Button variant="accent" className="h-9 px-6" onClick={() => setRunning(!running)}>
          {running ? <Square size={14} /> : <Play size={14} />} {running ? (tr ? 'Durdur' : 'Stop') : tr ? 'Başlat' : 'Start'}
        </Button>
      </Toolbar>
    </ToolBody>
  );
}

function Tuner() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [on, setOn] = useState(false);
  const [freq, setFreq] = useState<number | null>(null);
  const [a4, setA4] = useState(440);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 4096;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let smooth: number | null = null;
    const id = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const f = detectPitch(buf, ctx.sampleRate);
      if (f) smooth = smooth ? smooth * 0.7 + f * 0.3 : f;
      setFreq(f ? smooth : null);
    }, 60);
    setOn(true);
    stop.current = () => {
      clearInterval(id);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      setOn(false);
      setFreq(null);
    };
  };

  const note = freq ? noteFromFreq(freq, a4) : null;
  const inTune = note && Math.abs(note.cents) <= 5;

  return (
    <ToolBody className="items-center">
      <div className={cx('font-mono text-8xl', inTune ? 'text-ok' : 'text-fg')}>{note ? note.name : '–'}<span className="text-3xl text-muted">{note?.octave}</span></div>
      <div className="font-mono text-sm text-muted">{freq ? `${freq.toFixed(1)} Hz → ${note!.target.toFixed(1)} Hz` : tr ? 'Bir nota çalın' : 'Play a note'}</div>
      <div className="relative h-10 w-full max-w-lg">
        <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-ok" />
        {Array.from({ length: 11 }, (_, i) => (
          <div key={i} className="absolute top-3 h-4 w-px bg-line-strong" style={{ left: `${i * 10}%` }} />
        ))}
        {note && <div className={cx('absolute top-1 h-8 w-1.5 -translate-x-1/2 rounded-full transition-[left] duration-100', inTune ? 'bg-ok' : 'bg-accent')} style={{ left: `${50 + Math.max(-50, Math.min(50, note.cents))}%` }} />}
      </div>
      <div className="font-mono text-xs text-faint">{note ? `${note.cents > 0 ? '+' : ''}${note.cents} cent` : ''}</div>
      <Toolbar>
        <Button variant={on ? 'solid' : 'accent'} className="h-9 px-5" onClick={() => (on ? stop.current() : void start().catch(() => alert(tr ? 'Mikrofon izni verilmedi.' : 'Microphone permission denied.')))}>
          {on ? <MicOff size={14} /> : <Mic size={14} />} {on ? (tr ? 'Durdur' : 'Stop') : tr ? 'Akordu başlat' : 'Start tuner'}
        </Button>
        <NumField lang={lang} value={a4} onChange={(v) => setA4(v || 440)} suffix="A4 Hz" className="w-28" />
      </Toolbar>
      <p className="text-2xs text-faint">{tr ? 'Gitar standart akort: E2 A2 D3 G3 B3 E4' : 'Standard guitar tuning: E2 A2 D3 G3 B3 E4'}</p>
    </ToolBody>
  );
}
