import { expect, it } from 'vitest';
import { convert, parseTcmb } from './core';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<Tarih_Date Tarih="20.12.2026" Date="12/20/2026" Bulten_No="2026/240">
<Currency CrossOrder="0" Kod="USD" CurrencyCode="USD"><Unit>1</Unit><Isim>ABD DOLARI</Isim><CurrencyName>US DOLLAR</CurrencyName><ForexBuying>40.1000</ForexBuying><ForexSelling>40.2000</ForexSelling></Currency>
<Currency CrossOrder="1" Kod="JPY" CurrencyCode="JPY"><Unit>100</Unit><Isim>JAPON YENİ</Isim><ForexBuying>26.0000</ForexBuying><ForexSelling>26.2000</ForexSelling></Currency>
</Tarih_Date>`;

it('parses TCMB XML and converts through TRY', () => {
  const { date, rates } = parseTcmb(XML);
  expect(date).toBe('20.12.2026');
  expect(rates.map((r) => [r.code, r.unit])).toEqual([['USD', 1], ['JPY', 100]]);
  expect(convert(100, 'USD', 'TRY', rates, 'buy')).toBeCloseTo(4010);
  expect(convert(1000, 'JPY', 'TRY', rates, 'buy')).toBeCloseTo(260);
  expect(convert(4020, 'TRY', 'USD', rates, 'sell')).toBeCloseTo(100);
  expect(convert(1, 'XXX', 'TRY', rates)).toBeNull();
});
