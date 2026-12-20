export type CaseKind =
  | 'lower'
  | 'upper'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'constant'
  | 'kebab'
  | 'dot'
  | 'slug';

const TR_ASCII: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' };

export const asciiFold = (s: string) =>
  s
    .replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => TR_ASCII[c])
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

/** Split "fooBar_baz-qux HTTPServer" into ["foo","Bar","baz","qux","HTTP","Server"]. */
export function splitWords(s: string): string[] {
  return s
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function convertCase(s: string, kind: CaseKind, lang = 'tr'): string {
  const lo = (x: string) => x.toLocaleLowerCase(lang);
  const up = (x: string) => x.toLocaleUpperCase(lang);
  const cap = (w: string) => up(w.charAt(0)) + lo(w.slice(1));
  switch (kind) {
    case 'lower':
      return lo(s);
    case 'upper':
      return up(s);
    case 'title':
      return s.replace(/\p{L}[\p{L}\p{N}'’]*/gu, cap);
    case 'sentence':
      return lo(s).replace(/(^\s*|[.!?…]\s+)(\p{L})/gu, (_, p, c) => p + up(c));
    default:
      break;
  }
  // identifier-style cases are line-by-line so lists convert in bulk
  return s
    .split('\n')
    .map((line) => {
      const words = splitWords(kind === 'slug' ? asciiFold(line) : line);
      if (!words.length) return '';
      switch (kind) {
        case 'camel':
          return lo(words[0]) + words.slice(1).map(cap).join('');
        case 'pascal':
          return words.map(cap).join('');
        case 'snake':
          return words.map(lo).join('_');
        case 'constant':
          return words.map(up).join('_');
        case 'kebab':
          return words.map(lo).join('-');
        case 'dot':
          return words.map(lo).join('.');
        case 'slug':
          return words.map((w) => w.toLowerCase()).join('-');
      }
      return line;
    })
    .join('\n');
}
