/** Pure ffmpeg argument builders for the video tools. */
const r3 = (n: number) => +n.toFixed(3);

/** Fast trim copies streams (cuts snap to keyframes); accurate trim re-encodes. */
export function trimArgs(input: string, output: string, start: number, end: number, accurate: boolean) {
  return accurate
    ? ['-hide_banner', '-y', '-ss', String(r3(start)), '-i', input, '-t', String(r3(end - start)), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', output]
    : ['-hide_banner', '-y', '-ss', String(r3(start)), '-i', input, '-t', String(r3(end - start)), '-c', 'copy', '-avoid_negative_ts', 'make_zero', output];
}

/** GIF with a generated palette (much better colours than the default), or animated WebP. */
export function gifArgs(input: string, output: string, o: { start: number; end: number; fps: number; width: number; webp: boolean; loop: boolean }) {
  const scale = `fps=${o.fps},scale=${o.width}:-2:flags=lanczos`;
  const base = ['-hide_banner', '-y', '-ss', String(r3(o.start)), '-t', String(r3(o.end - o.start)), '-i', input];
  if (o.webp) return [...base, '-vf', scale, '-c:v', 'libwebp', '-lossless', '0', '-q:v', '70', '-loop', o.loop ? '0' : '1', '-an', output];
  return [...base, '-filter_complex', `${scale},split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', o.loop ? '0' : '-1', output];
}

export interface CompressOpts {
  input: string;
  output: string;
  /** target size in MB, or 0 for quality mode */
  targetMB: number;
  crf: number;
  duration: number;
  maxHeight: number;
  audioKbps: number;
  preset: 'ultrafast' | 'veryfast' | 'medium';
}

export function compressArgs(o: CompressOpts, videoKbps?: number) {
  const vf = o.maxHeight ? ['-vf', `scale=-2:'min(${o.maxHeight},ih)'`] : [];
  const rate = videoKbps ? ['-b:v', `${videoKbps}k`, '-maxrate', `${Math.round(videoKbps * 1.25)}k`, '-bufsize', `${videoKbps * 2}k`] : ['-crf', String(o.crf)];
  const audio = o.audioKbps ? ['-c:a', 'aac', '-b:a', `${o.audioKbps}k`, '-ac', '2'] : ['-an'];
  return ['-hide_banner', '-y', '-i', o.input, ...vf, '-c:v', 'libx264', '-preset', o.preset, ...rate, '-pix_fmt', 'yuv420p', ...audio, '-movflags', '+faststart', o.output];
}

/** Speed via setpts/atempo, plus optional mute, rotation and reverse. */
export function speedArgs(input: string, output: string, o: { speed: number; mute: boolean; rotate: 0 | 90 | 180 | 270; reverse: boolean; hasAudio: boolean }) {
  const v: string[] = [];
  if (o.speed !== 1) v.push(`setpts=${r3(1 / o.speed)}*PTS`);
  if (o.rotate === 90) v.push('transpose=1');
  if (o.rotate === 180) v.push('transpose=1,transpose=1');
  if (o.rotate === 270) v.push('transpose=2');
  if (o.reverse) v.push('reverse');
  const a: string[] = [];
  if (!o.mute && o.hasAudio) {
    let s = o.speed;
    while (s > 2) {
      a.push('atempo=2');
      s /= 2;
    }
    while (s < 0.5) {
      a.push('atempo=0.5');
      s *= 2;
    }
    if (s !== 1) a.push(`atempo=${r3(s)}`);
    if (o.reverse) a.push('areverse');
  }
  const args = ['-hide_banner', '-y', '-i', input];
  if (v.length) args.push('-vf', v.join(','));
  if (o.mute || !o.hasAudio) args.push('-an');
  else if (a.length) args.push('-af', a.join(','));
  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p');
  if (!o.mute && o.hasAudio) args.push('-c:a', 'aac', '-b:a', '160k');
  args.push('-movflags', '+faststart', output);
  return args;
}

/** Concatenate clips of any size: each is scaled/padded to the first clip's frame and re-encoded. */
export function mergeArgs(inputs: string[], output: string, w: number, h: number, withAudio: boolean) {
  const W = w % 2 ? w + 1 : w;
  const H = h % 2 ? h + 1 : h;
  const parts = inputs.map((_, i) => `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${i}]`);
  const audio = withAudio ? inputs.map((_, i) => `[${i}:a]aresample=44100,aformat=channel_layouts=stereo[a${i}]`) : [];
  const chain = inputs.map((_, i) => `[v${i}]${withAudio ? `[a${i}]` : ''}`).join('');
  const graph = [...parts, ...audio, `${chain}concat=n=${inputs.length}:v=1:a=${withAudio ? 1 : 0}[v]${withAudio ? '[a]' : ''}`].join(';');
  return ['-hide_banner', '-y', ...inputs.flatMap((i) => ['-i', i]), '-filter_complex', graph, '-map', '[v]', ...(withAudio ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k'] : []), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-movflags', '+faststart', output];
}
