const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Nearest equal-tempered note to a frequency, with the deviation in cents. */
export function noteFromFreq(f: number, a4 = 440): { name: string; octave: number; cents: number; target: number } {
  const n = 12 * Math.log2(f / a4) + 69;
  const midi = Math.round(n);
  return { name: NOTES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, cents: Math.round((n - midi) * 100), target: a4 * 2 ** ((midi - 69) / 12) };
}

/** Autocorrelation pitch detector (good for voice/guitar); returns null when the signal is too quiet or unclear. */
export function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / n) < 0.01) return null;
  const minLag = Math.floor(sampleRate / 1500);
  const maxLag = Math.floor(sampleRate / 50);
  let best = -1;
  let bestCorr = 0;
  const corr = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let c = 0;
    for (let i = 0; i < n - lag; i++) c += buf[i] * buf[i + lag];
    corr[lag] = c;
    if (c > bestCorr) {
      bestCorr = c;
      best = lag;
    }
  }
  if (best < 0 || bestCorr < 0.01) return null;
  // parabolic interpolation around the peak for sub-sample accuracy
  const y0 = corr[best - 1] ?? corr[best];
  const y2 = corr[best + 1] ?? corr[best];
  const shift = (y0 - y2) / (2 * (y0 - 2 * corr[best] + y2) || 1);
  return sampleRate / (best + shift);
}
