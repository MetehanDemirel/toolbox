import { startJob } from '@/lib/jobs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cancelFFmpeg, probeMedia, runFFmpeg, type Job } from '@/lib/ffmpeg';
import type { Payload } from '@/lib/types';
import { Button, downloadBlob, formatBytes, SendTo, Status, Toolbar } from './ui';

export interface MediaFile {
  file: File;
  url: string;
  duration: number;
  width: number;
  height: number;
  hasVideo: boolean;
}

const isMedia = (f: File) => /^(audio|video)\//.test(f.type) || /\.(mp4|mkv|mov|webm|avi|m4v|mp3|wav|m4a|aac|ogg|opus|flac|wma|3gp)$/i.test(f.name);

export function useMedia(input: Payload | null, multiple = false) {
  const [items, setItems] = useState<MediaFile[]>([]);
  const [error, setError] = useState('');
  const add = useCallback(
    async (files: File[]) => {
      const res: MediaFile[] = [];
      for (const file of files.filter(isMedia)) {
        try {
          const m = await probeMedia(file);
          res.push({ file, url: URL.createObjectURL(file), ...m });
        } catch {
          // Containers the browser can't preview (e.g. AVI, WMA) are still fine for ffmpeg.
          res.push({ file, url: '', duration: 0, width: 0, height: 0, hasVideo: /^video\//.test(file.type) || /\.(avi|mkv|wmv)$/i.test(file.name) });
        }
      }
      setError(files.length && !res.length ? 'unsupported' : '');
      setItems((x) => (multiple ? [...x, ...res] : res.slice(0, 1)));
    },
    [multiple],
  );
  useEffect(() => {
    if (input?.files) void add(input.files);
  }, [input, add]);
  return { items, setItems, add, error, file: items[0] };
}

/** Runs ffmpeg jobs with progress, ETA and cancel; keeps the last result. */
export function useJob() {
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const started = useRef(0);
  const run = async (job: Omit<Job, 'onProgress' | 'onLog'>, outName: string, mime: string) => {
    setProgress(0);
    setResult(null);
    setError('');
    setLog([]);
    started.current = performance.now();
    const g = startJob(outName, { cancel: () => void cancelFFmpeg(), progress: 0 });
    try {
      const bytes = await runFFmpeg({
        ...job,
        onProgress: (p) => {
          setProgress(p);
          g.update(p);
        },
        onLog: (l) => setLog((x) => [...x.slice(-200), l]),
      });
      const f = new File([bytes as BlobPart], outName, { type: mime });
      setResult(f);
      g.done();
      return f;
    } catch (e) {
      setError((e as Error).message);
      g.fail(e);
      return null;
    } finally {
      setProgress(null);
    }
  };
  const cancel = () => {
    void cancelFFmpeg();
    setProgress(null);
    setError('cancelled');
  };
  return { run, cancel, progress, result, error, log, elapsed: () => (performance.now() - started.current) / 1000 };
}

export function JobBar({ job, port = 'video', from }: { job: ReturnType<typeof useJob>; port?: 'audio' | 'video' | 'image'; from: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [showLog, setShowLog] = useState(false);
  if (job.progress !== null) {
    const p = job.progress;
    const el = job.elapsed();
    const eta = p > 0.02 ? el / p - el : null;
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${Math.max(2, p * 100)}%` }} />
          </div>
          <span className="w-28 text-right font-mono text-2xs text-muted">{Math.round(p * 100)}%{eta !== null && ` · ~${Math.ceil(eta)} sn`}</span>
          <Button variant="ghost" onClick={job.cancel}><X size={13} /> {tr ? 'İptal' : 'Cancel'}</Button>
        </div>
        <p className="truncate font-mono text-2xs text-faint">{job.log.at(-1)}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {job.result && (
        <Toolbar>
          <Button variant="accent" onClick={() => downloadBlob(job.result!, job.result!.name, job.result!.type)}>{tr ? 'İndir' : 'Download'} · {formatBytes(job.result.size)}</Button>
          <SendTo payload={() => ({ type: port, files: [job.result!], from })} />
          <Status tone="ok" items={[job.result.name]} />
        </Toolbar>
      )}
      {job.error && (
        <Toolbar>
          <Status tone={job.error === 'cancelled' ? 'warn' : 'err'} items={[job.error === 'cancelled' ? (tr ? 'İptal edildi' : 'Cancelled') : tr ? 'İşlem başarısız' : 'Failed', job.error !== 'cancelled' && job.error]} />
          {job.log.length > 0 && <Button variant="ghost" onClick={() => setShowLog((x) => !x)}>{tr ? 'Günlük' : 'Log'}</Button>}
        </Toolbar>
      )}
      {showLog && <pre className="max-h-48 overflow-auto rounded-md bg-sunken p-2 font-mono text-2xs text-muted">{job.log.join('\n')}</pre>}
    </div>
  );
}

/** Range bar over a media timeline with draggable in/out handles. */
export function RangeBar({ duration, start, end, onChange, current }: { duration: number; start: number; end: number; onChange: (s: number, e: number) => void; current?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = (which: 'start' | 'end') => (e: React.PointerEvent) => {
    e.preventDefault();
    const r = ref.current!.getBoundingClientRect();
    const mv = (ev: PointerEvent) => {
      const t = Math.max(0, Math.min(duration, ((ev.clientX - r.left) / r.width) * duration));
      if (which === 'start') onChange(Math.min(t, end - 0.1), end);
      else onChange(start, Math.max(t, start + 0.1));
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };
  const pct = (t: number) => `${(t / (duration || 1)) * 100}%`;
  return (
    <div ref={ref} className="relative h-8 select-none rounded-md bg-surface-2">
      <div className="absolute inset-y-0 rounded-md bg-accent-soft outline outline-1 outline-accent" style={{ left: pct(start), width: `calc(${pct(end)} - ${pct(start)})` }} />
      {current !== undefined && <div className="pointer-events-none absolute inset-y-0 w-px bg-fg" style={{ left: pct(current) }} />}
      <span onPointerDown={drag('start')} role="slider" aria-label="start" aria-valuenow={start} tabIndex={0} className="absolute inset-y-0 -ml-1.5 w-3 cursor-ew-resize rounded-sm bg-accent" style={{ left: pct(start) }} />
      <span onPointerDown={drag('end')} role="slider" aria-label="end" aria-valuenow={end} tabIndex={0} className="absolute inset-y-0 -ml-1.5 w-3 cursor-ew-resize rounded-sm bg-accent" style={{ left: pct(end) }} />
    </div>
  );
}
