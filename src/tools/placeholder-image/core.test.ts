import { expect, it } from 'vitest';
import { placeholderSvg } from './core';

it('escapes the label and defaults to the size', () => {
  expect(placeholderSvg({ w: 300, h: 150, bg: '#000', fg: '#fff', text: '' })).toContain('>300 × 150</text>');
  expect(placeholderSvg({ w: 300, h: 150, bg: '#000', fg: '#fff', text: '<b>' })).toContain('&lt;b&gt;');
});
