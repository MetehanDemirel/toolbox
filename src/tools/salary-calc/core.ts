import type { TrRates } from '@/data/tr/rates';

/** Progressive income tax on a cumulative annual base. */
export function taxOn(base: number, brackets: [number, number][]): number {
  let tax = 0;
  let prev = 0;
  for (const [limit, rate] of brackets) {
    if (base <= prev) break;
    tax += (Math.min(base, limit) - prev) * rate;
    prev = limit;
  }
  return tax;
}

export interface MonthRow {
  month: number;
  gross: number;
  sgk: number;
  unemp: number;
  taxBase: number;
  cumBase: number;
  incomeTax: number;
  stamp: number;
  net: number;
  employerCost: number;
  bracket: number;
}

interface State {
  cumBase: number;
  cumBaseMW: number;
}

/**
 * One month of a Turkish payroll: SGK + unemployment (capped at the ceiling), cumulative income
 * tax, and the minimum-wage income/stamp tax exemption (in force since 2022).
 */
export function monthRow(gross: number, month: number, st: State, r: TrRates, incentive: boolean): [MonthRow, State] {
  const ceiling = r.minWageGross * r.sgkCeilingMultiplier;
  const sgkBase = Math.min(gross, ceiling);
  const sgk = sgkBase * r.sgkEmployee;
  const unemp = sgkBase * r.unempEmployee;
  const taxBase = gross - sgk - unemp;
  const tax = taxOn(st.cumBase + taxBase, r.taxBrackets) - taxOn(st.cumBase, r.taxBrackets);
  const mwBase = r.minWageGross * (1 - r.sgkEmployee - r.unempEmployee);
  const mwTax = taxOn(st.cumBaseMW + mwBase, r.taxBrackets) - taxOn(st.cumBaseMW, r.taxBrackets);
  const incomeTax = Math.max(0, tax - mwTax);
  const stamp = Math.max(0, gross - r.minWageGross) * r.stampTax;
  const cumBase = st.cumBase + taxBase;
  const employerRate = r.sgkEmployer - (incentive ? 0.05 : 0) + r.unempEmployer;
  const bracket = r.taxBrackets.find(([l]) => cumBase <= l)?.[1] ?? r.taxBrackets.at(-1)![1];
  return [
    { month, gross, sgk, unemp, taxBase, cumBase, incomeTax, stamp, net: gross - sgk - unemp - incomeTax - stamp, employerCost: gross + sgkBase * employerRate, bracket },
    { cumBase, cumBaseMW: st.cumBaseMW + mwBase },
  ];
}

export function yearFromGross(gross: number, r: TrRates, incentive = true): MonthRow[] {
  let st: State = { cumBase: 0, cumBaseMW: 0 };
  return Array.from({ length: 12 }, (_, m) => {
    const [row, next] = monthRow(gross, m, st, r, incentive);
    st = next;
    return row;
  });
}

/** Same net every month → the gross needed each month (rises as brackets climb). */
export function yearFromNet(net: number, r: TrRates, incentive = true): MonthRow[] {
  let st: State = { cumBase: 0, cumBaseMW: 0 };
  return Array.from({ length: 12 }, (_, m) => {
    let lo = net;
    let hi = net * 2.5;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (monthRow(mid, m, st, r, incentive)[0].net < net) lo = mid;
      else hi = mid;
    }
    const [row, next] = monthRow(hi, m, st, r, incentive);
    st = next;
    return row;
  });
}

export function totals(rows: MonthRow[]) {
  const sum = (k: keyof MonthRow) => rows.reduce((a, r) => a + (r[k] as number), 0);
  return { gross: sum('gross'), net: sum('net'), sgk: sum('sgk') + sum('unemp'), incomeTax: sum('incomeTax'), stamp: sum('stamp'), employerCost: sum('employerCost') };
}
