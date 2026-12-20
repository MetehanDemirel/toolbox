/**
 * ffmpeg.wasm served from /vendor/ffmpeg inside the app, so it works offline. The single-threaded
 * core is used on purpose: the multi-threaded build deadlocks when encoding audio and video together.
 * One shared instance; jobs are serialised.
 */
import type { FFmpeg } from '@ffmpeg/ffmpeg';

let instance: Promise<FFmpeg> | null = null;
let queue: Promise<unknown> = Promise.resolve();
const progressSubs = new Set<(p: number) => void>();
const logSubs = new Set<(line: string) => void>();

async function create() {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ff = new FFmpeg();
  ff.on('progress', ({ progress }) => progressSubs.forEach((f) => f(Math.max(0, Math.min(1, progress)))));
  ff.on('log', ({ message }) => logSubs.forEach((f) => f(message)));
  const base = `${location.origin}/vendor/ffmpeg/`;
  await ff.load({
    coreURL: base + 'ffmpeg-core.js',
    wasmURL: base + 'ffmpeg-core.wasm',
  });
  return ff;
}

export function getFFmpeg() {
  instance ??= create().catch((e) => {
    instance = null;
    throw e;
  });
  return instance;
}

export const ffmpegReady = () => instance !== null;

export interface Job {
  inputs: { name: string; data: Blob | Uint8Array }[];
  args: string[];
  output: string;
  onProgress?: (p: number) => void;
  onLog?: (line: string) => void;
}

/** Run one ffmpeg command; resolves with the output file's bytes. */
export function runFFmpeg(job: Job): Promise<Uint8Array> {
  const run = async () => {
    const ff = await getFFmpeg();
    if (job.onProgress) progressSubs.add(job.onProgress);
    if (job.onLog) logSubs.add(job.onLog);
    const written: string[] = [];
    try {
      for (const i of job.inputs) {
        await ff.writeFile(i.name, i.data instanceof Blob ? new Uint8Array(await i.data.arrayBuffer()) : i.data);
        written.push(i.name);
      }
      const code = await ff.exec(job.args);
      const out = (await ff.readFile(job.output).catch(() => null)) as Uint8Array | null;
      if (!out?.length) throw new Error(`ffmpeg exited with code ${code}`);
      written.push(job.output);
      return out;
    } finally {
      if (job.onProgress) progressSubs.delete(job.onProgress);
      if (job.onLog) logSubs.delete(job.onLog);
      for (const n of written) await ff.deleteFile(n).catch(() => {});
    }
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}

/** Stop everything: terminates the worker (the next job reloads the core). */
export async function cancelFFmpeg() {
  const ff = await instance?.catch(() => null);
  ff?.terminate();
  instance = null;
  queue = Promise.resolve();
}

/** Duration and size via a media element (fast, no ffmpeg needed). */
export function probeMedia(file: Blob): Promise<{ duration: number; width: number; height: number; hasVideo: boolean }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement(file.type.startsWith('audio/') ? 'audio' : 'video');
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      const v = el as HTMLVideoElement;
      resolve({ duration: el.duration, width: v.videoWidth ?? 0, height: v.videoHeight ?? 0, hasVideo: !!v.videoWidth });
      URL.revokeObjectURL(url);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unsupported media'));
    };
    el.src = url;
  });
}

export const ext = (name: string) => (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? 'bin').toLowerCase();

/** Seconds → "hh:mm:ss.mmm" for ffmpeg arguments and display. */
export function hms(s: number, ms = true) {
  const sign = s < 0 ? '-' : '';
  s = Math.abs(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const ss = ms ? sec.toFixed(3).padStart(6, '0') : String(Math.floor(sec)).padStart(2, '0');
  return `${sign}${h ? `${String(h).padStart(2, '0')}:` : ''}${String(m).padStart(2, '0')}:${ss}`;
}

/** Parse "1:02.5", "62.5", "00:01:02,500" into seconds. */
export function parseTime(t: string): number | null {
  const s = t.trim().replace(',', '.');
  if (!s) return null;
  const parts = s.split(':').map(Number);
  if (parts.some((x) => Number.isNaN(x))) return null;
  return parts.reduce((a, x) => a * 60 + x, 0);
}

/** Video bitrate (kbit/s) needed to hit a target file size, after reserving audio and container overhead. */
export function bitrateFor(targetMB: number, seconds: number, audioKbps: number) {
  const totalKbits = targetMB * 8 * 1024 * 0.96;
  return Math.max(50, Math.floor(totalKbits / seconds - audioKbps));
}
