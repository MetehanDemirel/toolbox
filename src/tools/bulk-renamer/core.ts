export interface FileRef {
  name: string;
  path: string;
  modified?: number;
  size?: number;
}

export interface Rule {
  template: string;
  find: string;
  replace: string;
  regex: boolean;
  caseMode: 'keep' | 'lower' | 'upper' | 'title' | 'slug';
  start: number;
  step: number;
  ext: string;
}

const TR_ASCII: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', İ: 'I', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', Ö: 'O', Ş: 'S', Ü: 'U' };

export function splitName(n: string): [string, string] {
  const i = n.lastIndexOf('.');
  return i > 0 ? [n.slice(0, i), n.slice(i + 1)] : [n, ''];
}

function applyCase(s: string, mode: Rule['caseMode']) {
  switch (mode) {
    case 'lower': return s.toLocaleLowerCase('tr-TR');
    case 'upper': return s.toLocaleUpperCase('tr-TR');
    case 'title': return s.toLocaleLowerCase('tr-TR').replace(/(^|[\s_-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('tr-TR'));
    case 'slug':
      return s
        .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => TR_ASCII[c])
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    default: return s;
  }
}

const pad = (n: number, w: number) => String(n).padStart(w, '0');
const dateStr = (ms?: number) => {
  const d = ms ? new Date(ms) : new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
};

/** Compute the new name for each file; illegal characters are replaced so results are always valid. */
export function plan(files: FileRef[], r: Rule): string[] {
  let re: RegExp | null = null;
  if (r.find) {
    try {
      re = r.regex ? new RegExp(r.find, 'gu') : new RegExp(r.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gu');
    } catch {
      re = null;
    }
  }
  return files.map((f, i) => {
    const [stem, ext] = splitName(f.name);
    const n = r.start + i * r.step;
    let s = (r.template || '{name}')
      .replace(/\{name\}/g, stem)
      .replace(/\{n(?::(\d+))?\}/g, (_, w?: string) => pad(n, w ? Number(w) : 0))
      .replace(/\{date\}/g, dateStr(f.modified))
      .replace(/\{today\}/g, dateStr());
    if (re) s = s.replace(re, r.replace);
    s = applyCase(s, r.caseMode);
    s = s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
    const newExt = r.ext.trim() ? r.ext.trim().replace(/^\./, '') : ext;
    return newExt ? `${s}.${r.caseMode === 'lower' || r.caseMode === 'slug' ? newExt.toLowerCase() : newExt}` : s;
  });
}

/** Indexes of planned names that collide with each other (case-insensitive, as on Windows). */
export function conflicts(names: string[]): Set<number> {
  const seen = new Map<string, number[]>();
  names.forEach((n, i) => seen.set(n.toLowerCase(), [...(seen.get(n.toLowerCase()) ?? []), i]));
  return new Set([...seen.values()].filter((v) => v.length > 1).flat());
}
