export type ParseResult = { ok: true; value: unknown } | { ok: false; error: string; line?: number; col?: number };

export function parseJson(text: string): ParseResult {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    // Engines disagree on error positions (newer V8 omits them), so locate the error ourselves.
    const at = errorOffset(text);
    const before = text.slice(0, at).split('\n');
    return { ok: false, error: (e as Error).message.split('\n')[0], line: before.length, col: before.at(-1)!.length + 1 };
  }
}

const WS = new Set([' ', '\t', '\n', '\r']);

/** Offset of the first syntax error, via a minimal recursive-descent scan. */
export function errorOffset(src: string): number {
  let i = 0;
  const ws = () => {
    while (i < src.length && WS.has(src[i])) i++;
  };
  const fail = (): never => {
    throw i;
  };
  const lit = (w: string) => (src.startsWith(w, i) ? (i += w.length) : fail());
  const str = () => {
    i++;
    while (i < src.length && src[i] !== '"') {
      if (src[i] === '\\') i++;
      else if (src.charCodeAt(i) < 0x20) fail();
      i++;
    }
    if (src[i] !== '"') fail();
    i++;
  };
  const num = () => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i));
    if (!m) fail();
    i += m![0].length;
  };
  const value = (): void => {
    ws();
    const c = src[i];
    if (c === '{') {
      i++;
      ws();
      if (src[i] === '}') return void i++;
      for (;;) {
        ws();
        if (src[i] !== '"') fail();
        str();
        ws();
        if (src[i] !== ':') fail();
        i++;
        value();
        ws();
        if (src[i] === ',') i++;
        else if (src[i] === '}') return void i++;
        else fail();
      }
    } else if (c === '[') {
      i++;
      ws();
      if (src[i] === ']') return void i++;
      for (;;) {
        value();
        ws();
        if (src[i] === ',') i++;
        else if (src[i] === ']') return void i++;
        else fail();
      }
    } else if (c === '"') str();
    else if (c === 't') lit('true');
    else if (c === 'f') lit('false');
    else if (c === 'n') lit('null');
    else num();
  };
  try {
    value();
    ws();
    return Math.min(i, src.length);
  } catch (pos) {
    return typeof pos === 'number' ? pos : 0;
  }
}

export function sortKeysDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.keys(v as object)
        .sort()
        .map((k) => [k, sortKeysDeep((v as Record<string, unknown>)[k])]),
    );
  }
  return v;
}

/**
 * Tiny JSONPath subset: $, .key, ['key'], [n], [*], .*, ..key (recursive descent).
 * Enough for exploring documents without pulling in a full engine.
 */
export function queryPath(root: unknown, path: string): unknown[] {
  const p = path.trim();
  if (!p || p === '$') return [root];
  const tokens: (string | number | '*' | { deep: string })[] = [];
  const re = /\.\.([\w$-]+|\*)|\.([\w$-]+|\*)|\[(\d+|\*|'[^']*'|"[^"]*")\]/y;
  let i = p.startsWith('$') ? 1 : 0;
  re.lastIndex = i;
  let m: RegExpExecArray | null;
  while ((m = re.exec(p))) {
    if (m[1]) tokens.push({ deep: m[1] });
    else if (m[2]) tokens.push(m[2] === '*' ? '*' : m[2]);
    else {
      const b = m[3];
      tokens.push(b === '*' ? '*' : /^\d+$/.test(b) ? +b : b.slice(1, -1));
    }
    i = re.lastIndex;
  }
  if (i !== p.length) throw new Error(`Unexpected "${p.slice(i, i + 8)}"`);

  let cur: unknown[] = [root];
  for (const tk of tokens) {
    const next: unknown[] = [];
    for (const v of cur) {
      if (typeof tk === 'object') collectDeep(v, tk.deep, next);
      else if (tk === '*') {
        if (v && typeof v === 'object') next.push(...Object.values(v as object));
      } else if (v && typeof v === 'object' && tk in (v as object)) {
        next.push((v as Record<string | number, unknown>)[tk]);
      }
    }
    cur = next;
  }
  return cur;
}

function collectDeep(v: unknown, key: string, out: unknown[]) {
  if (!v || typeof v !== 'object') return;
  for (const [k, child] of Object.entries(v as object)) {
    if (key === '*' || k === key) out.push(child);
    collectDeep(child, key, out);
  }
}

export function stats(v: unknown): { keys: number; depth: number } {
  let keys = 0;
  const walk = (x: unknown, d: number): number => {
    if (!x || typeof x !== 'object') return d;
    const vals = Object.values(x as object);
    if (!Array.isArray(x)) keys += vals.length;
    return vals.reduce<number>((m, c) => Math.max(m, walk(c, d + 1)), d + 1);
  };
  return { depth: walk(v, 0), keys };
}
