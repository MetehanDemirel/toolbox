export const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
} as const;
export type SetName = keyof typeof SETS;
const AMBIGUOUS = /[Il1O0o|`'";:,.]/g;

/** Unbiased random integer in [0, n) via rejection sampling on 32-bit values. */
export function randInt(n: number): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

export interface PwOptions {
  length: number;
  sets: SetName[];
  excludeAmbiguous: boolean;
}

export function pool(opts: PwOptions): string[] {
  return opts.sets.map((s) => (opts.excludeAmbiguous ? SETS[s].replace(AMBIGUOUS, '') : SETS[s])).filter(Boolean);
}

/** Random password with at least one character from every chosen set. */
export function generatePassword(opts: PwOptions): string {
  const groups = pool(opts);
  if (!groups.length || opts.length < 1) return '';
  const all = groups.join('');
  const chars = Array.from({ length: opts.length }, () => all[randInt(all.length)]);
  // guarantee coverage by overwriting distinct random positions
  const positions = Array.from({ length: opts.length }, (_, i) => i);
  groups.slice(0, opts.length).forEach((g) => {
    const p = positions.splice(randInt(positions.length), 1)[0];
    chars[p] = g[randInt(g.length)];
  });
  return chars.join('');
}

export const entropyBits = (poolSize: number, length: number) => (poolSize > 1 ? length * Math.log2(poolSize) : 0);

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  addNumber: boolean;
}

export function generatePassphrase(list: string[], o: PassphraseOptions): { text: string; bits: number } {
  const ws = Array.from({ length: o.words }, () => {
    const w = list[randInt(list.length)];
    return o.capitalize ? w.charAt(0).toLocaleUpperCase('tr') + w.slice(1) : w;
  });
  let bits = o.words * Math.log2(list.length);
  if (o.addNumber) {
    ws.splice(randInt(ws.length + 1), 0, String(randInt(100)));
    bits += Math.log2(100) + Math.log2(o.words + 1);
  }
  return { text: ws.join(o.separator), bits };
}

/** Rough strength of a user-typed password: charset size × length, penalised for obvious patterns. */
export function estimateBits(pw: string): number {
  if (!pw) return 0;
  let size = 0;
  if (/[a-zçğıöşü]/.test(pw)) size += 26;
  if (/[A-ZÇĞİÖŞÜ]/.test(pw)) size += 26;
  if (/\d/.test(pw)) size += 10;
  if (/[^A-Za-z0-9çğıöşüÇĞİÖŞÜ]/.test(pw)) size += 30;
  let bits = pw.length * Math.log2(Math.max(size, 2));
  const lower = pw.toLowerCase();
  if (/(.)\1{2,}/.test(pw)) bits *= 0.8;
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|zxcv)/.test(lower)) bits *= 0.6;
  if (/(19|20)\d{2}/.test(pw)) bits -= 8;
  if (/(password|parola|sifre|şifre|admin|qwerty|letmein|welcome|123456|galatasaray|fenerbahce|besiktas)/.test(lower)) bits *= 0.3;
  return Math.max(0, bits);
}

/** Expected time to guess half the space at a given rate. */
export function crackSeconds(bits: number, guessesPerSecond: number): number {
  return 2 ** (bits - 1) / guessesPerSecond;
}

export function humanTime(s: number, lang: 'tr' | 'en'): string {
  const units: [number, string, string][] = [
    [31_557_600 * 1e9, 'milyar yıl', 'billion years'],
    [31_557_600 * 1e6, 'milyon yıl', 'million years'],
    [31_557_600 * 1000, 'bin yıl', 'thousand years'],
    [31_557_600, 'yıl', 'years'],
    [86_400 * 30, 'ay', 'months'],
    [86_400, 'gün', 'days'],
    [3600, 'saat', 'hours'],
    [60, 'dakika', 'minutes'],
    [1, 'saniye', 'seconds'],
  ];
  if (s < 1) return lang === 'tr' ? 'anında' : 'instantly';
  if (s > 31_557_600 * 1e12) return lang === 'tr' ? 'evrenin yaşından uzun' : 'longer than the universe';
  for (const [u, tr, en] of units) if (s >= u) return `${Math.round(s / u).toLocaleString(lang)} ${lang === 'tr' ? tr : en}`;
  return '';
}

export function strengthLabel(bits: number): 0 | 1 | 2 | 3 | 4 {
  return bits < 28 ? 0 : bits < 45 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
}
