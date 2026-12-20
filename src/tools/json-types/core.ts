/* ── Inference ───────────────────────────────────────────── */

export type T =
  | { kind: 'null' }
  | { kind: 'bool' }
  | { kind: 'int' }
  | { kind: 'float' }
  | { kind: 'string'; format?: 'date-time' | 'date' | 'email' | 'uri' | 'uuid' }
  | { kind: 'array'; item: T }
  | { kind: 'object'; name: string; fields: Map<string, Field> }
  | { kind: 'nullable'; inner: T }
  | { kind: 'any' };

export interface Field {
  type: T;
  optional: boolean;
}

const pascal = (s: string) =>
  s
    .replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' })[c]!)
    .split(/[^A-Za-z0-9]+|(?<=[a-z])(?=[A-Z])/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('') || 'Item';

export const typeName = (s: string) => {
  const p = pascal(s);
  return /^\d/.test(p) ? `T${p}` : p;
};

/** naive singular for array element names: users → User, categories → Category, kitaplar → Kitap */
const singular = (s: string) =>
  s.replace(/ies$/i, 'y').replace(/(ss)$/i, '$1').replace(/(?<!s)s$/i, '').replace(/(ler|lar)$/i, '') || s;

function stringFormat(s: string): Extract<T, { kind: 'string' }>['format'] {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return 'date-time';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'date';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return 'uuid';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return 'email';
  if (/^https?:\/\//.test(s)) return 'uri';
  return undefined;
}

export function infer(v: unknown, name = 'Root'): T {
  if (v === null) return { kind: 'null' };
  if (typeof v === 'boolean') return { kind: 'bool' };
  if (typeof v === 'number') return Number.isInteger(v) ? { kind: 'int' } : { kind: 'float' };
  if (typeof v === 'string') return { kind: 'string', format: stringFormat(v) };
  if (Array.isArray(v)) {
    const item = v.map((x) => infer(x, singular(name))).reduce<T | null>((a, b) => (a ? merge(a, b) : b), null);
    return { kind: 'array', item: item ?? { kind: 'any' } };
  }
  const fields = new Map<string, Field>();
  for (const [k, val] of Object.entries(v as object)) fields.set(k, { type: infer(val, k), optional: false });
  return { kind: 'object', name: typeName(name), fields };
}

const unwrap = (t: T): [T, boolean] => (t.kind === 'nullable' ? [t.inner, true] : [t, false]);

export function merge(a: T, b: T): T {
  if (a.kind === 'null' && b.kind === 'null') return a;
  if (a.kind === 'null') return b.kind === 'nullable' ? b : { kind: 'nullable', inner: b };
  if (b.kind === 'null') return merge(b, a);
  const [ai, an] = unwrap(a);
  const [bi, bn] = unwrap(b);
  const wrap = (t: T): T => (an || bn ? { kind: 'nullable', inner: t } : t);
  if (ai.kind === bi.kind) {
    if (ai.kind === 'string' && bi.kind === 'string') return wrap(ai.format === bi.format ? ai : { kind: 'string' });
    if (ai.kind === 'array' && bi.kind === 'array') return wrap({ kind: 'array', item: merge(ai.item, bi.item) });
    if (ai.kind === 'object' && bi.kind === 'object') {
      const fields = new Map<string, Field>();
      for (const k of new Set([...ai.fields.keys(), ...bi.fields.keys()])) {
        const fa = ai.fields.get(k);
        const fb = bi.fields.get(k);
        fields.set(k, fa && fb ? { type: merge(fa.type, fb.type), optional: fa.optional || fb.optional } : { ...(fa ?? fb)!, optional: true });
      }
      return wrap({ kind: 'object', name: ai.name, fields });
    }
    return wrap(ai);
  }
  if ((ai.kind === 'int' && bi.kind === 'float') || (ai.kind === 'float' && bi.kind === 'int')) return wrap({ kind: 'float' });
  return wrap({ kind: 'any' });
}

/** All named object types, depth-first, with unique names. */
function collect(root: T): Extract<T, { kind: 'object' }>[] {
  const out: Extract<T, { kind: 'object' }>[] = [];
  const used = new Set<string>();
  const walk = (t: T) => {
    if (t.kind === 'nullable') return walk(t.inner);
    if (t.kind === 'array') return walk(t.item);
    if (t.kind !== 'object') return;
    let n = t.name;
    for (let i = 2; used.has(n); i++) n = `${t.name}${i}`;
    used.add(n);
    t.name = n;
    out.push(t);
    for (const f of t.fields.values()) walk(f.type);
  };
  walk(root);
  return out;
}

/* ── Emitters ────────────────────────────────────────────── */

export type Target = 'ts' | 'zod' | 'go' | 'rust' | 'csharp' | 'python' | 'schema';

const isIdent = (k: string) => /^[A-Za-z_$][\w$]*$/.test(k);
const snake = (k: string) =>
  k
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'field';
const camelToPascal = (k: string) => typeName(k);

function ts(t: T): string {
  switch (t.kind) {
    case 'null':
      return 'null';
    case 'bool':
      return 'boolean';
    case 'int':
    case 'float':
      return 'number';
    case 'string':
      return 'string';
    case 'any':
      return 'unknown';
    case 'array': {
      const inner = ts(t.item);
      return /[|]/.test(inner) ? `(${inner})[]` : `${inner}[]`;
    }
    case 'object':
      return t.name;
    case 'nullable':
      return `${ts(t.inner)} | null`;
  }
}

function zod(t: T): string {
  switch (t.kind) {
    case 'null':
      return 'z.null()';
    case 'bool':
      return 'z.boolean()';
    case 'int':
      return 'z.number().int()';
    case 'float':
      return 'z.number()';
    case 'string':
      return t.format === 'email' ? 'z.string().email()' : t.format === 'uri' ? 'z.string().url()' : t.format === 'uuid' ? 'z.string().uuid()' : t.format === 'date-time' ? 'z.string().datetime()' : 'z.string()';
    case 'any':
      return 'z.unknown()';
    case 'array':
      return `z.array(${zod(t.item)})`;
    case 'object':
      return `${t.name}Schema`;
    case 'nullable':
      return `${zod(t.inner)}.nullable()`;
  }
}

function go(t: T): string {
  switch (t.kind) {
    case 'null':
    case 'any':
      return 'any';
    case 'bool':
      return 'bool';
    case 'int':
      return 'int64';
    case 'float':
      return 'float64';
    case 'string':
      return t.format === 'date-time' ? 'time.Time' : 'string';
    case 'array':
      return `[]${go(t.item)}`;
    case 'object':
      return t.name;
    case 'nullable':
      return t.inner.kind === 'array' || t.inner.kind === 'any' ? go(t.inner) : `*${go(t.inner)}`;
  }
}

function rust(t: T): string {
  switch (t.kind) {
    case 'null':
    case 'any':
      return 'serde_json::Value';
    case 'bool':
      return 'bool';
    case 'int':
      return 'i64';
    case 'float':
      return 'f64';
    case 'string':
      return 'String';
    case 'array':
      return `Vec<${rust(t.item)}>`;
    case 'object':
      return t.name;
    case 'nullable':
      return `Option<${rust(t.inner)}>`;
  }
}

function cs(t: T): string {
  switch (t.kind) {
    case 'null':
    case 'any':
      return 'object?';
    case 'bool':
      return 'bool';
    case 'int':
      return 'long';
    case 'float':
      return 'double';
    case 'string':
      return t.format === 'date-time' ? 'DateTime' : t.format === 'uuid' ? 'Guid' : 'string';
    case 'array':
      return `List<${cs(t.item)}>`;
    case 'object':
      return t.name;
    case 'nullable':
      return cs(t.inner).endsWith('?') ? cs(t.inner) : `${cs(t.inner)}?`;
  }
}

function py(t: T): string {
  switch (t.kind) {
    case 'null':
      return 'None';
    case 'any':
      return 'Any';
    case 'bool':
      return 'bool';
    case 'int':
      return 'int';
    case 'float':
      return 'float';
    case 'string':
      return 'str';
    case 'array':
      return `list[${py(t.item)}]`;
    case 'object':
      return t.name;
    case 'nullable':
      return `${py(t.inner)} | None`;
  }
}

function schema(t: T): Record<string, unknown> {
  switch (t.kind) {
    case 'null':
      return { type: 'null' };
    case 'bool':
      return { type: 'boolean' };
    case 'int':
      return { type: 'integer' };
    case 'float':
      return { type: 'number' };
    case 'string':
      return t.format ? { type: 'string', format: t.format } : { type: 'string' };
    case 'any':
      return {};
    case 'array':
      return { type: 'array', items: schema(t.item) };
    case 'nullable':
      return { anyOf: [schema(t.inner), { type: 'null' }] };
    case 'object':
      return {
        type: 'object',
        properties: Object.fromEntries([...t.fields].map(([k, f]) => [k, schema(f.type)])),
        required: [...t.fields].filter(([, f]) => !f.optional).map(([k]) => k),
      };
  }
}

export function generate(json: unknown, target: Target, rootName = 'Root'): string {
  const root = infer(json, rootName);
  const objects = collect(root);
  const rootRef = root.kind === 'object' ? null : root;

  switch (target) {
    case 'ts': {
      const decls = objects.map(
        (o) =>
          `export interface ${o.name} {\n${[...o.fields]
            .map(([k, f]) => `  ${isIdent(k) ? k : JSON.stringify(k)}${f.optional ? '?' : ''}: ${ts(f.type)};`)
            .join('\n')}\n}`,
      );
      if (rootRef) decls.unshift(`export type ${typeName(rootName)} = ${ts(rootRef)};`);
      return decls.join('\n\n');
    }
    case 'zod': {
      // dependencies first so each schema is defined before use
      const decls = [...objects].reverse().map(
        (o) =>
          `export const ${o.name}Schema = z.object({\n${[...o.fields]
            .map(([k, f]) => `  ${isIdent(k) ? k : JSON.stringify(k)}: ${zod(f.type)}${f.optional ? '.optional()' : ''},`)
            .join('\n')}\n});\nexport type ${o.name} = z.infer<typeof ${o.name}Schema>;`,
      );
      if (rootRef) decls.push(`export const ${typeName(rootName)}Schema = ${zod(rootRef)};`);
      return [`import { z } from 'zod';`, ...decls].join('\n\n');
    }
    case 'go': {
      const needsTime = objects.some((o) => [...o.fields.values()].some((f) => go(f.type).includes('time.Time')));
      const decls = objects.map(
        (o) =>
          `type ${o.name} struct {\n${[...o.fields]
            .map(([k, f]) => `\t${camelToPascal(k)} ${go(f.optional && !go(f.type).startsWith('*') && !go(f.type).startsWith('[]') ? { kind: 'nullable', inner: f.type } : f.type)} \`json:"${k}${f.optional ? ',omitempty' : ''}"\``)
            .join('\n')}\n}`,
      );
      if (rootRef) decls.unshift(`type ${typeName(rootName)} ${go(rootRef)}`);
      return [needsTime ? 'import "time"' : '', ...decls].filter(Boolean).join('\n\n');
    }
    case 'rust': {
      const decls = objects.map(
        (o) =>
          `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${o.name} {\n${[...o.fields]
            .map(([k, f]) => {
              const name = snake(k);
              const ty = f.optional && f.type.kind !== 'nullable' ? `Option<${rust(f.type)}>` : rust(f.type);
              const attrs = [
                name !== k ? `#[serde(rename = "${k}")]` : '',
                f.optional ? '#[serde(default, skip_serializing_if = "Option::is_none")]' : '',
              ].filter(Boolean);
              return `${attrs.map((a) => `    ${a}\n`).join('')}    pub ${name === 'type' ? 'r#type' : name}: ${ty},`;
            })
            .join('\n')}\n}`,
      );
      if (rootRef) decls.unshift(`pub type ${typeName(rootName)} = ${rust(rootRef)};`);
      return ['use serde::{Deserialize, Serialize};', ...decls].join('\n\n');
    }
    case 'csharp': {
      const decls = objects.map(
        (o) =>
          `public class ${o.name}\n{\n${[...o.fields]
            .map(([k, f]) => {
              let ty = cs(f.type);
              if (f.optional && !ty.endsWith('?')) ty += '?';
              return `    [JsonPropertyName("${k}")]\n    public ${ty} ${camelToPascal(k)} { get; set; }${ty === 'string' ? ' = "";' : ty.startsWith('List<') ? ' = new();' : ''}`;
            })
            .join('\n\n')}\n}`,
      );
      return ['using System.Text.Json.Serialization;', ...decls].join('\n\n');
    }
    case 'python': {
      const decls = [...objects].reverse().map((o) => {
        const fields = [...o.fields].sort(([, a], [, b]) => Number(a.optional) - Number(b.optional));
        return `@dataclass\nclass ${o.name}:\n${fields
          .map(([k, f]) => `    ${snake(k)}: ${py(f.type)}${f.optional ? (py(f.type).endsWith('None') ? ' = None' : ' | None = None') : ''}`)
          .join('\n') || '    pass'}`;
      });
      if (rootRef) decls.push(`${typeName(rootName)} = ${py(rootRef)}`);
      const header = 'from __future__ import annotations\n\nfrom dataclasses import dataclass\nfrom typing import Any';
      return [header, ...decls].join('\n\n\n');
    }
    case 'schema':
      return JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: typeName(rootName), ...schema(root) }, null, 2);
  }
}
