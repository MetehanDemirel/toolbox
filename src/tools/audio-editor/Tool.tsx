import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, DropZone, IconButton, NumField, Panel, Segmented, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, RangeBar, useJob, useMedia } from '@/design/media-ui';
import { ext, hms } from '@/lib/ffmpeg';
import type { ToolProps } from '@/lib/types';
import { audioArgs, MIME, type AudioFmt } from './core';

export default function AudioEditor({ input, section = 'edit' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { file, add, error } = useMedia(input);
  const ringtone = section === 'ringtone';
  const extract = section === 'extract';
  const job = useJob();
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const [mode, setMode] = useState<'keep' | 'cut' | 'all'>(extract ? 'all' : 'keep');
  const [fmt, setFmt] = useState<AudioFmt>(ringtone ? 'm4r' : 'mp3');
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(ringtone ? 1.5 : 0);
  const [normalize, setNormalize] = useState(false);
  const [gain, setGain] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [bitrate, setBitrate] = useState(192);
  const [mono, setMono] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const wave = useRef<HTMLCanvasElement>(null);
  const dur = file?.duration ?? 0;

  useEffect(() => {
    setFmt(ringtone ? 'm4r' : 'mp3');
    setMode(extract ? 'all' : 'keep');
    setFadeOut(ringtone ? 1.5 : 0);
  }, [ringtone, extract]);

  // Decode once for the waveform; ringtones default to the first 30 s.
  useEffect(() => {
    setPeaks(null);
    if (!file) return;
    setRange([0, ringtone ? Math.min(30, file.duration) : file.duration]);
    let live = true;
    void (async () => {
      try {
        const ctx = new OfflineAudioContext(1, 1, 44100);
        const buf = await ctx.decodeAudioData(await file.file.arrayBuffer());
        const ch = buf.getChannelData(0);
        const n = 1200;
        const step = Math.floor(ch.length / n) || 1;
        const p = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let j = i * step; j < (i + 1) * step && j < ch.length; j += 4) m = Math.max(m, Math.abs(ch[j]));
          p[i] = m;
        }
        if (live) setPeaks(p);
      } catch {
        // Undecodable in the browser (e.g. WMA): editing still works through ffmpeg.
      }
    })();
    return () => {
      live = false;
    };
  }, [file, ringtone]);

  useEffect(() => {
    const c = wave.current;
    if (!c || !peaks) return;
    c.width = c.clientWidth * devicePixelRatio;
    c.height = 96 * devicePixelRatio;
    const ctx = c.getContext('2d')!;
    const css = getComputedStyle(document.documentElement);
    ctx.clearRect(0, 0, c.width, c.height);
    const max = Math.max(...peaks) || 1;
    for (let i = 0; i < peaks.length; i++) {
      const x = (i / peaks.length) * c.width;
      const t = (i / peaks.length) * dur;
      const inSel = t >= range[0] && t <= range[1];
      ctx.fillStyle = (mode === 'cut' ? !inSel : inSel || mode === 'all') ? css.getPropertyValue('--accent') : css.getPropertyValue('--fg-faint');
      const h = (peaks[i] / max) * c.height * 0.92;
      ctx.fillRect(x, (c.height - h) / 2, Math.max(1, c.width / peaks.length - 0.5), h);
    }
  }, [peaks, range, mode, dur]);

  // Preview plays the selection.
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const tick = () => {
      setNow(a.currentTime);
      if (playing && mode === 'keep' && a.currentTime >= range[1]) {
        a.pause();
        setPlaying(false);
      }
    };
    a.addEventListener('timeupdate', tick);
    return () => a.removeEventListener('timeupdate', tick);
  }, [playing, range, mode]);

  const toggle = () => {
    const a = audio.current!;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else {
      if (mode === 'keep' && (a.currentTime < range[0] || a.currentTime >= range[1])) a.currentTime = range[0];
      a.playbackRate = speed;
      void a.play();
      setPlaying(true);
    }
  };

  const run = () => {
    if (!file) return;
    const inName = `in.${ext(file.file.name)}`;
    const out = `${file.file.name.replace(/\.[^.]+$/, '')}${ringtone ? '-ringtone' : '-edit'}.${fmt}`;
    void job.run({ inputs: [{ name: inName, data: file.file }], args: audioArgs({ input: inName, output: `out.${fmt}`, fmt, duration: dur, start: range[0], end: range[1], mode, fadeIn, fadeOut, normalize, gainDb: gain, speed, bitrate, mono }), output: `out.${fmt}` }, out, MIME[fmt]);
  };

  const outLen = (mode === 'keep' ? range[1] - range[0] : mode === 'cut' ? dur - (range[1] - range[0]) : dur) / speed;
  const lossy = !['wav', 'flac'].includes(fmt);

  return (
    <ToolBody>
      <DropZone accept="audio/*,video/*,.m4a,.flac,.opus,.wma,.mkv" onFiles={(f) => void add(f)} hint={extract ? (tr ? 'Sesini çıkaracağın videoyu bırak' : 'Drop a video to extract its audio') : tr ? 'Ses veya video dosyası bırak' : 'Drop an audio or video file'} className="py-6" />
      {error && <Status tone="err" items={[tr ? 'Desteklenmeyen dosya' : 'Unsupported file']} />}
      {file && (
        <>
          <Panel label={`${file.file.name} · ${hms(dur)}`} bodyClassName="flex flex-col gap-2 p-3">
            {file.url && <audio ref={audio} src={file.url} onEnded={() => setPlaying(false)} />}
            <canvas ref={wave} className="h-24 w-full" />
            {!peaks && <Status items={[tr ? 'Dalga biçimi hazırlanıyor…' : 'Preparing waveform…']} />}
            {mode !== 'all' && <RangeBar duration={dur} start={range[0]} end={range[1]} current={now} onChange={(s, e) => setRange([s, e])} />}
            <Toolbar>
              {file.url && <IconButton label={playing ? 'Pause' : 'Play'} onClick={toggle}>{playing ? <Pause size={14} /> : <Play size={14} />}</IconButton>}
              <span className="font-mono text-2xs text-muted">{hms(now)}</span>
              {!extract && <Segmented id="amode" value={mode} onChange={setMode} options={[{ value: 'keep', label: tr ? 'Seçimi tut' : 'Keep selection' }, { value: 'cut', label: tr ? 'Seçimi kes' : 'Cut selection' }, { value: 'all', label: tr ? 'Tamamı' : 'Whole file' }]} />}
              {mode !== 'all' && <span className="font-mono text-2xs text-faint">{hms(range[0])} → {hms(range[1])}</span>}
              {mode !== 'all' && file.url && (
                <>
                  <Button variant="ghost" onClick={() => setRange([Math.min(now, range[1] - 0.1), range[1]])}>{tr ? 'Başlangıç = şimdi' : 'In = now'}</Button>
                  <Button variant="ghost" onClick={() => setRange([range[0], Math.max(now, range[0] + 0.1)])}>{tr ? 'Bitiş = şimdi' : 'Out = now'}</Button>
                </>
              )}
            </Toolbar>
          </Panel>
          <Panel bodyClassName="flex flex-col gap-3 p-3">
            <Toolbar>
              <Segmented id="afmt" value={fmt} onChange={setFmt} options={(['mp3', 'm4a', 'm4r', 'ogg', 'opus', 'wav', 'flac'] as AudioFmt[]).map((f) => ({ value: f, label: f === 'm4r' ? 'M4R (iPhone)' : f.toUpperCase() }))} />
              {lossy && <Segmented id="abr" value={String(bitrate) as '192'} onChange={(v) => setBitrate(Number(v))} options={['96', '128', '192', '256', '320'].map((b) => ({ value: b as '192', label: `${b}k` }))} />}
              <Toggle checked={mono} onChange={setMono} label="Mono" />
            </Toolbar>
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Giriş fade (sn)' : 'Fade in (s)'} value={fadeIn} onChange={setFadeIn} className="w-16" />
              <NumField lang={lang} label={tr ? 'Çıkış fade (sn)' : 'Fade out (s)'} value={fadeOut} onChange={setFadeOut} className="w-16" />
              <NumField lang={lang} label={tr ? 'Ses (dB)' : 'Gain (dB)'} value={gain} onChange={setGain} className="w-16" />
              <NumField lang={lang} label={tr ? 'Hız' : 'Speed'} value={speed} onChange={(n) => setSpeed(Math.max(0.25, Math.min(4, n || 1)))} suffix="×" className="w-20" />
              <Toggle checked={normalize} onChange={setNormalize} label={tr ? 'Ses seviyesini eşitle (−16 LUFS)' : 'Normalise loudness (−16 LUFS)'} />
            </Toolbar>
            <Toolbar>
              <Button variant="accent" disabled={job.progress !== null} onClick={run}>{extract ? (tr ? 'Sesi çıkar' : 'Extract audio') : ringtone ? (tr ? 'Zil sesi oluştur' : 'Make ringtone') : tr ? 'Dışa aktar' : 'Export'}</Button>
              <Status tone={ringtone && outLen > 30 ? 'warn' : undefined} items={[`${tr ? 'Çıktı süresi' : 'Output length'} ${hms(outLen)}`, ringtone && outLen > 30 && (tr ? 'iPhone zil sesleri en fazla 30 sn olmalı' : 'iPhone ringtones must be 30 s or less')]} />
            </Toolbar>
            <JobBar job={job} port="audio" from="audio-editor" />
          </Panel>
        </>
      )}
    </ToolBody>
  );
}
