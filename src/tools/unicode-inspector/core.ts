export type Flag = 'invisible' | 'bidi' | 'space' | 'homoglyph' | 'control' | 'combining';

/** Names for the characters people actually need to identify; others get a category. */
const NAMED: Record<number, string> = {
  0x0009: 'CHARACTER TABULATION',
  0x000a: 'LINE FEED',
  0x000d: 'CARRIAGE RETURN',
  0x0020: 'SPACE',
  0x00a0: 'NO-BREAK SPACE',
  0x00ad: 'SOFT HYPHEN',
  0x034f: 'COMBINING GRAPHEME JOINER',
  0x061c: 'ARABIC LETTER MARK',
  0x115f: 'HANGUL CHOSEONG FILLER',
  0x1160: 'HANGUL JUNGSEONG FILLER',
  0x180e: 'MONGOLIAN VOWEL SEPARATOR',
  0x2000: 'EN QUAD',
  0x2001: 'EM QUAD',
  0x2002: 'EN SPACE',
  0x2003: 'EM SPACE',
  0x2004: 'THREE-PER-EM SPACE',
  0x2005: 'FOUR-PER-EM SPACE',
  0x2006: 'SIX-PER-EM SPACE',
  0x2007: 'FIGURE SPACE',
  0x2008: 'PUNCTUATION SPACE',
  0x2009: 'THIN SPACE',
  0x200a: 'HAIR SPACE',
  0x200b: 'ZERO WIDTH SPACE',
  0x200c: 'ZERO WIDTH NON-JOINER',
  0x200d: 'ZERO WIDTH JOINER',
  0x200e: 'LEFT-TO-RIGHT MARK',
  0x200f: 'RIGHT-TO-LEFT MARK',
  0x2028: 'LINE SEPARATOR',
  0x2029: 'PARAGRAPH SEPARATOR',
  0x202a: 'LEFT-TO-RIGHT EMBEDDING',
  0x202b: 'RIGHT-TO-LEFT EMBEDDING',
  0x202c: 'POP DIRECTIONAL FORMATTING',
  0x202d: 'LEFT-TO-RIGHT OVERRIDE',
  0x202e: 'RIGHT-TO-LEFT OVERRIDE',
  0x202f: 'NARROW NO-BREAK SPACE',
  0x205f: 'MEDIUM MATHEMATICAL SPACE',
  0x2060: 'WORD JOINER',
  0x2061: 'FUNCTION APPLICATION',
  0x2062: 'INVISIBLE TIMES',
  0x2063: 'INVISIBLE SEPARATOR',
  0x2064: 'INVISIBLE PLUS',
  0x2066: 'LEFT-TO-RIGHT ISOLATE',
  0x2067: 'RIGHT-TO-LEFT ISOLATE',
  0x2068: 'FIRST STRONG ISOLATE',
  0x2069: 'POP DIRECTIONAL ISOLATE',
  0x3000: 'IDEOGRAPHIC SPACE',
  0x3164: 'HANGUL FILLER',
  0xfeff: 'ZERO WIDTH NO-BREAK SPACE (BOM)',
  0x0131: 'LATIN SMALL LETTER DOTLESS I',
  0x0130: 'LATIN CAPITAL LETTER I WITH DOT ABOVE',
};

/** Common Cyrillic/Greek look-alikes of Latin letters → the Latin letter they imitate. */
export const HOMOGLYPHS: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ԛ: 'q', ԝ: 'w', һ: 'h', ӏ: 'l',
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y', І: 'I', Ј: 'J', Ѕ: 'S',
  ο: 'o', α: 'a', ν: 'v', ι: 'i', κ: 'k', ρ: 'p', τ: 't', υ: 'u', χ: 'x',
  Α: 'A', Β: 'B', Ε: 'E', Ζ: 'Z', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Υ: 'Y', Χ: 'X',
};

const BIDI = /[؜‎‏‪-‮⁦-⁩]/;
const INVISIBLE = /[­͏ᅟᅠ᠎​-‍⁠-⁤ㅤ﻿]/;
const ODD_SPACE = /[  -   　]/;

export interface CharInfo {
  ch: string;
  cp: number;
  hex: string;
  name: string;
  flags: Flag[];
  utf8: string;
}

function category(c: string): string {
  if (/\p{Lu}/u.test(c)) return 'Uppercase letter';
  if (/\p{Ll}/u.test(c)) return 'Lowercase letter';
  if (/\p{L}/u.test(c)) return 'Letter';
  if (/\p{Nd}/u.test(c)) return 'Digit';
  if (/\p{N}/u.test(c)) return 'Number';
  if (/\p{M}/u.test(c)) return 'Combining mark';
  if (/\p{P}/u.test(c)) return 'Punctuation';
  if (/\p{Extended_Pictographic}/u.test(c)) return 'Emoji / pictograph';
  if (/\p{S}/u.test(c)) return 'Symbol';
  if (/\p{Z}/u.test(c)) return 'Separator';
  if (/\p{Cc}/u.test(c)) return 'Control';
  if (/\p{Cf}/u.test(c)) return 'Format';
  return 'Other';
}

const script = (c: string) =>
  /\p{Script=Cyrillic}/u.test(c) ? 'Cyrillic' : /\p{Script=Greek}/u.test(c) ? 'Greek' : /\p{Script=Latin}/u.test(c) ? 'Latin' : null;

export function inspect(text: string): CharInfo[] {
  const enc = new TextEncoder();
  // a homoglyph only matters inside a word that is otherwise Latin
  const latinWordChars = new Set<number>();
  for (const m of text.matchAll(/[\p{L}\p{M}]+/gu)) {
    const scripts = new Set([...m[0]].map(script).filter(Boolean));
    if (scripts.has('Latin') && scripts.size > 1) for (let i = 0; i < m[0].length; i++) latinWordChars.add(m.index! + i);
  }
  const out: CharInfo[] = [];
  let i = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const flags: Flag[] = [];
    if (BIDI.test(ch)) flags.push('bidi');
    if (INVISIBLE.test(ch)) flags.push('invisible');
    if (ODD_SPACE.test(ch)) flags.push('space');
    if (/\p{Cc}/u.test(ch) && !'\n\r\t'.includes(ch)) flags.push('control');
    if (/\p{M}/u.test(ch)) flags.push('combining');
    if (HOMOGLYPHS[ch] && latinWordChars.has(i)) flags.push('homoglyph');
    out.push({
      ch,
      cp,
      hex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
      name: NAMED[cp] ?? (HOMOGLYPHS[ch] ? `${script(ch)} letter (looks like "${HOMOGLYPHS[ch]}")` : category(ch)),
      flags,
      utf8: [...enc.encode(ch)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' '),
    });
    i += ch.length;
  }
  return out;
}

export function sanitize(text: string, opts: { invisible: boolean; bidi: boolean; spaces: boolean; homoglyphs: boolean }): string {
  let s = text;
  if (opts.invisible) s = s.replace(new RegExp(INVISIBLE.source, 'g'), '');
  if (opts.bidi) s = s.replace(new RegExp(BIDI.source, 'g'), '');
  if (opts.spaces) s = s.replace(new RegExp(ODD_SPACE.source, 'g'), ' ');
  if (opts.homoglyphs) {
    const flagged = new Set(
      inspect(s)
        .map((c, idx) => (c.flags.includes('homoglyph') ? idx : -1))
        .filter((x) => x >= 0),
    );
    s = [...s].map((c, idx) => (flagged.has(idx) ? HOMOGLYPHS[c] : c)).join('');
  }
  return s;
}
