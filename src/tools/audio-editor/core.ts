export type AudioFmt = 'mp3' | 'm4a' | 'm4r' | 'ogg' | 'opus' | 'wav' | 'flac';

export const MIME: Record<AudioFmt, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  m4r: 'audio/mp4',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
};

export interface AudioOpts {
  input: string;
  output: string;
  fmt: AudioFmt;
  duration: number;
  start: number;
  end: number;
  /** keep = keep only the selection; cut = remove it; all = ignore selection */
  mode: 'keep' | 'cut' | 'all';
  fadeIn: number;
  fadeOut: number;
  normalize: boolean;
  gainDb: number;
  speed: number;
  bitrate: number;
  mono: boolean;
}

const r3 = (n: number) => +n.toFixed(3);

/** atempo only accepts 0.5–2 per instance, so chain them for larger factors. */
export function atempo(speed: number): string[] {
  const out: string[] = [];
  let s = speed;
  while (s > 2) {
    out.push('atempo=2');
    s /= 2;
  }
  while (s < 0.5) {
    out.push('atempo=0.5');
    s /= 0.5;
  }
  if (Math.abs(s - 1) > 1e-3) out.push(`atempo=${r3(s)}`);
  return out;
}

export function codecArgs(fmt: AudioFmt, bitrate: number): string[] {
  switch (fmt) {
    case 'mp3': return ['-c:a', 'libmp3lame', '-b:a', `${bitrate}k`];
    case 'm4a':
    case 'm4r': return ['-c:a', 'aac', '-b:a', `${bitrate}k`, '-f', 'ipod'];
    case 'ogg': return ['-c:a', 'libvorbis', '-b:a', `${bitrate}k`];
    case 'opus': return ['-c:a', 'libopus', '-b:a', `${bitrate}k`];
    case 'wav': return ['-c:a', 'pcm_s16le'];
    case 'flac': return ['-c:a', 'flac'];
  }
}

export function audioArgs(o: AudioOpts): string[] {
  const len = o.mode === 'keep' ? o.end - o.start : o.mode === 'cut' ? o.duration - (o.end - o.start) : o.duration;
  const post: string[] = [];
  if (o.fadeIn > 0) post.push(`afade=t=in:st=0:d=${r3(o.fadeIn)}`);
  if (o.fadeOut > 0) post.push(`afade=t=out:st=${r3(Math.max(0, len - o.fadeOut))}:d=${r3(o.fadeOut)}`);
  if (o.normalize) post.push('loudnorm=I=-16:TP=-1.5:LRA=11');
  if (o.gainDb) post.push(`volume=${o.gainDb}dB`);
  post.push(...atempo(o.speed));
  const args = ['-hide_banner', '-y'];
  let graph: string;
  if (o.mode === 'keep') graph = `[0:a]atrim=start=${r3(o.start)}:end=${r3(o.end)},asetpts=PTS-STARTPTS`;
  else if (o.mode === 'cut')
    graph = `[0:a]atrim=end=${r3(o.start)},asetpts=PTS-STARTPTS[a];[0:a]atrim=start=${r3(o.end)},asetpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=0:a=1`;
  else graph = '[0:a]anull';
  if (post.length) graph += ',' + post.join(',');
  args.push('-i', o.input, '-filter_complex', graph + '[out]', '-map', '[out]', '-vn');
  if (o.mono) args.push('-ac', '1');
  args.push(...codecArgs(o.fmt, o.bitrate), o.output);
  return args;
}
