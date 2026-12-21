/**
 * GridCraft formula engine: Excel-style formulas over a sparse sheet.
 * Values are numbers, strings, booleans or errors ('#DIV/0!' etc). Recalculation evaluates every
 * formula with memoisation and cycle detection, which is plenty fast for hand-built sheets.
 */
export type Value = number | string | boolean | null | ErrorVal;
export class ErrorVal {
  constructor(public code: '#DIV/0!' | '#REF!' | '#NAME?' | '#VALUE!' | '#N/A' | '#CIRC!' | '#NUM!' | '#ERROR!') {}
  toString() {
    return this.code;
  }
}
export const isErr = (v: unknown): v is ErrorVal => v instanceof ErrorVal;

/* ── addresses ─────────────────────────────────────────────── */

export const colName = (c: number) => {
  let s = '';
  for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + ((c - 1) % 26)) + s;
  return s;
};
export const colIndex = (s: string) => [...s.toUpperCase()].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export const addr = (r: number, c: number) => `${colName(c)}${r + 1}`;
export function parseAddr(a: string): { r: number; c: number } | null {
  const m = a.replace(/\$/g, '').match(/^([A-Z]{1,3})(\d{1,7})$/i);
  return m ? { r: +m[2] - 1, c: colIndex(m[1]) } : null;
}

/* ── tokenizer & parser ────────────────────────────────────── */

type Tok = { t: 'num'; v: number } | { t: 'str'; v: string } | { t: 'ref'; v: string } | { t: 'name'; v: string } | { t: 'op'; v: string } | { t: '('; v: '(' } | { t: ')'; v: ')' } | { t: ','; v: ',' } | { t: ':'; v: ':' } | { t: 'bool'; v: boolean };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let s = '';
      i++;
      while (i < src.length) {
        if (src[i] === '"' && src[i + 1] === '"') (s += '"'), (i += 2);
        else if (src[i] === '"') break;
        else s += src[i++];
      }
      i++;
      out.push({ t: 'str', v: s });
      continue;
    }
    const num = src.slice(i).match(/^\d+(\.\d+)?([eE][+-]?\d+)?/) ?? src.slice(i).match(/^\.\d+/);
    if (num) {
      out.push({ t: 'num', v: parseFloat(num[0]) });
      i += num[0].length;
      continue;
    }
    const ref = src.slice(i).match(/^\$?[A-Za-z]{1,3}\$?\d{1,7}(?![A-Za-z0-9_(])/);
    if (ref) {
      out.push({ t: 'ref', v: ref[0].toUpperCase() });
      i += ref[0].length;
      continue;
    }
    const name = src.slice(i).match(/^[A-Za-z_][A-Za-z0-9_.]*/);
    if (name) {
      const up = name[0].toUpperCase();
      if (up === 'TRUE' || up === 'FALSE') out.push({ t: 'bool', v: up === 'TRUE' });
      else out.push({ t: 'name', v: up });
      i += name[0].length;
      continue;
    }
    const op = src.slice(i).match(/^(<>|<=|>=|[-+*/^&=<>%])/);
    if (op) {
      out.push({ t: 'op', v: op[0] });
      i += op[0].length;
      continue;
    }
    if ('(),:;'.includes(ch)) {
      out.push(ch === ';' ? { t: ',', v: ',' } : ({ t: ch, v: ch } as Tok));
      i++;
      continue;
    }
    throw new ErrorVal('#ERROR!');
  }
  return out;
}

export type Node =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'bool'; v: boolean }
  | { k: 'ref'; a: string }
  | { k: 'range'; a: string; b: string }
  | { k: 'un'; op: string; x: Node }
  | { k: 'bin'; op: string; l: Node; r: Node }
  | { k: 'pct'; x: Node }
  | { k: 'call'; f: string; args: Node[] };

const PREC: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

export function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const expr = (minPrec = 0): Node => {
    let left = unary();
    for (;;) {
      const t = peek();
      if (!t || t.t !== 'op' || PREC[t.v] === undefined || PREC[t.v] < minPrec) break;
      p++;
      // ^ is right-associative
      const right = expr(t.v === '^' ? PREC[t.v] : PREC[t.v] + 1);
      left = { k: 'bin', op: t.v, l: left, r: right };
    }
    return left;
  };
  const unary = (): Node => {
    const t = peek();
    if (t?.t === 'op' && (t.v === '-' || t.v === '+')) {
      p++;
      return { k: 'un', op: t.v, x: unary() };
    }
    let x = primary();
    while (peek()?.t === 'op' && peek()!.v === '%') {
      p++;
      x = { k: 'pct', x };
    }
    return x;
  };
  const primary = (): Node => {
    const t = toks[p++];
    if (!t) throw new ErrorVal('#ERROR!');
    if (t.t === 'num') return { k: 'num', v: t.v };
    if (t.t === 'str') return { k: 'str', v: t.v };
    if (t.t === 'bool') return { k: 'bool', v: t.v };
    if (t.t === 'ref') {
      if (peek()?.t === ':') {
        p++;
        const b = toks[p++];
        if (b?.t !== 'ref') throw new ErrorVal('#REF!');
        return { k: 'range', a: t.v, b: b.v };
      }
      return { k: 'ref', a: t.v };
    }
    if (t.t === 'name') {
      if (peek()?.t !== '(') throw new ErrorVal('#NAME?');
      p++;
      const args: Node[] = [];
      if (peek()?.t !== ')') {
        for (;;) {
          args.push(expr());
          if (peek()?.t === ',') p++;
          else break;
        }
      }
      if (toks[p++]?.t !== ')') throw new ErrorVal('#ERROR!');
      return { k: 'call', f: t.v, args };
    }
    if (t.t === '(') {
      const e = expr();
      if (toks[p++]?.t !== ')') throw new ErrorVal('#ERROR!');
      return e;
    }
    throw new ErrorVal('#ERROR!');
  };
  const n = expr();
  if (p < toks.length) throw new ErrorVal('#ERROR!');
  return n;
}

/* ── evaluation ────────────────────────────────────────────── */

export interface SheetLike {
  /** raw cell input: "12", "hello", "=A1*2" */
  get(a: string): string | undefined;
}

type Arg = Value | Value[][];

const num = (v: Value): number | ErrorVal => {
  if (isErr(v)) return v;
  if (v === null || v === '') return 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return v;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : new ErrorVal('#VALUE!');
};
const str = (v: Value) => (v === null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v));
const truthy = (v: Value) => (typeof v === 'string' ? v.toUpperCase() === 'TRUE' : !!v);
const flat = (args: Arg[]): Value[] => args.flatMap((a) => (Array.isArray(a) ? a.flat() : [a]));
/** numbers inside ranges (text and blanks skipped, like Excel) plus directly given scalars */
const nums = (args: Arg[]): number[] | ErrorVal => {
  const out: number[] = [];
  for (const a of args) {
    if (Array.isArray(a)) {
      for (const v of a.flat()) {
        if (isErr(v)) return v;
        if (typeof v === 'number') out.push(v);
      }
    } else {
      const n = num(a);
      if (isErr(n)) return n;
      out.push(n);
    }
  }
  return out;
};

/** Criteria like ">10", "<>x", "apple" (COUNTIF/SUMIF). */
function matcher(crit: Value): (v: Value) => boolean {
  const c = str(crit);
  const m = c.match(/^(<>|>=|<=|=|<|>)(.*)$/);
  const op = m ? m[1] : '=';
  const rhs = m ? m[2] : c;
  const rn = Number(rhs);
  const numericCrit = rhs !== '' && Number.isFinite(rn);
  return (v) => {
    // numeric criteria only ever match numbers (text cells are skipped), like Excel
    if (numericCrit && typeof v !== 'number' && op !== '=' && op !== '<>') return false;
    const isNum = typeof v === 'number' && numericCrit;
    const l: number | string = isNum ? (v as number) : str(v).toLowerCase();
    const r: number | string = isNum ? rn : rhs.toLowerCase();
    switch (op) {
      case '=': return isNum ? l === r : wildcard(r as string).test(l as string);
      case '<>': return isNum ? l !== r : !wildcard(r as string).test(l as string);
      case '<': return l < r;
      case '>': return l > r;
      case '<=': return l <= r;
      default: return l >= r;
    }
  };
}
const wildcard = (s: string) => new RegExp(`^${s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'i');

const round = (n: number, d: number) => {
  const f = 10 ** d;
  return Math.round((n + Number.EPSILON * Math.sign(n)) * f) / f;
};

const excelDate = (d: Date) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000;

type Fn = (args: Arg[], raw: Node[], ev: (n: Node) => Arg) => Value;

const FN: Record<string, Fn> = {
  SUM: (a) => { const n = nums(a); return isErr(n) ? n : n.reduce((x, y) => x + y, 0); },
  AVERAGE: (a) => { const n = nums(a); return isErr(n) ? n : n.length ? n.reduce((x, y) => x + y, 0) / n.length : new ErrorVal('#DIV/0!'); },
  MIN: (a) => { const n = nums(a); return isErr(n) ? n : n.length ? Math.min(...n) : 0; },
  MAX: (a) => { const n = nums(a); return isErr(n) ? n : n.length ? Math.max(...n) : 0; },
  PRODUCT: (a) => { const n = nums(a); return isErr(n) ? n : n.reduce((x, y) => x * y, 1); },
  MEDIAN: (a) => { const n = nums(a); if (isErr(n)) return n; if (!n.length) return new ErrorVal('#NUM!'); const s = [...n].sort((x, y) => x - y); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; },
  COUNT: (a) => flat(a).filter((v) => typeof v === 'number').length,
  COUNTA: (a) => flat(a).filter((v) => v !== null && v !== '').length,
  COUNTBLANK: (a) => flat(a).filter((v) => v === null || v === '').length,
  ROUND: (a) => { const n = num(a[0] as Value); const d = num((a[1] ?? 0) as Value); return isErr(n) ? n : isErr(d) ? d : round(n, d); },
  ROUNDUP: (a) => { const n = num(a[0] as Value), d = num((a[1] ?? 0) as Value); if (isErr(n)) return n; if (isErr(d)) return d; const f = 10 ** d; return (Math.sign(n) * Math.ceil(Math.abs(n) * f)) / f; },
  ROUNDDOWN: (a) => { const n = num(a[0] as Value), d = num((a[1] ?? 0) as Value); if (isErr(n)) return n; if (isErr(d)) return d; const f = 10 ** d; return (Math.sign(n) * Math.floor(Math.abs(n) * f)) / f; },
  INT: (a) => { const n = num(a[0] as Value); return isErr(n) ? n : Math.floor(n); },
  ABS: (a) => { const n = num(a[0] as Value); return isErr(n) ? n : Math.abs(n); },
  SQRT: (a) => { const n = num(a[0] as Value); return isErr(n) ? n : n < 0 ? new ErrorVal('#NUM!') : Math.sqrt(n); },
  POWER: (a) => { const x = num(a[0] as Value), y = num(a[1] as Value); return isErr(x) ? x : isErr(y) ? y : x ** y; },
  MOD: (a) => { const x = num(a[0] as Value), y = num(a[1] as Value); if (isErr(x)) return x; if (isErr(y)) return y; return y === 0 ? new ErrorVal('#DIV/0!') : x - y * Math.floor(x / y); },
  PI: () => Math.PI,
  RAND: () => Math.random(),
  IF: (_a, raw, ev) => { const c = ev(raw[0]) as Value; if (isErr(c)) return c; return (truthy(c) ? (raw[1] ? ev(raw[1]) : true) : raw[2] ? ev(raw[2]) : false) as Value; },
  IFERROR: (_a, raw, ev) => { const v = ev(raw[0]) as Value; return isErr(v) ? (ev(raw[1]) as Value) : v; },
  AND: (a) => flat(a).every(truthy),
  OR: (a) => flat(a).some(truthy),
  NOT: (a) => !truthy(a[0] as Value),
  CONCAT: (a) => flat(a).map(str).join(''),
  CONCATENATE: (a) => flat(a).map(str).join(''),
  TEXTJOIN: (a) => { const [sep, ign, ...rest] = a; return flat(rest).filter((v) => !truthy(ign as Value) || str(v) !== '').map(str).join(str(sep as Value)); },
  LEN: (a) => str(a[0] as Value).length,
  UPPER: (a) => str(a[0] as Value).toLocaleUpperCase('tr'),
  LOWER: (a) => str(a[0] as Value).toLocaleLowerCase('tr'),
  PROPER: (a) => str(a[0] as Value).toLocaleLowerCase('tr').replace(/(^|\s)(\S)/g, (_, s, c) => s + c.toLocaleUpperCase('tr')),
  TRIM: (a) => str(a[0] as Value).trim().replace(/\s+/g, ' '),
  LEFT: (a) => str(a[0] as Value).slice(0, a[1] === undefined ? 1 : (num(a[1] as Value) as number)),
  RIGHT: (a) => { const s = str(a[0] as Value); const n = a[1] === undefined ? 1 : (num(a[1] as Value) as number); return n ? s.slice(-n) : ''; },
  MID: (a) => str(a[0] as Value).substr((num(a[1] as Value) as number) - 1, num(a[2] as Value) as number),
  SUBSTITUTE: (a) => str(a[0] as Value).split(str(a[1] as Value)).join(str(a[2] as Value)),
  FIND: (a) => { const i = str(a[1] as Value).indexOf(str(a[0] as Value)); return i < 0 ? new ErrorVal('#VALUE!') : i + 1; },
  TODAY: () => excelDate(new Date()),
  NOW: () => excelDate(new Date()) + (new Date().getHours() * 3600 + new Date().getMinutes() * 60) / 86400,
  YEAR: (a) => new Date(Date.UTC(1899, 11, 30) + (num(a[0] as Value) as number) * 86400000).getUTCFullYear(),
  MONTH: (a) => new Date(Date.UTC(1899, 11, 30) + (num(a[0] as Value) as number) * 86400000).getUTCMonth() + 1,
  DAY: (a) => new Date(Date.UTC(1899, 11, 30) + (num(a[0] as Value) as number) * 86400000).getUTCDate(),
  DATE: (a) => excelDate(new Date(num(a[0] as Value) as number, (num(a[1] as Value) as number) - 1, num(a[2] as Value) as number)),
  COUNTIF: (a) => { const m = matcher(a[1] as Value); return flat([a[0]]).filter(m).length; },
  SUMIF: (a) => { const r = (Array.isArray(a[0]) ? a[0] : [[a[0]]]) as Value[][]; const s = (Array.isArray(a[2]) ? a[2] : r) as Value[][]; const m = matcher(a[1] as Value); let t = 0; r.forEach((row, i) => row.forEach((v, j) => { if (m(v)) { const x = s[i]?.[j]; if (typeof x === 'number') t += x; } })); return t; },
  AVERAGEIF: (a) => { const r = (Array.isArray(a[0]) ? a[0] : [[a[0]]]) as Value[][]; const s = (Array.isArray(a[2]) ? a[2] : r) as Value[][]; const m = matcher(a[1] as Value); let t = 0, c = 0; r.forEach((row, i) => row.forEach((v, j) => { if (m(v)) { const x = s[i]?.[j]; if (typeof x === 'number') (t += x), c++; } })); return c ? t / c : new ErrorVal('#DIV/0!'); },
  VLOOKUP: (a) => {
    const key = a[0] as Value;
    const tbl = a[1] as Value[][];
    const col = num(a[2] as Value) as number;
    const approx = a[3] === undefined ? true : truthy(a[3] as Value);
    if (!Array.isArray(tbl)) return new ErrorVal('#REF!');
    if (approx) {
      let hit = -1;
      for (let i = 0; i < tbl.length; i++) if (typeof tbl[i][0] === 'number' && typeof key === 'number' ? (tbl[i][0] as number) <= key : str(tbl[i][0]) <= str(key)) hit = i;
      return hit < 0 ? new ErrorVal('#N/A') : (tbl[hit][col - 1] ?? null);
    }
    const row = tbl.find((r) => (typeof key === 'number' ? r[0] === key : str(r[0]).toLowerCase() === str(key).toLowerCase()));
    return row ? (row[col - 1] ?? null) : new ErrorVal('#N/A');
  },
  XLOOKUP: (a) => {
    const key = a[0] as Value;
    const look = flat([a[1]]);
    const ret = flat([a[2]]);
    const i = look.findIndex((v) => (typeof key === 'number' ? v === key : str(v).toLowerCase() === str(key).toLowerCase()));
    return i < 0 ? ((a[3] as Value) ?? new ErrorVal('#N/A')) : (ret[i] ?? null);
  },
  INDEX: (a) => { const t = a[0] as Value[][]; const r = num(a[1] as Value) as number; const c = a[2] === undefined ? 1 : (num(a[2] as Value) as number); return Array.isArray(t) ? (t[r - 1]?.[c - 1] ?? new ErrorVal('#REF!')) : new ErrorVal('#REF!'); },
  MATCH: (a) => { const k = a[0] as Value; const i = flat([a[1]]).findIndex((v) => (typeof k === 'number' ? v === k : str(v).toLowerCase() === str(k).toLowerCase())); return i < 0 ? new ErrorVal('#N/A') : i + 1; },
  ISBLANK: (a) => a[0] === null || a[0] === '',
  ISNUMBER: (a) => typeof a[0] === 'number',
  ISTEXT: (a) => typeof a[0] === 'string' && a[0] !== '',
  ISERROR: (_a, raw, ev) => isErr(ev(raw[0])),
};
export const FUNCTIONS = Object.keys(FN).sort();

/** Parse a literal typed into a cell: numbers (Turkish or English decimals), percents, booleans. */
export function literal(raw: string): Value {
  const t = raw.trim();
  if (t === '') return null;
  if (/^(true|false|doğru|yanlış)$/i.test(t)) return /^(true|doğru)$/i.test(t);
  const pct = t.match(/^(-?[\d.,]+)\s*%$/);
  const n = (s: string) => {
    // "1.234,56" (TR) or "1,234.56" (EN) or plain
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return Number(s.replace(/,/g, ''));
    if (/^-?\d+,\d+$/.test(s)) return Number(s.replace(',', '.'));
    if (/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return Number(s);
    return NaN;
  };
  if (pct) {
    const v = n(pct[1]);
    if (Number.isFinite(v)) return v / 100;
  }
  const v = n(t);
  return Number.isFinite(v) ? v : t;
}

export class Calc {
  private cache = new Map<string, Value>();
  private stack = new Set<string>();
  private parsed = new Map<string, Node | ErrorVal>();
  constructor(private sheet: SheetLike) {}

  reset() {
    this.cache.clear();
  }

  value(a: string): Value {
    if (this.cache.has(a)) return this.cache.get(a)!;
    const raw = this.sheet.get(a);
    let v: Value;
    if (raw === undefined || raw === '') v = null;
    else if (raw.startsWith('=') && raw.length > 1) {
      if (this.stack.has(a)) return new ErrorVal('#CIRC!');
      this.stack.add(a);
      try {
        let node = this.parsed.get(raw);
        if (!node) {
          try {
            node = parse(raw.slice(1));
          } catch (e) {
            node = isErr(e) ? e : new ErrorVal('#ERROR!');
          }
          this.parsed.set(raw, node);
        }
        if (isErr(node)) v = node;
        else {
          const r = this.eval(node);
          v = Array.isArray(r) ? (r[0]?.[0] ?? null) : r;
        }
      } finally {
        this.stack.delete(a);
      }
    } else if (raw.startsWith("'")) v = raw.slice(1);
    else v = literal(raw);
    this.cache.set(a, v);
    return v;
  }

  private range(a: string, b: string): Value[][] {
    const p = parseAddr(a);
    const q = parseAddr(b);
    if (!p || !q) throw new ErrorVal('#REF!');
    const out: Value[][] = [];
    for (let r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) {
      const row: Value[] = [];
      for (let c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) row.push(this.value(addr(r, c)));
      out.push(row);
    }
    return out;
  }

  eval(n: Node): Arg {
    try {
      switch (n.k) {
        case 'num': return n.v;
        case 'str': return n.v;
        case 'bool': return n.v;
        case 'ref': return this.value(n.a.replace(/\$/g, ''));
        case 'range': return this.range(n.a.replace(/\$/g, ''), n.b.replace(/\$/g, ''));
        case 'pct': { const x = num(this.eval(n.x) as Value); return isErr(x) ? x : x / 100; }
        case 'un': { const x = num(this.eval(n.x) as Value); return isErr(x) ? x : n.op === '-' ? -x : x; }
        case 'bin': {
          const l = this.eval(n.l) as Value;
          const r = this.eval(n.r) as Value;
          if (isErr(l)) return l;
          if (isErr(r)) return r;
          if (n.op === '&') return str(l) + str(r);
          if (['=', '<>', '<', '>', '<=', '>='].includes(n.op)) {
            const both = typeof l === 'number' && typeof r === 'number';
            const a = both ? l : str(l).toLowerCase();
            const b = both ? r : str(r).toLowerCase();
            return n.op === '=' ? a === b : n.op === '<>' ? a !== b : n.op === '<' ? a < b : n.op === '>' ? a > b : n.op === '<=' ? a <= b : a >= b;
          }
          const x = num(l);
          const y = num(r);
          if (isErr(x)) return x;
          if (isErr(y)) return y;
          switch (n.op) {
            case '+': return x + y;
            case '-': return x - y;
            case '*': return x * y;
            case '/': return y === 0 ? new ErrorVal('#DIV/0!') : x / y;
            default: return x ** y;
          }
        }
        case 'call': {
          const f = FN[n.f];
          if (!f) return new ErrorVal('#NAME?');
          const lazy = n.f === 'IF' || n.f === 'IFERROR' || n.f === 'ISERROR';
          const args = lazy ? [] : n.args.map((a) => this.eval(a));
          if (!lazy) for (const a of args) if (isErr(a) && !['COUNT', 'COUNTA', 'ISBLANK'].includes(n.f)) return a;
          return f(args, n.args, (x) => this.eval(x));
        }
      }
    } catch (e) {
      return isErr(e) ? e : new ErrorVal('#ERROR!');
    }
  }
}

/** Shift relative references when a formula is copied by (dr, dc); $-anchored parts stay. */
export function shiftFormula(f: string, dr: number, dc: number): string {
  if (!f.startsWith('=')) return f;
  return f.replace(/("(?:[^"]|"")*")|(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(])/gi, (_m, s, dc$, col, dr$, row) => {
    if (s) return s;
    const c = dc$ ? colIndex(col) : colIndex(col) + dc;
    const r = dr$ ? +row - 1 : +row - 1 + dr;
    if (c < 0 || r < 0) return '#REF!';
    return `${dc$}${colName(c)}${dr$}${r + 1}`;
  });
}

/** Display text for a value with a number format. */
export type NumFmt = 'general' | 'number' | 'int' | 'currency' | 'percent' | 'date' | 'text';
export function formatValue(v: Value, fmt: NumFmt = 'general', locale = 'tr-TR'): string {
  if (v === null) return '';
  if (isErr(v)) return v.code;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'string') return v;
  switch (fmt) {
    case 'number': return v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case 'int': return Math.round(v).toLocaleString(locale);
    case 'currency': return v.toLocaleString(locale, { style: 'currency', currency: locale === 'tr-TR' ? 'TRY' : 'USD' });
    case 'percent': return `${(v * 100).toLocaleString(locale, { maximumFractionDigits: 2 })}%`;
    case 'date': return new Date(Date.UTC(1899, 11, 30) + v * 86400000).toLocaleDateString(locale, { timeZone: 'UTC' });
    default:
      return Number.isInteger(v) ? String(v) : String(round(v, 10)).replace('.', locale === 'tr-TR' ? ',' : '.');
  }
}
