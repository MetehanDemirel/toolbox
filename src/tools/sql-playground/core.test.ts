import { describe, expect, it } from 'vitest';
import { inferType, jsonRecords, planTable, sanitizeName, toCsv, uniqueNames } from './core';

describe('sql-playground', () => {
  it('sanitizes names', () => {
    expect(sanitizeName('Satışlar 2024.csv')).toBe('satislar_2024');
    expect(sanitizeName('2024 data.csv')).toBe('t_2024_data');
    expect(uniqueNames(['Ad', 'ad', 'Şehir', ''])).toEqual(['ad', 'ad_2', 'sehir', 'col']);
  });

  it('infers types', () => {
    expect(inferType([1, '2', null, ''])).toBe('INTEGER');
    expect(inferType(['1.5', 2, '3,25'])).toBe('REAL');
    expect(inferType(['1', 'x'])).toBe('TEXT');
    expect(inferType([null])).toBe('TEXT');
  });

  it('plans a table', () => {
    const p = planTable('kişiler.json', [{ ad: 'Ayşe', yas: 31 }, { ad: 'Ali', yas: '28', not: { a: 1 } }]);
    expect(p.name).toBe('kisiler');
    expect(p.create).toBe('CREATE TABLE "kisiler" ("ad" TEXT, "yas" INTEGER, "not" TEXT)');
    expect(p.rows[1]).toEqual(['Ali', 28, '{"a":1}']);
  });

  it('json records & csv export', () => {
    expect(jsonRecords({ items: [{ a: 1 }] })).toEqual([{ a: 1 }]);
    expect(jsonRecords([1, 2])).toEqual([{ value: 1 }, { value: 2 }]);
    expect(toCsv(['a', 'b'], [['x,y', null]])).toBe('a,b\n"x,y",');
  });
});
