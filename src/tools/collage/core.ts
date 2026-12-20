/** Layouts as cells in a unit square: [x, y, w, h] fractions. */
export const LAYOUTS: Record<string, [number, number, number, number][]> = {
  '2h': [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  '2v': [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]],
  '3h': [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  '1+2': [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  '2+1': [[0, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0, 0.5, 1]],
  '2x2': [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  '1+3': [[0, 0, 1, 0.6], [0, 0.6, 1 / 3, 0.4], [1 / 3, 0.6, 1 / 3, 0.4], [2 / 3, 0.6, 1 / 3, 0.4]],
  '3x3': Array.from({ length: 9 }, (_, i) => [(i % 3) / 3, Math.floor(i / 3) / 3, 1 / 3, 1 / 3] as [number, number, number, number]),
};

/** Cell rect in pixels with an even gap between cells and around the edge. */
export function cellRect(cell: [number, number, number, number], W: number, H: number, gap: number) {
  const [x, y, w, h] = cell;
  const px = x * (W - gap) + gap;
  const py = y * (H - gap) + gap;
  return { x: px, y: py, w: w * (W - gap) - gap, h: h * (H - gap) - gap };
}

/** Source rect that covers a dw×dh box (centre crop). */
export function coverSrc(sw: number, sh: number, dw: number, dh: number) {
  const k = Math.max(dw / sw, dh / sh);
  const w = dw / k;
  const h = dh / k;
  return { x: (sw - w) / 2, y: (sh - h) / 2, w, h };
}
