import { expect, it } from 'vitest';
import { money, totals } from './core';

it('computes KDV per rate, discounts and withholding', () => {
  const t = totals([
    { desc: 'A', qty: 2, unit: 'adet', price: 100, disc: 10, vat: 20 },
    { desc: 'B', qty: 1, unit: 'adet', price: 50, disc: 0, vat: 10 },
    { desc: 'C', qty: 3, unit: 'saat', price: 0.1, disc: 0, vat: 20 },
  ]);
  expect(t.gross).toBe(250.3);
  expect(t.net).toBe(230.3);
  expect(t.vatByRate).toEqual([[10, 5], [20, 36.06]]);
  expect(t.total).toBe(271.36);
  const s = totals([{ desc: 'Danışmanlık', qty: 1, unit: '', price: 1000, disc: 0, vat: 20 }], 20);
  expect([s.withholding, s.payable]).toEqual([200, 1000]);
  expect(money(1234.5, 'tr')).toBe('₺1.234,50');
});
