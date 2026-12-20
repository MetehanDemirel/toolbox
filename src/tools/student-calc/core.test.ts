import { describe, expect, it } from 'vitest';
import { gpa, net } from './core';

describe('student-calc', () => {
  it('weights by credits and skips invalid rows', () => {
    const r = gpa([
      { name: 'Mat', credit: 6, letter: 'AA' },
      { name: 'Fiz', credit: 4, letter: 'CC' },
      { name: 'x', credit: 0, letter: 'AA' },
    ]);
    expect(r.gpa).toBeCloseTo(3.2);
    expect(r.credits).toBe(10);
  });

  it('computes nets with the right penalty', () => {
    expect(net(30, 8, 4)).toBe(28);
    expect(net(15, 3, 3)).toBe(14);
    expect(net(0, 10, 4)).toBe(0);
  });
});
