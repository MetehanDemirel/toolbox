import { describe, expect, it } from 'vitest';
import { minifySql } from './core';

describe('sql-formatter', () => {
  it('minifies while keeping strings', () => {
    expect(minifySql("SELECT  a ,\n  b -- yorum\nFROM t /* not */ WHERE x = 'a  b''c'  ;")).toBe("SELECT a,b FROM t WHERE x = 'a  b''c';");
    expect(minifySql('SELECT ( 1 )')).toBe('SELECT (1)');
  });
});
