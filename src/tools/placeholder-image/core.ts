export interface PhOpts {
  w: number;
  h: number;
  bg: string;
  fg: string;
  text: string;
}

/** Label defaults to "W × H"; font scales with the smaller side so it always fits. */
export function placeholderSvg({ w, h, bg, fg, text }: PhOpts): string {
  const label = (text || `${w} × ${h}`).replace(/[<&>]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' })[c]!);
  const size = Math.max(8, Math.round(Math.min(w / Math.max(4, label.length * 0.62), h / 3.5)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/><text x="50%" y="50%" fill="${fg}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="600" text-anchor="middle" dominant-baseline="central">${label}</text></svg>`;
}

export const PRESETS: [string, number, number][] = [
  ['Instagram 1:1', 1080, 1080],
  ['Instagram 4:5', 1080, 1350],
  ['Story / Reels', 1080, 1920],
  ['YouTube', 1280, 720],
  ['OG / Twitter', 1200, 630],
  ['Full HD', 1920, 1080],
  ['Avatar', 400, 400],
  ['Banner', 1500, 500],
];
