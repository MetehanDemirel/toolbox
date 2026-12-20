/**
 * Push–pull inpainting: holes are filled from a mask-weighted image pyramid, then refined by a few
 * diffusion passes. Works well for small objects on smooth or busy backgrounds; no model needed.
 */
export function inpaint(rgba: Uint8ClampedArray, w: number, h: number, mask: Uint8Array): Uint8ClampedArray<ArrayBuffer> {
  type Level = { w: number; h: number; c: Float32Array; a: Float32Array };
  const base: Level = { w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
  for (let i = 0; i < w * h; i++) {
    const known = mask[i] ? 0 : 1;
    base.a[i] = known;
    for (let k = 0; k < 3; k++) base.c[i * 3 + k] = rgba[i * 4 + k] * known;
  }
  // Push: average down, weighting by known-ness.
  const levels: Level[] = [base];
  while (levels.at(-1)!.w > 1 || levels.at(-1)!.h > 1) {
    const p = levels.at(-1)!;
    const nw = Math.max(1, Math.ceil(p.w / 2));
    const nh = Math.max(1, Math.ceil(p.h / 2));
    const n: Level = { w: nw, h: nh, c: new Float32Array(nw * nh * 3), a: new Float32Array(nw * nh) };
    for (let y = 0; y < nh; y++)
      for (let x = 0; x < nw; x++) {
        let a = 0;
        const c = [0, 0, 0];
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const sx = Math.min(p.w - 1, x * 2 + dx);
            const sy = Math.min(p.h - 1, y * 2 + dy);
            const j = sy * p.w + sx;
            a += p.a[j];
            for (let k = 0; k < 3; k++) c[k] += p.c[j * 3 + k];
          }
        const o = y * nw + x;
        n.a[o] = Math.min(1, a);
        // Keep premultiplied colour normalised by total weight.
        for (let k = 0; k < 3; k++) n.c[o * 3 + k] = a > 0 ? (c[k] / a) * Math.min(1, a) : 0;
      }
    levels.push(n);
  }
  // Pull: fill missing weight from the coarser level.
  for (let li = levels.length - 2; li >= 0; li--) {
    const L = levels[li];
    const C = levels[li + 1];
    for (let y = 0; y < L.h; y++)
      for (let x = 0; x < L.w; x++) {
        const o = y * L.w + x;
        const a = L.a[o];
        if (a >= 1) continue;
        const j = Math.min(C.h - 1, y >> 1) * C.w + Math.min(C.w - 1, x >> 1);
        const ca = C.a[j] || 1e-6;
        for (let k = 0; k < 3; k++) L.c[o * 3 + k] = L.c[o * 3 + k] + (1 - a) * (C.c[j * 3 + k] / ca) * Math.min(1, C.a[j]);
        L.a[o] = a + (1 - a) * Math.min(1, C.a[j]);
      }
  }
  const out = new Uint8ClampedArray(rgba);
  for (let i = 0; i < w * h; i++) if (mask[i]) for (let k = 0; k < 3; k++) out[i * 4 + k] = base.c[i * 3 + k] / (base.a[i] || 1);
  // Diffusion passes smooth the seams inside the hole only.
  for (let it = 0; it < 30; it++)
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        for (let k = 0; k < 3; k++) out[i * 4 + k] = (out[(i - 1) * 4 + k] + out[(i + 1) * 4 + k] + out[(i - w) * 4 + k] + out[(i + w) * 4 + k]) / 4;
      }
  return out;
}
