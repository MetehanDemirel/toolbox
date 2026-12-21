import { createStore } from './store';
import { hasServer } from './storage';

/**
 * Long-running work and finished exports. Every job shows up in the job tray (bottom right),
 * so the user always sees that something is running, how far it is, and where the result went.
 */
export interface Job {
  id: number;
  label: string;
  /** 0..1, or null when the amount of work is unknown (indeterminate bar). */
  progress: number | null;
  detail?: string;
  state: 'running' | 'done' | 'error';
  startedAt: number;
  cancel?: () => void;
  /** Where a saved file ended up (desktop app only). */
  path?: string;
  dir?: string;
  error?: string;
}

export const jobs = createStore<Job[]>([]);
let seq = 0;

const patch = (id: number, p: Partial<Job>) => jobs.set((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j)));
export const dismissJob = (id: number) => jobs.set((js) => js.filter((j) => j.id !== id));

export interface JobHandle {
  id: number;
  /** progress 0..1 (null = unknown) and an optional detail line, e.g. "frame 120 / 900". */
  update: (progress: number | null, detail?: string) => void;
  done: (r?: { path?: string; dir?: string; detail?: string; keep?: boolean }) => void;
  fail: (e: unknown) => void;
}

export function startJob(label: string, opts: { cancel?: () => void; progress?: number | null } = {}): JobHandle {
  const id = ++seq;
  jobs.set((js) => [...js, { id, label, progress: opts.progress ?? null, state: 'running', startedAt: Date.now(), cancel: opts.cancel }]);
  return {
    id,
    update: (progress, detail) => patch(id, { progress: progress == null ? null : Math.max(0, Math.min(1, progress)), ...(detail != null && { detail }) }),
    done: (r = {}) => {
      patch(id, { state: 'done', progress: 1, cancel: undefined, path: r.path, dir: r.dir, ...(r.detail != null && { detail: r.detail }) });
      // plain completions fade on their own; saved files wait for "Done" so the path can be read
      if (!r.path && !r.keep) setTimeout(() => dismissJob(id), 4000);
    },
    fail: (e) => patch(id, { state: 'error', cancel: undefined, error: e instanceof Error ? e.message : String(e) }),
  };
}

/** Run an async function as a job; the callback gets the handle to report progress. */
export async function withJob<T>(label: string, fn: (j: JobHandle) => Promise<T>, opts?: { cancel?: () => void }): Promise<T> {
  const j = startJob(label, opts);
  try {
    const r = await fn(j);
    j.done();
    return r;
  } catch (e) {
    j.fail(e);
    throw e;
  }
}

/** Remaining time from elapsed time and progress, e.g. "~1 min 20 s". */
export function eta(job: Job, now = Date.now()): string | null {
  if (job.progress == null || job.progress <= 0.02 || job.progress >= 1) return null;
  const s = ((now - job.startedAt) / 1000) * ((1 - job.progress) / job.progress);
  if (!isFinite(s) || s < 1) return null;
  return s >= 60 ? `~${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `~${Math.round(s)} s`;
}

const isLocal = () => ['127.0.0.1', 'localhost'].includes(location.hostname);

function anchorDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Save an export. In the desktop app it goes to Downloads\toolbox and a toast shows the path
 * with Open / Show in folder / Done; elsewhere (LAN phone, plain browser) the browser downloads it.
 */
export async function saveFile(blob: Blob, filename: string, label = filename): Promise<string | null> {
  if (isLocal() && (await hasServer())) {
    const j = startJob(label, { progress: null });
    j.update(null, filename);
    try {
      const r = await fetch(`/api/native/save?name=${encodeURIComponent(filename)}`, { method: 'POST', body: blob });
      if (!r.ok) throw new Error((await r.text()) || r.statusText);
      const { path, dir } = (await r.json()) as { path: string; dir: string };
      j.done({ path, dir });
      return path;
    } catch (e) {
      dismissJob(j.id);
      anchorDownload(blob, filename);
      return null;
    }
  }
  anchorDownload(blob, filename);
  const j = startJob(label);
  j.done({ detail: filename });
  return null;
}
