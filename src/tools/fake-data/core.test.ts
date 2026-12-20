import { describe, expect, it } from 'vitest';
import { isValidIban, isValidTckn, luhn } from '@/lib/validators';
import { generateRows, placeholder, serialize } from './core';

describe('fake-data', () => {
  const rows = generateRows(['id', 'fullName', 'email', 'tckn', 'iban', 'card', 'phone', 'plate'], 50, { seed: 42, locale: 'tr' });

  it('is deterministic per seed', () => {
    expect(generateRows(['fullName'], 3, { seed: 42, locale: 'tr' })).toEqual(generateRows(['fullName'], 3, { seed: 42, locale: 'tr' }));
  });

  it('produces checksum-valid identifiers', () => {
    expect(rows.every((r) => isValidTckn(String(r.tckn)))).toBe(true);
    expect(rows.every((r) => isValidIban(String(r.iban)))).toBe(true);
    expect(rows.every((r) => luhn(String(r.kart_no)))).toBe(true);
  });

  it('derives email from the generated name', () => {
    const r = generateRows(['fullName', 'email'], 1, { seed: 7, locale: 'en' })[0];
    const [first, last] = String(r.ad_soyad).toLowerCase().replace(/[^a-z ]/g, '').split(' ');
    expect(String(r.eposta).startsWith(`${first}.${last}`)).toBe(true);
    expect(rows.every((x) => /^[a-z0-9.]+@[a-z.]+$/.test(String(x.eposta)))).toBe(true);
  });

  it('formats Turkish phones and plates', () => {
    expect(rows.every((r) => /^05\d{2} \d{3} \d{2} \d{2}$/.test(String(r.telefon)))).toBe(true);
    expect(rows.every((r) => /^\d{2} [A-Z]{1,3} \d{2,4}$/.test(String(r.plaka)))).toBe(true);
  });

  it('serializes', () => {
    const r = [{ id: 1, ad: "O'Neil", aktif: true }];
    expect(serialize(r, 'sql', 't')).toBe("INSERT INTO t (id, ad, aktif) VALUES (1, 'O''Neil', TRUE);");
    expect(serialize(r, 'csv')).toBe("id,ad,aktif\n1,O'Neil,true");
  });

  it('writes Turkish placeholder text', () => {
    expect(placeholder('tr', 2, 1).split('\n\n')).toHaveLength(2);
  });
});
