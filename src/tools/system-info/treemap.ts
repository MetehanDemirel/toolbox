export interface TreeRect<T> {
  item: T;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Squarified treemap (Bruls et al.): lays `items` (sorted by size, descending) into the rectangle. */
export function squarify<T>(items: T[], size: (t: T) => number, x: number, y: number, w: number, h: number): TreeRect<T>[] {
  const total = items.reduce((a, t) => a + size(t), 0);
  if (!items.length || total <= 0 || w <= 0 || h <= 0) return [];
  const scale = (w * h) / total;
  const out: TreeRect<T>[] = [];
  let rest = items.map((item) => ({ item, area: size(item) * scale })).filter((r) => r.area > 0);
  let rx = x;
  let ry = y;
  let rw = w;
  let rh = h;
  const worst = (row: { area: number }[], side: number) => {
    const s = row.reduce((a, r) => a + r.area, 0);
    const max = Math.max(...row.map((r) => r.area));
    const min = Math.min(...row.map((r) => r.area));
    return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
  };
  while (rest.length) {
    const side = Math.min(rw, rh);
    const row = [rest[0]];
    let i = 1;
    while (i < rest.length && worst([...row, rest[i]], side) <= worst(row, side)) row.push(rest[i++]);
    rest = rest.slice(i);
    const s = row.reduce((a, r) => a + r.area, 0);
    if (rw >= rh) {
      // Column on the left.
      const cw = s / rh;
      let cy = ry;
      for (const r of row) {
        const ch = r.area / cw;
        out.push({ item: r.item, x: rx, y: cy, w: cw, h: ch });
        cy += ch;
      }
      rx += cw;
      rw -= cw;
    } else {
      const ch = s / rw;
      let cx = rx;
      for (const r of row) {
        const cw = r.area / ch;
        out.push({ item: r.item, x: cx, y: ry, w: cw, h: ch });
        cx += cw;
      }
      ry += ch;
      rh -= ch;
    }
  }
  return out;
}
