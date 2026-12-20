import { kvGet, kvSet } from '@/lib/storage';

/**
 * Yearly Turkish parameters used by the finance tools. Values are bundled per release and every
 * one can be overridden by the user (stored under "rates-override"), because they change each
 * January/July. VERIFY marks figures to re-check against the official source when updating.
 */
export interface TrRates {
  year: number;
  minWageGross: number; // aylık brüt asgari ücret
  taxBrackets: [number, number][]; // [cumulative upper limit, rate] for wage income; last limit = Infinity
  sgkEmployee: number; // işçi SGK payı
  unempEmployee: number; // işsizlik sigortası işçi payı
  sgkEmployer: number; // işveren SGK payı (5 puan teşvik öncesi)
  unempEmployer: number;
  sgkCeilingMultiplier: number; // tavan = asgari ücret × 7,5
  stampTax: number; // damga vergisi oranı
  severanceCap: number; // kıdem tazminatı tavanı (VERIFY: changes in January and July)
  vatRates: number[];
  stopaj: number; // serbest meslek stopajı
  kkdf: number; // tüketici kredisi
  bsmv: number; // tüketici kredisi
  cardMonthlyRate: number; // kredi kartı akdi faiz (aylık, VERIFY: TCMB sets it)
  cardLateRate: number; // gecikme faizi (aylık, VERIFY)
}

export const RATES_2026: TrRates = {
  year: 2026,
  minWageGross: 33030, // VERIFY
  taxBrackets: [
    [190000, 0.15],
    [400000, 0.2],
    [1500000, 0.27],
    [5300000, 0.35],
    [Infinity, 0.4],
  ], // VERIFY
  sgkEmployee: 0.14,
  unempEmployee: 0.01,
  sgkEmployer: 0.2175,
  unempEmployer: 0.02,
  sgkCeilingMultiplier: 7.5,
  stampTax: 0.00759,
  severanceCap: 53919.68, // VERIFY
  vatRates: [0.01, 0.1, 0.2],
  stopaj: 0.2,
  kkdf: 0.15,
  bsmv: 0.15,
  cardMonthlyRate: 0.0325, // VERIFY
  cardLateRate: 0.0355, // VERIFY
};

/** Annual consumer inflation (TÜFE, December year-on-year %, TÜİK). VERIFY the latest year. */
export const TUFE_ANNUAL: Record<number, number> = {
  2003: 18.36, 2004: 9.32, 2005: 7.72, 2006: 9.65, 2007: 8.39, 2008: 10.06, 2009: 6.53, 2010: 6.4, 2011: 10.45,
  2012: 6.16, 2013: 7.4, 2014: 8.17, 2015: 8.81, 2016: 8.53, 2017: 11.92, 2018: 20.3, 2019: 11.84, 2020: 14.6,
  2021: 36.08, 2022: 64.27, 2023: 64.77, 2024: 44.38, 2025: 30.89,
};

export async function loadRates(): Promise<TrRates> {
  const o = await kvGet<Partial<TrRates>>('rates-override', {});
  return { ...RATES_2026, ...o, taxBrackets: (o.taxBrackets ?? RATES_2026.taxBrackets).map(([l, r]) => [l ?? Infinity, r]) as [number, number][] };
}

export async function saveRatesOverride(patch: Partial<TrRates>): Promise<void> {
  const cur = await kvGet<Partial<TrRates>>('rates-override', {});
  await kvSet('rates-override', { ...cur, ...patch });
}

export const resetRates = () => kvSet('rates-override', {});
