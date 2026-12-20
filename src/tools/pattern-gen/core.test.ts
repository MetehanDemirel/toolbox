import { expect, it } from 'vitest';
import { dataUri, KINDS, tile } from './core';

it('renders every kind as escaped css', () => {
  for (const kind of KINDS) {
    const css = dataUri(tile({ kind, size: 20, stroke: 1, fg: '#000', bg: '#fff', angle: 0 }));
    expect(css).not.toMatch(/[<>#]/);
    expect(css.startsWith('url("data:image/svg+xml,')).toBe(true);
  }
});
