import { expect, it } from 'vitest';
import { kebab, toSvg } from './core';

it('renders and names icons', () => {
  expect(kebab('ArrowUpRight')).toBe('arrow-up-right');
  expect(kebab('Building2')).toBe('building-2');
  expect(toSvg([['circle', { cx: 12, cy: 12, r: 4 }]], { size: 24, stroke: 2, color: 'red' })).toContain('<circle cx="12" cy="12" r="4"/>');
});
