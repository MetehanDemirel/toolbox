let ctx: AudioContext | null = null;

/** Short sine beep(s) for timers and alerts; no audio files needed. */
export function beep(freq = 880, ms = 160, count = 1, gap = 120) {
  ctx ??= new AudioContext();
  const c = ctx;
  let t = c.currentTime + 0.02;
  for (let i = 0; i < count; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.25, t + 0.01);
    g.gain.linearRampToValueAtTime(0, t + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
    t += (ms + gap) / 1000;
  }
}

export async function notify(title: string, body: string) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission === 'granted') new Notification(title, { body, silent: true });
}
