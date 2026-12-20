export interface Line {
  desc: string;
  qty: number;
  unit: string;
  price: number;
  /** discount percent on this line */
  disc: number;
  /** KDV percent */
  vat: number;
}

export interface Totals {
  lines: { net: number; vat: number; gross: number }[];
  gross: number;
  discount: number;
  net: number;
  vatByRate: [number, number][];
  vat: number;
  total: number;
  /** withholding (stopaj / tevkifat) deducted from the payable */
  withholding: number;
  payable: number;
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Prices are entered without KDV. `withholdingPct` (e.g. 20 for serbest meslek stopajı) is applied to the net;
 * `vatWithholding` (KDV tevkifatı, e.g. 5/10 → 0.5) to the KDV amount.
 */
export function totals(lines: Line[], withholdingPct = 0, vatWithholding = 0): Totals {
  const per = lines.map((l) => {
    const gross = r2(l.qty * l.price);
    const net = r2(gross * (1 - l.disc / 100));
    return { gross, net, vat: r2((net * l.vat) / 100), rate: l.vat };
  });
  const byRate = new Map<number, number>();
  for (const p of per) if (p.rate) byRate.set(p.rate, r2((byRate.get(p.rate) ?? 0) + p.vat));
  const gross = r2(per.reduce((a, p) => a + p.gross, 0));
  const net = r2(per.reduce((a, p) => a + p.net, 0));
  const vat = r2(per.reduce((a, p) => a + p.vat, 0));
  const withholding = r2((net * withholdingPct) / 100 + vat * vatWithholding);
  return {
    lines: per.map(({ net: n, vat: v }) => ({ net: n, vat: v, gross: r2(n + v) })),
    gross,
    discount: r2(gross - net),
    net,
    vatByRate: [...byRate.entries()].sort((a, b) => a[0] - b[0]),
    vat,
    total: r2(net + vat),
    withholding,
    payable: r2(net + vat - withholding),
  };
}

export const money = (n: number, lang: 'tr' | 'en', cur = 'TRY') =>
  new Intl.NumberFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { style: 'currency', currency: cur, minimumFractionDigits: 2 }).format(n);
