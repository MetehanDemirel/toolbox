export interface Cue {
  start: number; // ms
  end: number;
  text: string;
}

const TIME = /(\d{1,2}:)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/;

export function parseTime(s: string): number {
  const m = s.trim().match(TIME);
  if (!m) return NaN;
  const h = m[1] ? Number(m[1].slice(0, -1)) : 0;
  return ((h * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4].padEnd(3, '0'));
}

export function fmtTime(ms: number, sep: ',' | '.') {
  ms = Math.max(0, Math.round(ms));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(r).padStart(3, '0')}`;
}

/** Parses SRT and WebVTT (cue settings and NOTE/STYLE blocks are dropped). */
export function parse(src: string): Cue[] {
  const blocks = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const b of blocks) {
    const lines = b.split('\n').filter((l, i) => i > 0 || l.trim());
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const [a, z] = lines[ti].split('-->');
    const start = parseTime(a);
    const end = parseTime(z);
    if (Number.isNaN(start) || Number.isNaN(end)) continue;
    cues.push({ start, end, text: lines.slice(ti + 1).join('\n').trim() });
  }
  return cues;
}

export const toSrt = (cues: Cue[]) => cues.map((c, i) => `${i + 1}\n${fmtTime(c.start, ',')} --> ${fmtTime(c.end, ',')}\n${c.text}`).join('\n\n') + '\n';
export const toVtt = (cues: Cue[]) => 'WEBVTT\n\n' + cues.map((c) => `${fmtTime(c.start, '.')} --> ${fmtTime(c.end, '.')}\n${c.text}`).join('\n\n') + '\n';

export const shift = (cues: Cue[], ms: number) => cues.map((c) => ({ ...c, start: Math.max(0, c.start + ms), end: Math.max(0, c.end + ms) }));

/** Re-time between frame rates (e.g. 23.976 → 25) or by a linear factor. */
export const scale = (cues: Cue[], factor: number) => cues.map((c) => ({ ...c, start: c.start * factor, end: c.end * factor }));

/** Two-point sync: map cue A's start to `ta` and cue B's start to `tb`, stretching everything linearly. */
export function sync(cues: Cue[], a: number, ta: number, b: number, tb: number): Cue[] {
  const sa = cues[a].start;
  const sb = cues[b].start;
  const k = (tb - ta) / (sb - sa || 1);
  const f = (t: number) => ta + (t - sa) * k;
  return cues.map((c) => ({ ...c, start: f(c.start), end: f(c.end) }));
}

/** Trim overlaps and enforce a minimum duration. */
export function fixOverlaps(cues: Cue[], minMs = 300): Cue[] {
  const s = [...cues].sort((x, y) => x.start - y.start);
  return s.map((c, i) => {
    const next = s[i + 1];
    let end = Math.max(c.end, c.start + minMs);
    if (next && end > next.start) end = next.start - 1;
    return { ...c, end };
  });
}

/** Decode subtitle bytes: UTF-8 if valid, otherwise Windows-1254 (common for Turkish .srt files). */
export function decode(bytes: Uint8Array): { text: string; encoding: string } {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
  } catch {
    return { text: new TextDecoder('windows-1254').decode(bytes), encoding: 'Windows-1254' };
  }
}
