import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, DropZone, NumField, Panel, Segmented, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, RangeBar, useJob, useMedia } from '@/design/media-ui';
import { ext, hms } from '@/lib/ffmpeg';
import { gifArgs } from '@/lib/video-args';
import type { ToolProps } from '@/lib/types';

export default function VideoToGif({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { file: m, add } = useMedia(input);
  const job = useJob();
  const v = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const [fmt, setFmt] = useState<'gif' | 'webp'>('gif');
  const [fps, setFps] = useState(12);
  const [width, setWidth] = useState(480);
  const [loop, setLoop] = useState(true);

  useEffect(() => {
    if (m) setRange([0, Math.min(m.duration || 5, 5)]);
  }, [m]);
  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const t = () => setNow(el.currentTime);
    el.addEventListener('timeupdate', t);
    return () => el.removeEventListener('timeupdate', t);
  }, [m]);

  const preview = useMemo(() => (job.result ? URL.createObjectURL(job.result) : ''), [job.result]);
  const len = range[1] - range[0];
  // Rough size guess so people don't make 40 MB GIFs by accident.
  const h = m?.width ? Math.round((width * m.height) / m.width) : width * 0.56;
  const est = (len * fps * width * h * (fmt === 'gif' ? 0.12 : 0.05)) / 1024 / 1024;

  const run = () => {
    if (!m) return;
    const e = ext(m.file.name);
    void job.run({ inputs: [{ name: `in.${e}`, data: m.file }], args: gifArgs(`in.${e}`, `out.${fmt}`, { start: range[0], end: range[1], fps, width, webp: fmt === 'webp', loop }), output: `out.${fmt}` }, `${m.file.name.replace(/\.[^.]+$/, '')}.${fmt}`, `image/${fmt}`);
  };

  return (
    <ToolBody>
      <DropZone accept="video/*" onFiles={(f) => void add(f)} hint={tr ? 'Video bırak' : 'Drop a video'} className="py-6" />
      {m?.url && (
        <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
          <Panel bodyClassName="flex flex-col gap-2 p-3">
            <video ref={v} src={m.url} controls className="max-h-[48vh] w-full rounded bg-black" />
            <RangeBar duration={m.duration} start={range[0]} end={range[1]} current={now} onChange={(s, e) => setRange([s, e])} />
            <Toolbar>
              <Button variant="ghost" onClick={() => setRange([Math.min(now, range[1] - 0.1), range[1]])}>{tr ? 'Başlangıç = şimdi' : 'In = now'}</Button>
              <Button variant="ghost" onClick={() => setRange([range[0], Math.max(now, range[0] + 0.1)])}>{tr ? 'Bitiş = şimdi' : 'Out = now'}</Button>
              <span className="font-mono text-2xs text-faint">{hms(range[0])} → {hms(range[1])}</span>
            </Toolbar>
          </Panel>
          <Panel bodyClassName="flex flex-col gap-3 p-3">
            <Segmented id="gfmt" value={fmt} onChange={setFmt} options={[{ value: 'gif', label: 'GIF' }, { value: 'webp', label: tr ? 'WebP (daha küçük)' : 'WebP (smaller)' }]} />
            <Toolbar>
              <NumField lang={lang} label="FPS" value={fps} onChange={(n) => setFps(Math.max(1, Math.min(30, Math.round(n))))} className="w-14" />
              <NumField lang={lang} label={tr ? 'Genişlik' : 'Width'} value={width} onChange={(n) => setWidth(Math.max(64, Math.min(1280, Math.round(n))))} suffix="px" className="w-20" />
              <Toggle checked={loop} onChange={setLoop} label={tr ? 'Döngü' : 'Loop'} />
            </Toolbar>
            <Status tone={est > 15 ? 'warn' : undefined} items={[`${hms(len)}`, `~${est.toFixed(1)} MB ${tr ? 'tahmini' : 'est.'}`, est > 15 && (tr ? 'Süreyi, FPS’i veya genişliği azaltın' : 'Lower length, FPS or width')]} />
            <Button variant="accent" disabled={job.progress !== null} onClick={run}>{tr ? 'Oluştur' : 'Create'}</Button>
            <JobBar job={job} port="image" from="video-to-gif" />
            {preview && <img src={preview} alt="" className="w-full rounded border border-line" />}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}
