export type LineOp =
  | 'sortAsc'
  | 'sortDesc'
  | 'sortNatural'
  | 'sortLength'
  | 'reverse'
  | 'shuffle'
  | 'unique'
  | 'uniqueCi'
  | 'trim'
  | 'removeEmpty'
  | 'number'
  | 'clean'
  | 'joinComma'
  | 'splitComma';

const lines = (s: string) => s.split(/\r?\n/);
const collator = new Intl.Collator('tr', { sensitivity: 'base' });
const natural = new Intl.Collator('tr', { numeric: true, sensitivity: 'base' });

/** Zero-width & bidi controls, BOM, soft hyphen. */
const INVISIBLE = /[​-‏‪-‮⁠-⁤⁦-⁩﻿­]/g;

export function cleanText(s: string): string {
  return s
    .replace(INVISIBLE, '')
    .replace(/[   ]/g, ' ')
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/ {2,}/g, ' ');
}

export function applyOp(text: string, op: LineOp, rand: () => number = Math.random): string {
  const ls = lines(text);
  switch (op) {
    case 'sortAsc':
      return [...ls].sort(collator.compare).join('\n');
    case 'sortDesc':
      return [...ls].sort((a, b) => collator.compare(b, a)).join('\n');
    case 'sortNatural':
      return [...ls].sort(natural.compare).join('\n');
    case 'sortLength':
      return [...ls].sort((a, b) => a.length - b.length || collator.compare(a, b)).join('\n');
    case 'reverse':
      return [...ls].reverse().join('\n');
    case 'shuffle': {
      const a = [...ls];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a.join('\n');
    }
    case 'unique':
      return [...new Set(ls)].join('\n');
    case 'uniqueCi': {
      const seen = new Set<string>();
      return ls.filter((l) => !seen.has(l.toLocaleLowerCase('tr')) && seen.add(l.toLocaleLowerCase('tr'))).join('\n');
    }
    case 'trim':
      return ls.map((l) => l.trim()).join('\n');
    case 'removeEmpty':
      return ls.filter((l) => l.trim()).join('\n');
    case 'number': {
      const w = String(ls.length).length;
      return ls.map((l, i) => `${String(i + 1).padStart(w, ' ')}. ${l}`).join('\n');
    }
    case 'clean':
      return cleanText(text);
    case 'joinComma':
      return ls.filter((l) => l.trim()).map((l) => l.trim()).join(', ');
    case 'splitComma':
      return text.split(/\s*[,;]\s*/).join('\n');
  }
}

export function wrapLines(text: string, prefix: string, suffix: string): string {
  return lines(text)
    .map((l) => prefix + l + suffix)
    .join('\n');
}

export function findReplace(
  text: string,
  find: string,
  replace: string,
  opts: { regex: boolean; caseSensitive: boolean },
): { text: string; count: number; error?: string } {
  if (!find) return { text, count: 0 };
  let re: RegExp;
  try {
    re = new RegExp(opts.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), opts.caseSensitive ? 'g' : 'gi');
  } catch (e) {
    return { text, count: 0, error: (e as Error).message };
  }
  const count = text.match(re)?.length ?? 0;
  const out = opts.regex ? text.replace(re, replace) : text.replace(re, () => replace);
  return { text: out, count };
}
