/* ── Turkish ─────────────────────────────────────────────── */

const TR_ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TR_TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const TR_SCALES = ['', 'bin', 'milyon', 'milyar', 'trilyon', 'katrilyon'];

function trTriplet(n: number): string[] {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  const w: string[] = [];
  if (h) w.push(h === 1 ? 'yüz' : `${TR_ONES[h]} yüz`);
  if (t) w.push(TR_TENS[t]);
  if (o) w.push(TR_ONES[o]);
  return w.join(' ').split(' ').filter(Boolean);
}

export function trWords(n: bigint): string {
  if (n === 0n) return 'sıfır';
  if (n < 0n) return `eksi ${trWords(-n)}`;
  const groups: number[] = [];
  for (let x = n; x > 0n; x /= 1000n) groups.push(Number(x % 1000n));
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    // "bin", not "bir bin"
    if (i === 1 && g === 1) words.push('bin');
    else words.push(...trTriplet(g), ...(TR_SCALES[i] ? [TR_SCALES[i]] : []));
  }
  return words.join(' ');
}

/* ── English ─────────────────────────────────────────────── */

const EN_ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];

function enTriplet(n: number, and: boolean): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${EN_ONES[h]} hundred`);
  if (r) {
    const rest = r < 20 ? EN_ONES[r] : EN_TENS[Math.floor(r / 10)] + (r % 10 ? `-${EN_ONES[r % 10]}` : '');
    parts.push(h && and ? `and ${rest}` : rest);
  }
  return parts.join(' ');
}

export function enWords(n: bigint, british = false): string {
  if (n === 0n) return 'zero';
  if (n < 0n) return `minus ${enWords(-n, british)}`;
  const groups: number[] = [];
  for (let x = n; x > 0n; x /= 1000n) groups.push(Number(x % 1000n));
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    words.push(enTriplet(groups[i], british) + (EN_SCALES[i] ? ` ${EN_SCALES[i]}` : ''));
  }
  return words.join(' ');
}

/* ── Amounts ─────────────────────────────────────────────── */

export type Currency = 'TRY' | 'USD' | 'EUR' | 'GBP' | 'none';

const CUR: Record<Exclude<Currency, 'none'>, { tr: [string, string]; en: [string, string, string, string] }> = {
  TRY: { tr: ['Türk lirası', 'kuruş'], en: ['Turkish lira', 'Turkish lira', 'kuruş', 'kuruş'] },
  USD: { tr: ['Amerikan doları', 'sent'], en: ['dollar', 'dollars', 'cent', 'cents'] },
  EUR: { tr: ['avro', 'sent'], en: ['euro', 'euros', 'cent', 'cents'] },
  GBP: { tr: ['İngiliz sterlini', 'peni'], en: ['pound', 'pounds', 'penny', 'pence'] },
};

/**
 * Strip currency marks and thousands separators, keeping one decimal mark:
 * "₺1.250,50" → "1250,50", "1,250.50" → "1250.50", "1.000.000" → "1000000".
 */
export function normalizeAmount(raw: string): string {
  const s = raw.trim().replace(/[\s ₺$€£]|TL|TRY/gi, '');
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    const dec = lastComma > lastDot ? ',' : '.';
    const thou = dec === ',' ? /\./g : /,/g;
    return s.replace(thou, '');
  }
  const sep = lastComma > -1 ? ',' : lastDot > -1 ? '.' : null;
  if (sep && s.split(sep).length > 2) return s.split(sep).join('');
  return s;
}

/** Split a decimal string into integer and 2-digit fraction without float rounding errors. */
export function splitAmount(raw: string): { int: bigint; frac: number; neg: boolean } | null {
  const m = /^(-)?(\d+)(?:[.,](\d+))?$/.exec(normalizeAmount(raw));
  if (!m) return null;
  const fracStr = (m[3] ?? '').padEnd(3, '0');
  let int = BigInt(m[2]);
  let frac = Number(fracStr.slice(0, 2));
  if (Number(fracStr[2]) >= 5) frac++;
  if (frac === 100) {
    int += 1n;
    frac = 0;
  }
  return { int, frac, neg: !!m[1] };
}

const capFirst = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);

export function amountTr(raw: string, cur: Currency): string {
  const a = splitAmount(raw);
  if (!a) return '';
  const sign = a.neg ? 'eksi ' : '';
  if (cur === 'none') {
    const fracDigits = /[.,](\d+)$/.exec(raw.trim())?.[1];
    return capFirst(sign + trWords(a.int) + (fracDigits ? ` virgül ${trWords(BigInt(fracDigits))}` : ''));
  }
  const [main, sub] = CUR[cur].tr;
  const parts = [`${trWords(a.int)} ${main}`];
  if (a.frac) parts.push(`${trWords(BigInt(a.frac))} ${sub}`);
  return capFirst(sign + parts.join(' '));
}

/** Invoice style: "Yalnız #BinİkiYüzElliTürkLirası EllliKuruş#" (words fused, each capitalised). */
export function invoiceTr(raw: string, cur: Currency): string {
  const a = splitAmount(raw);
  if (!a || cur === 'none') return '';
  const fuse = (s: string) =>
    s
      .split(' ')
      .map((w) => capFirst(w))
      .join('');
  const [main, sub] = CUR[cur].tr;
  const short = cur === 'TRY' ? ['TL', 'Kr'] : [fuse(main), fuse(sub)];
  return `Yalnız #${fuse(trWords(a.int))}${short[0]}${a.frac ? ` ${fuse(trWords(BigInt(a.frac)))}${short[1]}` : ''}#`;
}

export function amountEn(raw: string, cur: Currency, opts: { british: boolean; cheque: boolean }): string {
  const a = splitAmount(raw);
  if (!a) return '';
  const sign = a.neg ? 'minus ' : '';
  const w = (n: bigint) => enWords(n, opts.british);
  if (cur === 'none') {
    const fracDigits = /[.,](\d+)$/.exec(raw.trim())?.[1];
    return capFirst(sign + w(a.int) + (fracDigits ? ` point ${[...fracDigits].map((d) => w(BigInt(d))).join(' ')}` : ''));
  }
  const [one, many, subOne, subMany] = CUR[cur].en;
  const main = `${w(a.int)} ${a.int === 1n ? one : many}`;
  if (opts.cheque) return capFirst(`${sign}${main} and ${String(a.frac).padStart(2, '0')}/100`);
  return capFirst(sign + main + (a.frac ? ` and ${w(BigInt(a.frac))} ${a.frac === 1 ? subOne : subMany}` : ''));
}
