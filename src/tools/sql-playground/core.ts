export type ColType = 'INTEGER' | 'REAL' | 'TEXT';

/** Table/column names safe to use unquoted-ish (we still quote): ascii, no leading digit. */
export function sanitizeName(raw: string, fallback = 't'): string {
  const ascii = raw
    .replace(/\.[^.]+$/, '')
    .replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' })[c]!)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  if (!ascii) return fallback;
  return /^\d/.test(ascii) ? `${fallback}_${ascii}` : ascii;
}

export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const base = sanitizeName(n, 'col');
    const k = seen.get(base) ?? 0;
    seen.set(base, k + 1);
    return k ? `${base}_${k + 1}` : base;
  });
}

const isInt = (v: unknown) => (typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^-?\d{1,15}$/.test(v.trim()));
const isReal = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && /^-?\d*[.,]?\d+(e[+-]?\d+)?$/i.test(v.trim()));
const empty = (v: unknown) => v === null || v === undefined || v === '';

export function inferType(values: unknown[]): ColType {
  const present = values.filter((v) => !empty(v));
  if (!present.length) return 'TEXT';
  if (present.every(isInt)) return 'INTEGER';
  if (present.every(isReal)) return 'REAL';
  return 'TEXT';
}

export function coerce(v: unknown, t: ColType): string | number | null {
  if (empty(v)) return null;
  if (t === 'INTEGER') return typeof v === 'number' ? v : parseInt(String(v), 10);
  if (t === 'REAL') return typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export interface TablePlan {
  name: string;
  columns: { name: string; type: ColType }[];
  create: string;
  insert: string;
  rows: (string | number | null)[][];
}

const q = (id: string) => `"${id.replace(/"/g, '""')}"`;

/** Turn an array of records into CREATE + parameterised INSERT for SQLite. */
export function planTable(rawName: string, records: Record<string, unknown>[]): TablePlan {
  const keys = [...new Set(records.flatMap((r) => Object.keys(r)))];
  const cols = uniqueNames(keys);
  const types = keys.map((k) => inferType(records.slice(0, 5000).map((r) => r[k])));
  const name = sanitizeName(rawName);
  return {
    name,
    columns: cols.map((c, i) => ({ name: c, type: types[i] })),
    create: `CREATE TABLE ${q(name)} (${cols.map((c, i) => `${q(c)} ${types[i]}`).join(', ')})`,
    insert: `INSERT INTO ${q(name)} VALUES (${cols.map(() => '?').join(', ')})`,
    rows: records.map((r) => keys.map((k, i) => coerce(r[k], types[i]))),
  };
}

/** JSON → records: arrays of objects as-is, a wrapping object's first array, or a single object. */
export function jsonRecords(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.map((x) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : { value: x }));
  if (data && typeof data === 'object') {
    const arr = Object.values(data).find(Array.isArray);
    return arr ? jsonRecords(arr) : [data as Record<string, unknown>];
  }
  return [{ value: data }];
}

export function toCsv(columns: string[], rows: unknown[][]): string {
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return '';
    const s = v instanceof Uint8Array ? `[${v.length} bytes]` : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(cell).join(','), ...rows.map((r) => r.map(cell).join(','))].join('\n');
}

export function toJson(columns: string[], rows: unknown[][]): string {
  return JSON.stringify(
    rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i]]))),
    null,
    2,
  );
}
