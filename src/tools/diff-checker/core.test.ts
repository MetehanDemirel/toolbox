import { describe, expect, it } from 'vitest';
import { computeDiff, toPatch } from './core';

const o = { ignoreCase: false, ignoreWs: false };

describe('diff-checker', () => {
  it('counts line changes', () => {
    const r = computeDiff('a\nb\nc\n', 'a\nB\nc\nd\n', 'lines', o);
    expect(r.added).toBe(2);
    expect(r.removed).toBe(1);
    expect(r.same).toBe(false);
  });

  it('respects ignore options', () => {
    expect(computeDiff('Hello', 'hello', 'words', { ignoreCase: true, ignoreWs: false }).same).toBe(true);
    expect(computeDiff('a  b\n', 'a b\n', 'lines', { ignoreCase: false, ignoreWs: true }).same).toBe(true);
  });

  it('renders a patch', () => {
    expect(toPatch(computeDiff('x\n', 'y\n', 'lines', o).parts)).toBe('- x\n+ y');
  });
});
