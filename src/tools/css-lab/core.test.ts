import { expect, it } from 'vitest';
import { fluid, gradientCss, shadowCss } from './core';

it('builds css values', () => {
  expect(gradientCss('linear', 90, [{ color: '#fff', pos: 100 }, { color: '#000', pos: 0 }])).toBe('linear-gradient(90deg in oklab, #000 0%, #fff 100%)');
  expect(shadowCss([{ x: 0, y: 2, blur: 4, spread: 0, color: '#ff0000', alpha: 0.5, inset: true }])).toBe('inset 0px 2px 4px 0px rgb(255 0 0 / 0.5)');
  // 16px at 320px → 24px at 1280px
  expect(fluid(16, 24, 320, 1280)).toBe('clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)');
});
