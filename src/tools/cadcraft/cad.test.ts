import { describe, expect, it } from 'vitest';
import { arc3, circle3, eid, fromDxf, hitDist, newDrawing, parseInput, snapPoints, toDxf, toSvg, type Drawing } from './cad';

const sample = (): Drawing => {
  const d = newDrawing();
  d.ents = [
    { id: eid(), layer: '0', type: 'line', a: [0, 0], b: [100, 0] },
    { id: eid(), layer: '0', type: 'poly', pts: [[0, 0], [50, 0], [50, 30]], closed: true },
    { id: eid(), layer: '0', type: 'circle', c: [20, 20], r: 10 },
    { id: eid(), layer: '0', type: 'arc', c: [0, 0], r: 5, a0: 0, a1: 90 },
    { id: eid(), layer: 'text', type: 'text', at: [5, 5], h: 3.5, text: 'Ölçek 1:1' },
  ];
  return d;
};

describe('CadCraft geometry', () => {
  it('circle and arc through three points', () => {
    const c = circle3([1, 0], [0, 1], [-1, 0])!;
    expect(c.c[0]).toBeCloseTo(0);
    expect(c.c[1]).toBeCloseTo(0);
    expect(c.r).toBeCloseTo(1);
    const a = arc3([1, 0], [0, 1], [-1, 0])!;
    expect(a.a0).toBeCloseTo(0);
    expect(a.a1).toBeCloseTo(180);
  });

  it('snap points and picking', () => {
    const [line] = sample().ents;
    expect(snapPoints(line).map((s) => s.kind)).toEqual(['end', 'end', 'mid']);
    expect(hitDist(line, [50, 3])).toBeCloseTo(3);
    expect(hitDist(sample().ents[2], [30, 20])).toBeCloseTo(0);
  });

  it('typed coordinates', () => {
    expect(parseInput('10,20', null, null)).toEqual([10, 20]);
    expect(parseInput('@5,5', [10, 10], null)).toEqual([15, 15]);
    const polar = parseInput('@10<90', [0, 0], null)!;
    expect(polar[0]).toBeCloseTo(0);
    expect(polar[1]).toBeCloseTo(10);
    expect(parseInput('25', [0, 0], [3, 4])).toEqual([15, 20]);
  });

  it('DXF round trip keeps entities', () => {
    const back = fromDxf(toDxf(sample()));
    expect(back.ents.map((e) => e.type)).toEqual(['line', 'poly', 'circle', 'arc', 'text']);
    const poly = back.ents[1];
    expect(poly.type === 'poly' && poly.closed && poly.pts.length).toBe(3);
    const t = back.ents[4];
    expect(t.type === 'text' && t.text).toBe('Ölçek 1:1');
  });

  it('SVG is in millimetres', () => {
    const svg = toSvg(sample());
    expect(svg).toMatch(/width="\d+(\.\d+)?mm"/);
    expect(svg).toContain('<circle');
  });
});
