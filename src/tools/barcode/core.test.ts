import { expect, it } from 'vitest';
import { eanCheckDigit } from './core';

it('computes GS1 check digits', () => {
  expect(eanCheckDigit('869000000000')).toBe(5);
  expect(eanCheckDigit('400638133393')).toBe(1); // EAN-13 4006381333931
  expect(eanCheckDigit('9638507')).toBe(4); // EAN-8 96385074
  expect(eanCheckDigit('03600029145')).toBe(2); // UPC-A 036000291452
});
