/** Parse an integer in base 2–36 (with optional 0x/0b/0o prefix, _ and space separators) into a BigInt. */
export function parseBase(raw: string, base: number): bigint | null {
  let s = raw.trim().replace(/[_\s]/g, '').toLowerCase();
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  const pre = { 16: '0x', 2: '0b', 8: '0o' }[base as 2 | 8 | 16];
  if (pre && s.startsWith(pre)) s = s.slice(2);
  if (!s) return null;
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, base);
  let n = 0n;
  for (const c of s) {
    const d = digits.indexOf(c);
    if (d < 0) return null;
    n = n * BigInt(base) + BigInt(d);
  }
  return neg ? -n : n;
}

export const toBase = (n: bigint, base: number) => (n < 0n ? '-' + (-n).toString(base) : n.toString(base));

/** Group digits for readability: binary by 4, hex by 4/2, decimal by 3. */
export function group(s: string, size: number, sep = ' '): string {
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const out = body.replace(new RegExp(`\\B(?=(.{${size}})+$)`, 'g'), sep);
  return neg ? '-' + out : out;
}

/** Two's complement representation in a given bit width. */
export function twos(n: bigint, bits: number): string {
  const mod = 1n << BigInt(bits);
  return (((n % mod) + mod) % mod).toString(2).padStart(bits, '0');
}

export type BitOp = 'and' | 'or' | 'xor' | 'shl' | 'shr' | 'not';

export function bitOp(a: bigint, b: bigint, op: BitOp, bits = 32): bigint {
  const mask = (1n << BigInt(bits)) - 1n;
  switch (op) {
    case 'and':
      return a & b;
    case 'or':
      return a | b;
    case 'xor':
      return a ^ b;
    case 'shl':
      return (a << b) & mask;
    case 'shr':
      return a >> b;
    case 'not':
      return ~a & mask;
  }
}
