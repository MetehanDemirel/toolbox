export interface Chunk {
  text: string;
  start: number;
}

/**
 * Split text into sentence-sized chunks (≤ max chars) with their offsets. Chromium's speech engine
 * silently stops on long utterances, and per-chunk offsets let us highlight what's being read.
 */
export function chunkText(text: string, max = 220): Chunk[] {
  const out: Chunk[] = [];
  const sentences = text.matchAll(/[^.!?…\n]+(?:[.!?…]+|\n+|$)/g);
  for (const m of sentences) {
    let s = m[0];
    let start = m.index!;
    while (s.length > max) {
      // break long sentences at the last comma or space before the limit
      const cut = Math.max(s.lastIndexOf(',', max), s.lastIndexOf(' ', max));
      const at = cut > max / 3 ? cut + 1 : max;
      out.push({ text: s.slice(0, at), start });
      s = s.slice(at);
      start += at;
    }
    if (s.trim()) out.push({ text: s, start });
  }
  return out;
}

export function estimateSeconds(text: string, rate: number): number {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (words / 160) * 60 / rate;
}
