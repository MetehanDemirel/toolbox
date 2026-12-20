export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Largest rect of aspect `ratio` (w/h) centred inside w×h. */
export function centeredCrop(w: number, h: number, ratio: number | null): Rect {
  if (!ratio) return { x: 0, y: 0, w, h };
  let cw = w;
  let ch = w / ratio;
  if (ch > h) {
    ch = h;
    cw = h * ratio;
  }
  return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch };
}

/** Keep a crop rect inside the image and at least 8px big. */
export function clampRect(r: Rect, w: number, h: number): Rect {
  const cw = Math.min(Math.max(8, r.w), w);
  const ch = Math.min(Math.max(8, r.h), h);
  return { x: Math.min(Math.max(0, r.x), w - cw), y: Math.min(Math.max(0, r.y), h - ch), w: cw, h: ch };
}

/** Bounding size of a w×h box rotated by `deg`. */
export function rotatedSize(w: number, h: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return { w: Math.round(w * c + h * s), h: Math.round(w * s + h * c) };
}

export interface SocialPreset {
  id: string;
  group: string;
  name: string;
  w: number;
  h: number;
}

export const SOCIAL: SocialPreset[] = [
  { id: 'ig-square', group: 'Instagram', name: 'Post 1:1', w: 1080, h: 1080 },
  { id: 'ig-portrait', group: 'Instagram', name: 'Post 4:5', w: 1080, h: 1350 },
  { id: 'ig-story', group: 'Instagram', name: 'Story / Reels', w: 1080, h: 1920 },
  { id: 'ig-profile', group: 'Instagram', name: 'Profile', w: 320, h: 320 },
  { id: 'x-post', group: 'X', name: 'Post 16:9', w: 1600, h: 900 },
  { id: 'x-header', group: 'X', name: 'Header', w: 1500, h: 500 },
  { id: 'fb-post', group: 'Facebook', name: 'Post', w: 1200, h: 630 },
  { id: 'fb-cover', group: 'Facebook', name: 'Cover', w: 851, h: 315 },
  { id: 'yt-thumb', group: 'YouTube', name: 'Thumbnail', w: 1280, h: 720 },
  { id: 'yt-banner', group: 'YouTube', name: 'Banner', w: 2560, h: 1440 },
  { id: 'li-post', group: 'LinkedIn', name: 'Post', w: 1200, h: 627 },
  { id: 'li-banner', group: 'LinkedIn', name: 'Banner', w: 1584, h: 396 },
  { id: 'wa-profile', group: 'WhatsApp', name: 'Profile', w: 500, h: 500 },
  { id: 'tiktok', group: 'TikTok', name: 'Video cover', w: 1080, h: 1920 },
  { id: 'pin', group: 'Pinterest', name: 'Pin 2:3', w: 1000, h: 1500 },
  { id: 'og', group: 'Web', name: 'Open Graph', w: 1200, h: 630 },
];
