import { describe, expect, it } from 'vitest';
import { addVat, amortize, cardPayoff, compound, inflationFactor, noticeWeeks, pctChange, removeVat, severance, smmFromGross, smmFromNet } from './finance-core';

describe('finance-core', () => {
  it('vat and percentages', () => {
    expect(addVat(1000, 0.2).gross).toBe(1200);
    expect(removeVat(1200, 0.2).net).toBeCloseTo(1000);
    expect(pctChange(80, 100)).toBe(25);
  });

  it('amortises to zero and charges KKDF/BSMV on interest', () => {
    const rows = amortize(100000, 0.03, 12, 0.15, 0.15);
    expect(rows.at(-1)!.balance).toBeCloseTo(0, 2);
    expect(rows[0].kkdf).toBeCloseTo(450);
    const plain = amortize(100000, 0, 10, 0, 0);
    expect(plain[0].payment).toBe(10000);
  });

  it('card payoff', () => {
    expect(cardPayoff(10000, 0.03, 200, 0.3)).toBeNull();
    expect(cardPayoff(10000, 0.03, 2000, 0.3)!.months).toBe(6);
  });

  it('compound growth', () => {
    const p = compound(1000, 0, 0.12, 1);
    expect(p[1].value).toBeCloseTo(1126.83, 2);
  });

  it('inflation factor', () => {
    expect(inflationFactor({ 2020: 10, 2021: 10 }, 2020, 2021)).toBeCloseTo(1.21);
  });

  it('freelance receipt round-trips', () => {
    const g = smmFromGross(10000, 0.2, 0.2);
    expect([g.net, g.vat, g.collected]).toEqual([8000, 2000, 10000]);
    expect(smmFromNet(8000, 0.2, 0.2).gross).toBeCloseTo(10000);
  });

  it('severance and notice', () => {
    expect(noticeWeeks(100)).toBe(2);
    expect(noticeWeeks(4000)).toBe(8);
    const s = severance(2000, 365 * 3, 54000, 0.00759);
    expect(s.gross).toBeCloseTo(54000 * 3, 0);
    expect(s.capped).toBe(true);
  });
});
