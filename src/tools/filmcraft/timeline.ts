/** FilmCraft timeline model and the pure maths behind editing it. Times are in seconds. */

export interface Media {
  id: string;
  name: string;
  kind: 'video' | 'audio' | 'image';
  duration: number;
  w?: number;
  h?: number;
}

export interface TextStyle {
  text: string;
  size: number;
  color: string;
  bg: string;
  font: string;
  pos: 'top' | 'center' | 'bottom' | 'lower-third';
  bold: boolean;
}

export interface Clip {
  id: string;
  track: number;
  /** where the clip sits on the timeline */
  start: number;
  /** how long it plays */
  dur: number;
  /** offset into the source media (trim from the head) */
  in: number;
  media?: string;
  text?: TextStyle;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  /** picture-in-picture transform, 1 = fill the frame */
  scale: number;
  x: number;
  y: number;
  opacity: number;
}

export interface Track {
  kind: 'video' | 'audio' | 'text';
  name: string;
  muted?: boolean;
  hidden?: boolean;
}

export interface Project {
  w: number;
  h: number;
  fps: number;
  tracks: Track[];
  clips: Clip[];
  media: Media[];
  bg: string;
}

let n = 0;
export const clipId = () => `c${Date.now().toString(36)}${(n++).toString(36)}`;

export const clipDefaults = (p: Partial<Clip> & Pick<Clip, 'track' | 'start' | 'dur'>): Clip => ({
  id: clipId(),
  in: 0,
  volume: 1,
  fadeIn: 0,
  fadeOut: 0,
  scale: 1,
  x: 0,
  y: 0,
  opacity: 1,
  ...p,
});

export const projectEnd = (p: Project) => p.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0);

/** Clips that are on screen / audible at time t, bottom track first (drawn first). */
export const clipsAt = (p: Project, t: number) =>
  p.clips.filter((c) => t >= c.start && t < c.start + c.dur && !p.tracks[c.track]?.hidden).sort((a, b) => b.track - a.track);

/** Opacity/volume multiplier from the clip's fades at time t. */
export function fadeAt(c: Clip, t: number): number {
  const local = t - c.start;
  let k = 1;
  if (c.fadeIn > 0 && local < c.fadeIn) k = Math.min(k, local / c.fadeIn);
  if (c.fadeOut > 0 && local > c.dur - c.fadeOut) k = Math.min(k, (c.dur - local) / c.fadeOut);
  return Math.max(0, Math.min(1, k));
}

/** Split a clip at time t into two; returns null when t is not inside it. */
export function splitClip(c: Clip, t: number): [Clip, Clip] | null {
  const at = t - c.start;
  if (at <= 0.02 || at >= c.dur - 0.02) return null;
  const a: Clip = { ...c, dur: at, fadeOut: 0 };
  const b: Clip = { ...c, id: clipId(), start: t, dur: c.dur - at, in: c.in + at, fadeIn: 0 };
  return [a, b];
}

/** Trim either edge, keeping inside the source media and a minimum length. */
export function trimClip(c: Clip, edge: 'start' | 'end', t: number, mediaDur = Infinity, min = 0.1): Clip {
  if (edge === 'end') {
    const maxEnd = c.start + (mediaDur - c.in);
    const end = Math.max(c.start + min, Math.min(t, maxEnd));
    return { ...c, dur: end - c.start };
  }
  const end = c.start + c.dur;
  const earliest = c.start - c.in; // can't reveal before the source starts
  const start = Math.min(end - min, Math.max(t, earliest, 0));
  return { ...c, start, in: c.in + (start - c.start), dur: end - start };
}

/** Snap a time to nearby clip edges and the playhead (within `tol` seconds). */
export function snap(t: number, p: Project, playhead: number, tol: number, ignore?: string): number {
  let best = t;
  let bd = tol;
  const pts = [0, playhead];
  for (const c of p.clips) if (c.id !== ignore) pts.push(c.start, c.start + c.dur);
  for (const x of pts) {
    const d = Math.abs(x - t);
    if (d < bd) {
      bd = d;
      best = x;
    }
  }
  return best;
}

/** Remove a clip and pull later clips on the same track left to close the gap. */
export function rippleDelete(p: Project, id: string): Clip[] {
  const c = p.clips.find((x) => x.id === id);
  if (!c) return p.clips;
  return p.clips.filter((x) => x.id !== id).map((x) => (x.track === c.track && x.start >= c.start + c.dur - 1e-6 ? { ...x, start: x.start - c.dur } : x));
}

/** Timecode like 01:02.15 (mm:ss.ff) */
export function timecode(t: number, fps = 30) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const f = Math.floor((t - Math.floor(t)) * fps);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(f).padStart(2, '0')}`;
}
