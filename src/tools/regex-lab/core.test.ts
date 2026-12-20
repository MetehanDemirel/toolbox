import { describe, expect, it } from 'vitest';
import { explain, PRESETS, runRegex } from './core';

describe('regex-lab', () => {
  it('finds matches with groups', () => {
    const { matches } = runRegex('(?<y>\\d{4})-(\\d{2})', 'g', 'a 2026-12 b 2027-01');
    expect(matches.map((m) => m.text)).toEqual(['2026-12', '2027-01']);
    expect(matches[0].named.y).toBe('2026');
    expect(matches[1].groups).toEqual(['2027', '01']);
  });

  it('honours non-global flags and reports errors', () => {
    expect(runRegex('a', '', 'aaa').matches).toHaveLength(1);
    expect(runRegex('(', 'g', 'x').error).toBeTruthy();
  });

  it('explains tokens', () => {
    const t = explain('^\\d{3}[a-z]+(?:x|y)?$');
    expect(t.map((x) => x.src)).toEqual(['^', '\\d{3}', '[a-z]+', '(?:', 'x', '|', 'y', ')?', '$']);
    expect(t[1].en).toBe('digit (0-9), exactly 3 times');
    expect(t[6].src).toBe('y');
  });

  it('presets match their samples', () => {
    for (const p of PRESETS) expect(runRegex(p.pattern, p.flags, p.sample).matches.length, p.id).toBeGreaterThan(0);
  });
});
