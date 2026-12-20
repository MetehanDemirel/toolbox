/** Pure finance formulas shared by the finance tools (tested in finance-core.test.ts). */

/* ── KDV / percentages ───────────────────────────────────── */
export const addVat = (net: number, rate: number) => ({ net, vat: net * rate, gross: net * (1 + rate) });
export const removeVat = (gross: number, rate: number) => ({ net: gross / (1 + rate), vat: gross - gross / (1 + rate), gross });
export const pctOf = (p: number, x: number) => (p / 100) * x;
export const whatPct = (part: number, whole: number) => (whole ? (part / whole) * 100 : NaN);
export const pctChange = (from: number, to: number) => (from ? ((to - from) / Math.abs(from)) * 100 : NaN);

/* ── Loans ───────────────────────────────────────────────── */
export interface LoanRow {
  n: number;
  payment: number;
  principal: number;
  interest: number;
  kkdf: number;
  bsmv: number;
  balance: number;
}

/**
 * Equal-instalment amortisation. For consumer loans KKDF and BSMV are charged on each month's
 * interest, so the effective rate is r × (1 + kkdf + bsmv).
 */
export function amortize(principal: number, monthlyRate: number, months: number, kkdf: number, bsmv: number): LoanRow[] {
  const eff = monthlyRate * (1 + kkdf + bsmv);
  const pay = eff === 0 ? principal / months : (principal * eff) / (1 - (1 + eff) ** -months);
  const rows: LoanRow[] = [];
  let bal = principal;
  for (let n = 1; n <= months; n++) {
    const interest = bal * monthlyRate;
    const k = interest * kkdf;
    const b = interest * bsmv;
    const princ = pay - interest - k - b;
    bal = Math.max(0, bal - princ);
    rows.push({ n, payment: pay, principal: princ, interest, kkdf: k, bsmv: b, balance: bal });
  }
  return rows;
}

/** Credit card: months to pay off a balance with a fixed monthly payment (null = never). */
export function cardPayoff(balance: number, monthlyRate: number, payment: number, taxes: number): { months: number; interest: number } | null {
  const eff = monthlyRate * (1 + taxes);
  if (payment <= balance * eff) return null;
  let b = balance;
  let interest = 0;
  let m = 0;
  while (b > 0.005 && m < 600) {
    const i = b * eff;
    interest += i;
    b = b + i - payment;
    m++;
  }
  return { months: m, interest };
}

/* ── Savings ─────────────────────────────────────────────── */
export interface GrowthPoint {
  year: number;
  contributed: number;
  value: number;
}

/** Monthly compounding with a monthly contribution at month end; optional withholding on interest. */
export function compound(start: number, monthly: number, annualRate: number, years: number, withholding = 0): GrowthPoint[] {
  const r = annualRate / 12;
  let v = start;
  let c = start;
  const pts: GrowthPoint[] = [{ year: 0, contributed: c, value: v }];
  for (let m = 1; m <= years * 12; m++) {
    v += v * r * (1 - withholding) + monthly;
    c += monthly;
    if (m % 12 === 0) pts.push({ year: m / 12, contributed: c, value: v });
  }
  return pts;
}

/* ── Inflation ───────────────────────────────────────────── */
/** Cumulative factor from the start of `from` to the end of `to` using annual rates (%). */
export function inflationFactor(rates: Record<number, number>, from: number, to: number): number {
  let f = 1;
  for (let y = from; y <= to; y++) f *= 1 + (rates[y] ?? 0) / 100;
  return f;
}

/* ── Freelance receipt (serbest meslek makbuzu) ──────────── */
/** From the gross fee: withholding (stopaj) is deducted, VAT is added on top of the gross. */
export function smmFromGross(gross: number, stopaj: number, vat: number) {
  return { gross, stopaj: gross * stopaj, net: gross * (1 - stopaj), vat: gross * vat, collected: gross * (1 - stopaj + vat) };
}
export const smmFromNet = (net: number, stopaj: number, vat: number) => smmFromGross(net / (1 - stopaj), stopaj, vat);

/* ── Severance / notice ─────────────────────────────────── */
export function serviceLength(start: Date, end: Date): { years: number; days: number; totalDays: number } {
  const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  return { years: Math.floor(totalDays / 365), days: totalDays % 365, totalDays };
}

/** Notice period in weeks under Labour Law 4857 art. 17. */
export const noticeWeeks = (totalDays: number) => (totalDays < 183 ? 2 : totalDays < 548 ? 4 : totalDays < 1095 ? 6 : 8);

export function severance(dailyGross: number, totalDays: number, cap: number, stamp: number) {
  const capDaily = cap / 30;
  const base = Math.min(dailyGross, capDaily);
  const gross = base * 30 * (totalDays / 365);
  return { eligible: totalDays >= 365, gross, stamp: gross * stamp, net: gross * (1 - stamp), capped: dailyGross > capDaily };
}
