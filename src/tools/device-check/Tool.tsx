import { useEffect, useRef, useState } from 'react';
import { Maximize, Mic, MicOff, Volume2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, cx, KVList, Panel, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

export default function DeviceCheck({ section = 'keyboard' }: ToolProps) {
  if (section === 'screen') return <Screen />;
  if (section === 'audio') return <Audio />;
  if (section === 'info') return <Info />;
  return <Keys />;
}

// Simplified 60% layout keyed by event.code, so it works for any language layout
const ROWS: [string, string, number?][][] = [
  [['Escape', 'Esc'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 2]],
  [['Tab', 'Tab', 1.5], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
  [['CapsLock', 'Caps', 1.8], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['Semicolon', ';'], ['Quote', "'"], ['Enter', '↵', 2.2]],
  [['ShiftLeft', 'Shift', 2.3], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.7]],
  [['ControlLeft', 'Ctrl', 1.5], ['MetaLeft', 'Win', 1.2], ['AltLeft', 'Alt', 1.2], ['Space', '', 6.3], ['AltRight', 'AltGr', 1.2], ['ContextMenu', '☰', 1.2], ['ControlRight', 'Ctrl', 1.5]],
];

function Keys() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [down, setDown] = useState<Set<string>>(new Set());
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [maxRoll, setMaxRoll] = useState(0);
  const [last, setLast] = useState('');
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      e.preventDefault();
      setLast(`${e.key} · ${e.code}`);
      setDown((d) => {
        const n = new Set(d).add(e.code);
        setMaxRoll((m) => Math.max(m, n.size));
        return n;
      });
      setSeen((s) => new Set(s).add(e.code));
    };
    const ku = (e: KeyboardEvent) =>
      setDown((d) => {
        const n = new Set(d);
        n.delete(e.code);
        return n;
      });
    const blur = () => setDown(new Set());
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    };
  }, []);
  return (
    <ToolBody>
      <Toolbar>
        <span className="text-xs text-muted">{tr ? 'Tuşlara basın. Basılan tuşlar yeşil kalır.' : 'Press keys. Tested keys stay highlighted.'}</span>
        <span className="ml-auto font-mono text-xs">{last}</span>
        <span className="font-mono text-xs text-accent">
          {tr ? 'Eşzamanlı' : 'Rollover'}: {down.size} / max {maxRoll}
        </span>
        <Button variant="ghost" onClick={() => (setSeen(new Set()), setMaxRoll(0))}>
          {tr ? 'Sıfırla' : 'Reset'}
        </Button>
      </Toolbar>
      <div className="flex flex-col gap-1.5 rounded-lg border border-line bg-sunken p-4">
        {ROWS.map((row, r) => (
          <div key={r} className="flex gap-1.5">
            {row.map(([code, label, w = 1]) => (
              <div
                key={code}
                style={{ flex: w }}
                className={cx(
                  'grid h-11 place-items-center rounded-md border font-mono text-xs transition-colors duration-75',
                  down.has(code) ? 'border-accent bg-accent text-accent-fg' : seen.has(code) ? 'border-ok/40 bg-ok/15 text-ok' : 'border-line bg-surface text-muted',
                )}
              >
                {label}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="text-2xs text-faint">{tr ? `${seen.size} farklı tuş test edildi. Sistem kısayolları (Alt+Tab, Win) yakalanamayabilir.` : `${seen.size} distinct keys tested. System shortcuts (Alt+Tab, Win) may not be capturable.`}</p>
    </ToolBody>
  );
}

const SCREEN_COLORS = ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#808080', '#ffff00', '#00ffff', '#ff00ff'];

function Screen() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [i, setI] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (i === null) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setI(null);
      else if (e.key === 'ArrowLeft') setI((x) => ((x ?? 0) + SCREEN_COLORS.length - 1) % SCREEN_COLORS.length);
      else setI((x) => ((x ?? 0) + 1) % SCREEN_COLORS.length);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [i]);
  const startTest = async () => {
    setI(0);
    await ref.current?.requestFullscreen?.().catch(() => {});
  };
  return (
    <ToolBody>
      <div className="flex flex-wrap gap-2">
        {SCREEN_COLORS.map((c) => (
          <span key={c} className="size-10 rounded-md border border-line" style={{ background: c }} />
        ))}
      </div>
      <Button variant="accent" className="w-fit" onClick={() => void startTest()}>
        <Maximize size={13} /> {tr ? 'Tam ekran testi başlat' : 'Start full-screen test'}
      </Button>
      <p className="text-xs text-muted">{tr ? 'Her renkte ekranı dikkatle inceleyin. Tıklayın veya bir tuşa basın: sonraki renk. Esc: çıkış.' : 'Inspect the screen on each colour. Click or press a key for the next colour. Esc exits.'}</p>
      <div
        ref={ref}
        onClick={() => setI((x) => (x === null ? null : (x + 1) % SCREEN_COLORS.length))}
        className={cx('fixed inset-0 z-[100] cursor-none', i === null && 'hidden')}
        style={{ background: i === null ? undefined : SCREEN_COLORS[i] }}
        onDoubleClick={() => (setI(null), void document.exitFullscreen?.().catch(() => {}))}
      />
    </ToolBody>
  );
}

function Audio() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [level, setLevel] = useState(0);
  const [peak, setPeak] = useState(0);
  const [on, setOn] = useState(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const tone = (pan: number) => {
    const c = new AudioContext();
    const o = c.createOscillator();
    const g = c.createGain();
    const p = c.createStereoPanner();
    o.frequency.value = 440;
    p.pan.value = pan;
    g.gain.setValueAtTime(0.2, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.9);
    o.connect(g).connect(p).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 1);
    setTimeout(() => void c.close(), 1200);
  };

  const startMic = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const c = new AudioContext();
    const an = c.createAnalyser();
    an.fftSize = 1024;
    c.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let raf = 0;
    const loop = () => {
      an.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length);
      const l = Math.min(1, rms * 4);
      setLevel(l);
      setPeak((p) => Math.max(p * 0.995, l));
      raf = requestAnimationFrame(loop);
    };
    loop();
    setOn(true);
    stop.current = () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      void c.close();
      setOn(false);
      setLevel(0);
    };
  };

  return (
    <ToolBody>
      <Panel label={tr ? 'Hoparlör' : 'Speakers'} bodyClassName="flex gap-2 p-3">
        <Button onClick={() => tone(-1)}>
          <Volume2 size={13} /> {tr ? 'Sol' : 'Left'}
        </Button>
        <Button onClick={() => tone(0)}>
          <Volume2 size={13} /> {tr ? 'Orta' : 'Centre'}
        </Button>
        <Button onClick={() => tone(1)}>
          <Volume2 size={13} /> {tr ? 'Sağ' : 'Right'}
        </Button>
      </Panel>
      <Panel label={tr ? 'Mikrofon' : 'Microphone'} bodyClassName="flex flex-col gap-3 p-3">
        <Button variant={on ? 'solid' : 'accent'} className="w-fit" onClick={() => (on ? stop.current() : void startMic().catch(() => alert(tr ? 'Mikrofon izni verilmedi.' : 'Microphone permission denied.')))}>
          {on ? <MicOff size={13} /> : <Mic size={13} />} {on ? (tr ? 'Durdur' : 'Stop') : tr ? 'Mikrofonu test et' : 'Test microphone'}
        </Button>
        <div className="relative h-4 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
          <div className="absolute top-0 h-full w-0.5 bg-fg" style={{ left: `${peak * 100}%` }} />
        </div>
        <p className="text-2xs text-faint">{tr ? 'Konuşun; çubuk hareket ediyorsa mikrofon çalışıyor. Ses hiçbir yere kaydedilmez.' : 'Speak; if the bar moves, the mic works. Nothing is recorded.'}</p>
      </Panel>
    </ToolBody>
  );
}

function Info() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [gpu, setGpu] = useState('—');
  useEffect(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl && ext) setGpu(String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)));
  }, []);
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string } };
  const rows: [string, string][] = [
    [tr ? 'Ekran' : 'Screen', `${screen.width} × ${screen.height} @ ${devicePixelRatio}x (${screen.colorDepth}-bit)`],
    [tr ? 'Pencere' : 'Viewport', `${innerWidth} × ${innerHeight}`],
    ['GPU', gpu],
    [tr ? 'İşlemci çekirdeği' : 'CPU threads', String(navigator.hardwareConcurrency ?? '—')],
    [tr ? 'Bellek (yaklaşık)' : 'Memory (approx.)', nav.deviceMemory ? `${nav.deviceMemory} GB+` : '—'],
    [tr ? 'Dil' : 'Language', navigator.languages.join(', ')],
    [tr ? 'Saat dilimi' : 'Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone],
    [tr ? 'Platform' : 'Platform', navigator.userAgent],
    [tr ? 'Dokunmatik' : 'Touch points', String(navigator.maxTouchPoints)],
    [tr ? 'Renk düzeni' : 'Colour scheme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'],
    ['WebGPU', 'gpu' in navigator ? '✓' : '✕'],
    ['WebCodecs', 'VideoEncoder' in window ? '✓' : '✕'],
    ['SharedArrayBuffer', typeof SharedArrayBuffer !== 'undefined' && crossOriginIsolated ? '✓' : '✕'],
    [tr ? 'Güvenli bağlam' : 'Secure context', isSecureContext ? '✓' : '✕'],
  ];
  return (
    <ToolBody>
      <Panel label={tr ? 'Ortam raporu' : 'Environment report'} actions={<CopyButton text={rows.map(([k, v]) => `${k}: ${v}`).join('\n')} compact />}>
        <KVList rows={rows} />
      </Panel>
    </ToolBody>
  );
}
