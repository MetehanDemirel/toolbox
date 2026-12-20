import { describe, expect, it } from 'vitest';
import { amountEn, amountTr, enWords, invoiceTr, splitAmount, trWords } from './core';

describe('number-words', () => {
  it('Turkish numbers', () => {
    expect(trWords(0n)).toBe('sıfır');
    expect(trWords(1000n)).toBe('bin');
    expect(trWords(1100n)).toBe('bin yüz');
    expect(trWords(2_001_000n)).toBe('iki milyon bin');
    expect(trWords(101n)).toBe('yüz bir');
    expect(trWords(1_250_999n)).toBe('bir milyon iki yüz elli bin dokuz yüz doksan dokuz');
  });

  it('English numbers', () => {
    expect(enWords(1250n)).toBe('one thousand two hundred fifty');
    expect(enWords(1250n, true)).toBe('one thousand two hundred and fifty');
    expect(enWords(21n)).toBe('twenty-one');
    expect(enWords(1_000_001n)).toBe('one million one');
  });

  it('splits amounts without float error', () => {
    expect(splitAmount('1250,505')).toEqual({ int: 1250n, frac: 51, neg: false });
    expect(splitAmount('9,999')).toEqual({ int: 10n, frac: 0, neg: false });
    expect(splitAmount('12.3,4.5')).toBeNull();
    expect(splitAmount('₺1.250,50')).toEqual({ int: 1250n, frac: 50, neg: false });
    expect(splitAmount('1,250.50 TL')).toEqual({ int: 1250n, frac: 50, neg: false });
    expect(splitAmount('1.000.000')).toEqual({ int: 1000000n, frac: 0, neg: false });
  });

  it('amounts in words', () => {
    expect(amountTr('1250,50', 'TRY')).toBe('Bin iki yüz elli Türk lirası elli kuruş');
    expect(invoiceTr('1250,50', 'TRY')).toBe('Yalnız #BinİkiYüzElliTL ElliKr#');
    expect(amountTr('3,14', 'none')).toBe('Üç virgül on dört');
    expect(amountEn('1250.5', 'USD', { british: false, cheque: false })).toBe('One thousand two hundred fifty dollars and fifty cents');
    expect(amountEn('1', 'EUR', { british: false, cheque: true })).toBe('One euro and 00/100');
  });
});
