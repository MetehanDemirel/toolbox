import { expect, it } from 'vitest';
import { upper, wrap } from './core';

it('wraps by width and uppercases Turkish', () => {
  expect(wrap('bir iki üç dört', 7, (s) => s.length)).toEqual(['bir iki', 'üç dört']);
  expect(wrap('çokuzunkelime x', 3, (s) => s.length)).toEqual(['çokuzunkelime', 'x']);
  expect(upper('şişli ılık', 'tr')).toBe('ŞİŞLİ ILIK');
});
