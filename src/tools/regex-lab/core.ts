export interface Match {
  index: number;
  end: number;
  text: string;
  groups: (string | undefined)[];
  named: Record<string, string | undefined>;
}

export function runRegex(pattern: string, flags: string, text: string, limit = 5000): { matches: Match[]; error: string | null } {
  if (!pattern) return { matches: [], error: null };
  let re: RegExp;
  try {
    re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
  } catch (e) {
    return { matches: [], error: (e as Error).message };
  }
  const matches: Match[] = [];
  for (const m of text.matchAll(re)) {
    matches.push({ index: m.index!, end: m.index! + m[0].length, text: m[0], groups: m.slice(1), named: { ...(m.groups ?? {}) } });
    if (matches.length >= limit) break;
  }
  return { matches: flags.includes('g') ? matches : matches.slice(0, 1), error: null };
}

export interface Token {
  src: string;
  tr: string;
  en: string;
}

const ESC: Record<string, [string, string]> = {
  d: ['rakam (0-9)', 'digit (0-9)'],
  D: ['rakam olmayan', 'non-digit'],
  w: ['harf, rakam veya _', 'word character'],
  W: ['kelime karakteri olmayan', 'non-word character'],
  s: ['boşluk karakteri', 'whitespace'],
  S: ['boşluk olmayan', 'non-whitespace'],
  b: ['kelime sınırı', 'word boundary'],
  B: ['kelime sınırı olmayan yer', 'non-word boundary'],
  n: ['satır sonu', 'newline'],
  t: ['sekme', 'tab'],
  r: ['satır başı (CR)', 'carriage return'],
};

function quant(q: string): [string, string] {
  if (q.startsWith('*')) return ['0 veya daha fazla', 'zero or more'];
  if (q.startsWith('+')) return ['1 veya daha fazla', 'one or more'];
  if (q.startsWith('?')) return ['isteğe bağlı', 'optional'];
  const m = /^\{(\d+)(,(\d*))?\}/.exec(q)!;
  if (!m[2]) return [`tam ${m[1]} kez`, `exactly ${m[1]} times`];
  if (!m[3]) return [`en az ${m[1]} kez`, `at least ${m[1]} times`];
  return [`${m[1]}–${m[3]} kez`, `${m[1]}–${m[3]} times`];
}

/** Rough left-to-right explanation of a pattern's tokens (not a full parser, but covers the common cases). */
export function explain(pattern: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  const push = (src: string, tr: string, en: string) => out.push({ src, tr, en });
  while (i < pattern.length) {
    const c = pattern[i];
    let src = '';
    let tr = '';
    let en = '';
    if (c === '\\') {
      const n = pattern[i + 1] ?? '';
      src = c + n;
      if (ESC[n]) [tr, en] = ESC[n];
      else if (/\d/.test(n)) [tr, en] = [`${n}. grubun tekrarı`, `backreference to group ${n}`];
      else if (n === 'u' || n === 'x') {
        const len = n === 'u' ? (pattern[i + 2] === '{' ? pattern.indexOf('}', i) - i - 1 : 4) : 2;
        src = pattern.slice(i, i + 2 + len);
        [tr, en] = [`kod noktası ${src}`, `code point ${src}`];
      } else [tr, en] = [`"${n}" karakterinin kendisi`, `literal "${n}"`];
      i += src.length;
    } else if (c === '[') {
      let j = i + 1;
      while (j < pattern.length && pattern[j] !== ']') j += pattern[j] === '\\' ? 2 : 1;
      src = pattern.slice(i, j + 1);
      const neg = src[1] === '^';
      [tr, en] = neg ? [`${src} dışındaki herhangi bir karakter`, `any character not in ${src}`] : [`şunlardan biri: ${src}`, `one of ${src}`];
      i = j + 1;
    } else if (c === '(') {
      const m = /^\(\?(<([A-Za-z_]\w*)>|:|=|!|<=|<!)?/.exec(pattern.slice(i))!;
      src = m[0];
      if (m[2]) [tr, en] = [`"${m[2]}" adlı grup başlangıcı`, `start of named group "${m[2]}"`];
      else if (m[1] === ':') [tr, en] = ['yakalamayan grup', 'non-capturing group'];
      else if (m[1] === '=') [tr, en] = ['ileriye bakış: ardından gelmeli', 'lookahead: must be followed by'];
      else if (m[1] === '!') [tr, en] = ['ileriye bakış: ardından gelmemeli', 'negative lookahead'];
      else if (m[1] === '<=') [tr, en] = ['geriye bakış: önünde olmalı', 'lookbehind: must be preceded by'];
      else if (m[1] === '<!') [tr, en] = ['geriye bakış: önünde olmamalı', 'negative lookbehind'];
      else [tr, en] = ['yakalayan grup başlangıcı', 'start of capturing group'];
      i += src.length;
    } else if (c === ')') {
      src = c;
      [tr, en] = ['grup sonu', 'end of group'];
      i++;
    } else if (c === '^') {
      src = c;
      [tr, en] = ['satır/metin başı', 'start of line/input'];
      i++;
    } else if (c === '$') {
      src = c;
      [tr, en] = ['satır/metin sonu', 'end of line/input'];
      i++;
    } else if (c === '.') {
      src = c;
      [tr, en] = ['herhangi bir karakter', 'any character'];
      i++;
    } else if (c === '|') {
      src = c;
      [tr, en] = ['veya', 'or'];
      i++;
    } else {
      // run of literal characters
      let j = i;
      while (j < pattern.length && !/[\\[\]().^$|*+?{}]/.test(pattern[j])) j++;
      src = pattern.slice(i, Math.max(j, i + 1));
      [tr, en] = [`"${src}" metni`, `literal "${src}"`];
      i += src.length;
    }
    // attach a following quantifier to the token
    const q = /^(\*|\+|\?|\{\d+(,\d*)?\})\??/.exec(pattern.slice(i));
    if (q) {
      const [qt, qe] = quant(q[0]);
      const lazy = q[0].endsWith('?') && q[0].length > 1 ? ['(tembel)', '(lazy)'] : ['', ''];
      src += q[0];
      tr = `${tr}, ${qt} ${lazy[0]}`.trim();
      en = `${en}, ${qe} ${lazy[1]}`.trim();
      i += q[0].length;
    }
    push(src, tr, en);
  }
  return out;
}

export interface Preset {
  id: string;
  name: { tr: string; en: string };
  pattern: string;
  flags: string;
  sample: string;
}

export const PRESETS: Preset[] = [
  { id: 'email', name: { tr: 'E-posta', en: 'Email' }, pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi', sample: 'iletisim: ayse@ornek.com, destek@test.com.tr' },
  { id: 'trphone', name: { tr: 'TR cep telefonu', en: 'TR mobile' }, pattern: '(?:\\+90|0)?\\s?5\\d{2}\\s?\\d{3}\\s?\\d{2}\\s?\\d{2}', flags: 'g', sample: 'Ara: 0532 123 45 67 veya +905551112233' },
  { id: 'iban', name: { tr: 'TR IBAN', en: 'TR IBAN' }, pattern: 'TR\\d{2}(?:\\s?\\d{4}){5}\\s?\\d{2}', flags: 'g', sample: 'IBAN: TR33 0006 1005 1978 6457 8413 26' },
  { id: 'tckn', name: { tr: 'TC kimlik no', en: 'Turkish ID' }, pattern: '\\b[1-9]\\d{10}\\b', flags: 'g', sample: 'TCKN 10000000146 kayıtlı' },
  { id: 'plate', name: { tr: 'Araç plakası', en: 'Licence plate' }, pattern: '\\b(0[1-9]|[1-7]\\d|8[01])\\s?[A-Z]{1,3}\\s?\\d{2,4}\\b', flags: 'g', sample: 'Araç: 34 ABC 123, 06 A 1234' },
  { id: 'date', name: { tr: 'Tarih (gg.aa.yyyy)', en: 'Date (dd.mm.yyyy)' }, pattern: '(?<gun>0?[1-9]|[12]\\d|3[01])[./-](?<ay>0?[1-9]|1[0-2])[./-](?<yil>\\d{4})', flags: 'g', sample: 'Teslim 05.01.2027, iade 31/12/2026' },
  { id: 'url', name: { tr: 'URL', en: 'URL' }, pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', flags: 'gi', sample: 'Bkz. https://ornek.com/yol?q=1 ve http://test.com' },
  { id: 'ipv4', name: { tr: 'IPv4', en: 'IPv4' }, pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', flags: 'g', sample: 'Sunucu 192.168.1.20, ağ geçidi 10.0.0.1' },
  { id: 'hex', name: { tr: 'Hex renk', en: 'Hex color' }, pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b', flags: 'g', sample: 'color: #c8f03c; border: #333' },
  { id: 'words', name: { tr: 'Türkçe kelimeler', en: 'Turkish words' }, pattern: '[a-zA-ZçğıöşüÇĞİÖŞÜ]+', flags: 'g', sample: 'Işık ve gölge, çiçek ile böcek.' },
];
