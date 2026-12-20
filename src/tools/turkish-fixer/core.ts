/**
 * Key-for-key map from a US-QWERTY layout to Turkish-Q: what you meant to type when the
 * keyboard was set to English. "Bug{n hava g[zel" → "Bugün hava güzel".
 */
const US_TO_TRQ: Record<string, string> = {
  '[': 'ğ',
  ']': 'ü',
  ';': 'ş',
  "'": 'i',
  ',': 'ö',
  '.': 'ç',
  '/': '.',
  i: 'ı',
  '{': 'Ğ',
  '}': 'Ü',
  ':': 'Ş',
  '"': 'İ',
  '<': 'Ö',
  '>': 'Ç',
  '?': ':',
  '\\': ',',
  '|': ';',
  '`': '"',
  '@': "'",
  '#': '^',
  $: '+',
  '^': '&',
  '&': '/',
  '*': '(',
  '(': ')',
  ')': '=',
  '-': '*',
  _: '?',
  '=': '-',
  '+': '_',
};

const TRQ_TO_US: Record<string, string> = Object.fromEntries(Object.entries(US_TO_TRQ).map(([k, v]) => [v, k]));
// on Turkish-Q, the key that shows "ı" is US "i"; uppercase I is the same key
TRQ_TO_US['I'] = 'I';

export function usToTurkish(s: string): string {
  return [...s].map((c) => US_TO_TRQ[c] ?? c).join('');
}

export function turkishToUs(s: string): string {
  return [...s].map((c) => TRQ_TO_US[c] ?? c).join('');
}

/** Typed with the layout set to Turkish while meaning English: "şhttpsŞ" style. */
export function looksLikeWrongLayout(s: string): boolean {
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length < 2) return false;
  // punctuation used inside words where Turkish letters belong: g[zel, bug{n, ;ehir
  const inside = words.filter((w) => /\p{L}[[\];',.{}:"<>]\p{L}|^[[\];{}:"<>]\p{L}{2,}/u.test(w)).length;
  return inside / words.length >= 0.3;
}

const TR_ASCII: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U', â: 'a', î: 'i', û: 'u', Â: 'A', Î: 'I', Û: 'U' };

export const asciify = (s: string) => s.replace(/[çğıöşüÇĞİÖŞÜâîûÂÎÛ]/g, (c) => TR_ASCII[c]);

/** UTF-8 bytes that were decoded as Windows-1252/Latin-1: "TÃ¼rkÃ§e" → "Türkçe". */
export function fixUtf8AsLatin1(s: string): string {
  const cp1252: Record<string, number> = {
    '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a,
    '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
    '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
  };
  const bytes: number[] = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x100) bytes.push(cp);
    else if (ch in cp1252) bytes.push(cp1252[ch]);
    else return s; // not a pure mojibake string; leave untouched
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return s;
  }
}

/** Windows-1254 (Turkish) bytes read as Windows-1252/Latin-1: "Ýstanbul'da þiþ" → "İstanbul'da şiş". */
const CP1254_FIX: Record<string, string> = { Ý: 'İ', ý: 'ı', Þ: 'Ş', þ: 'ş', Ð: 'Ğ', ð: 'ğ' };
export const fixCp1254 = (s: string) => s.replace(/[ÝýÞþÐð]/g, (c) => CP1254_FIX[c]);

export type EncodingIssue = 'utf8-as-latin1' | 'cp1254-as-latin1' | null;

export function detectEncodingIssue(s: string): EncodingIssue {
  if (/Ã[\u0080-¿]|Ä[±°Ÿž]|Å[Ÿž]/.test(s)) return 'utf8-as-latin1';
  if (/[ÝýÞþÐð]/.test(s) && !/[ışğİŞĞ]/.test(s)) return 'cp1254-as-latin1';
  return null;
}

export function fixEncoding(s: string): string {
  const issue = detectEncodingIssue(s);
  if (issue === 'utf8-as-latin1') {
    // fix line by line so one clean line doesn't block the rest
    return s
      .split('\n')
      .map((l) => fixUtf8AsLatin1(l))
      .join('\n');
  }
  if (issue === 'cp1254-as-latin1') return fixCp1254(s);
  return s;
}

/** Decode raw file bytes, trying UTF-8 first and falling back to Windows-1254 (old Turkish .srt/.txt files). */
export function decodeBytes(buf: ArrayBuffer): { text: string; encoding: 'utf-8' | 'windows-1254' } {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(buf), encoding: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1254').decode(buf), encoding: 'windows-1254' };
  }
}
