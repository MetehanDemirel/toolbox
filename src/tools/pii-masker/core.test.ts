import { describe, expect, it } from 'vitest';
import { maskPii, type PiiKind } from './core';

const all = new Set<PiiKind>(['email', 'phone', 'iban', 'tckn', 'card', 'ip']);
const text =
  'Ayşe: ayse.yilmaz@ornek.com, 0532 123 45 67. IBAN TR33 0006 1005 1978 6457 8413 26, TCKN 10000000146, kart 4111 1111 1111 1111, ip 192.168.1.20';

describe('pii-masker', () => {
  it('finds each kind once and only valid ids', () => {
    const { findings } = maskPii(text, all, 'label');
    expect(findings.map((f) => f.kind)).toEqual(['email', 'phone', 'iban', 'tckn', 'card', 'ip']);
    expect(maskPii('TCKN 12345678901', all, 'label').findings).toHaveLength(0); // fails checksum
  });

  it('labels', () => {
    expect(maskPii(text, all, 'label').text).toBe(
      'Ayşe: [E-POSTA], [TELEFON]. IBAN [IBAN], TCKN [TCKN], kart [KART], ip [IP]',
    );
  });

  it('partially masks while keeping shape', () => {
    const t = maskPii(text, all, 'partial').text;
    expect(t).toContain('a••••••••••@o••••.com');
    expect(t).toContain('0532 ••• •• 67');
    expect(t).toContain('TR33 •••• •••• •••• •••• ••13 26');
    expect(t).toContain('•••• •••• •••• 1111');
    expect(t).toContain('192.168.•.•');
  });

  it('respects selected kinds', () => {
    expect(maskPii(text, new Set<PiiKind>(['email']), 'label').findings).toHaveLength(1);
  });
});
