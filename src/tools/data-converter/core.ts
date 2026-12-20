import Papa from 'papaparse';
import YAML from 'yaml';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';

export type Format = 'json' | 'csv' | 'tsv' | 'yaml' | 'xml';

export function sniff(text: string): Format {
  const s = text.trim();
  if (/^[[{]/.test(s)) return 'json';
  if (s.startsWith('<')) return 'xml';
  const first = s.split('\n', 1)[0];
  if (first.includes('\t')) return 'tsv';
  if (/^[\w"' -]+:\s|^- /m.test(s) && !first.includes(',')) return 'yaml';
  return 'csv';
}

export function parse(text: string, from: Format): unknown {
  switch (from) {
    case 'json':
      return JSON.parse(text);
    case 'yaml':
      return YAML.parse(text);
    case 'xml':
      return new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@' }).parse(text);
    case 'csv':
    case 'tsv': {
      const r = Papa.parse<Record<string, unknown>>(text.trim(), {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        delimiter: from === 'tsv' ? '\t' : '',
      });
      if (r.errors.length && !r.data.length) throw new Error(r.errors[0].message);
      return r.data;
    }
  }
}

/** Flatten nested objects into dotted columns so they survive the trip to CSV. */
function flatten(obj: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix || 'value'] = Array.isArray(obj) ? JSON.stringify(obj) : obj;
  }
  return out;
}

function toRows(data: unknown): Record<string, unknown>[] {
  const arr = Array.isArray(data) ? data : data && typeof data === 'object' ? findArray(data) ?? [data] : [data];
  return arr.map((r) => flatten(r));
}

/** XML/YAML often wrap the record list one or two levels deep: {root: {item: [...]}} */
function findArray(o: object, depth = 0): unknown[] | null {
  if (depth > 3) return null;
  for (const v of Object.values(o)) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') {
      const f = findArray(v, depth + 1);
      if (f) return f;
    }
  }
  return null;
}

export function serialize(data: unknown, to: Format, indent = 2): string {
  switch (to) {
    case 'json':
      return JSON.stringify(data, null, indent);
    case 'yaml':
      return YAML.stringify(data, { indent });
    case 'xml': {
      const root = Array.isArray(data) ? { root: { item: data } } : { root: data };
      return new XMLBuilder({ format: true, indentBy: ' '.repeat(indent), ignoreAttributes: false, attributeNamePrefix: '@' }).build(root);
    }
    case 'csv':
    case 'tsv':
      return Papa.unparse(toRows(data), { delimiter: to === 'tsv' ? '\t' : ',' });
  }
}

export function convert(text: string, from: Format, to: Format): string {
  return serialize(parse(text, from), to);
}
