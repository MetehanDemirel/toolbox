import { en, tr } from '@faker-js/faker';

const flat = (o: unknown): unknown[] => (o == null ? [] : Array.isArray(o) ? o : typeof o === 'object' ? Object.values(o).flatMap(flat) : [o]);

function build(sources: unknown[], locale: string, re: RegExp): string[] {
  return [...new Set(sources.flatMap(flat).map((x) => String(x).toLocaleLowerCase(locale)))].filter((w) => re.test(w)).sort();
}

/** ~2.2k Turkish words (names, places, colours, products) from faker's tr locale. */
export const TR_LIST = build(
  [tr.person?.first_name, tr.person?.last_name, tr.location?.city_name, tr.location?.street_name, tr.color?.human, tr.commerce?.product_name, tr.lorem?.word],
  'tr',
  /^[a-zçğıöşü]{3,9}$/,
);

/** ~2.8k English words from faker's word lists. */
export const EN_LIST = build([en.word], 'en', /^[a-z]{3,9}$/);
