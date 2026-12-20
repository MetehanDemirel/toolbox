import { isValidIban, isValidTckn, luhn } from '@/lib/validators';

export type PiiKind = 'email' | 'phone' | 'iban' | 'tckn' | 'card' | 'ip';
export type MaskStyle = 'partial' | 'full' | 'label';

interface Rule {
  kind: PiiKind;
  re: RegExp;
  valid?: (m: string) => boolean;
  partial: (m: string) => string;
}

const stars = (n: number) => '•'.repeat(Math.max(1, n));
/** keep the first `a` and last `b` non-separator characters, mask the rest, preserve separators */
function keepEnds(s: string, a: number, b: number): string {
  const idx = [...s].map((c, i) => (/[A-Za-z0-9]/.test(c) ? i : -1)).filter((i) => i >= 0);
  const keep = new Set([...idx.slice(0, a), ...idx.slice(idx.length - b)]);
  return [...s].map((c, i) => (/[A-Za-z0-9]/.test(c) && !keep.has(i) ? '•' : c)).join('');
}

const rules: Rule[] = [
  {
    kind: 'email',
    re: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu,
    partial: (m) => {
      const [user, domain] = m.split('@');
      const dot = domain.lastIndexOf('.');
      return `${user[0]}${stars(user.length - 1)}@${domain[0]}${stars(dot - 1)}${domain.slice(dot)}`;
    },
  },
  {
    kind: 'iban',
    re: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/g,
    valid: isValidIban,
    partial: (m) => keepEnds(m, 4, 4),
  },
  {
    kind: 'card',
    re: /\b(?:\d[ -]?){12,18}\d\b/g,
    valid: luhn,
    partial: (m) => keepEnds(m, 0, 4),
  },
  { kind: 'tckn', re: /\b[1-9]\d{10}\b/g, valid: isValidTckn, partial: (m) => keepEnds(m, 2, 2) },
  {
    kind: 'phone',
    // TR mobiles/landlines in common shapes plus generic international numbers
    re: /(?<![\d+])(?:\+90[\s-]?|0)?\(?[2-5]\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)|(?<!\d)\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}(?!\d)/g,
    partial: (m) => keepEnds(m, m.startsWith('+') ? 4 : 4, 2),
  },
  {
    kind: 'ip',
    re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
    partial: (m) => m.replace(/\.\d+\.\d+$/, '.•.•'),
  },
];

const labels: Record<PiiKind, string> = {
  email: '[E-POSTA]',
  phone: '[TELEFON]',
  iban: '[IBAN]',
  tckn: '[TCKN]',
  card: '[KART]',
  ip: '[IP]',
};

export interface Finding {
  kind: PiiKind;
  start: number;
  end: number;
  value: string;
}

export function findPii(text: string, kinds: Set<PiiKind>): Finding[] {
  const found: Finding[] = [];
  const taken = (s: number, e: number) => found.some((f) => s < f.end && e > f.start);
  // rule order matters: IBAN/card/TCKN before the looser phone pattern
  for (const r of rules) {
    if (!kinds.has(r.kind)) continue;
    for (const m of text.matchAll(r.re)) {
      const s = m.index!;
      const e = s + m[0].length;
      if (taken(s, e) || (r.valid && !r.valid(m[0]))) continue;
      found.push({ kind: r.kind, start: s, end: e, value: m[0] });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

export function maskPii(text: string, kinds: Set<PiiKind>, style: MaskStyle): { text: string; findings: Finding[] } {
  const findings = findPii(text, kinds);
  let out = '';
  let last = 0;
  for (const f of findings) {
    const rule = rules.find((r) => r.kind === f.kind)!;
    out += text.slice(last, f.start);
    out += style === 'label' ? labels[f.kind] : style === 'full' ? f.value.replace(/[\p{L}\p{N}]/gu, '•') : rule.partial(f.value);
    last = f.end;
  }
  return { text: out + text.slice(last), findings };
}
