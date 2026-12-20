import { describe, expect, it } from 'vitest';
import { applyOp, cleanText, findReplace, wrapLines } from './core';

describe('line-toolkit', () => {
  it('sorts with Turkish collation', () => {
    expect(applyOp('şeker\nsu\nçay\ncam', 'sortAsc')).toBe('cam\nçay\nsu\nşeker');
    expect(applyOp('a10\na2\na1', 'sortNatural')).toBe('a1\na2\na10');
  });

  it('dedupes, case-insensitively with Turkish rules', () => {
    expect(applyOp('a\nb\na', 'unique')).toBe('a\nb');
    expect(applyOp('İstanbul\nistanbul\nIRMAK\nırmak', 'uniqueCi')).toBe('İstanbul\nIRMAK');
  });

  it('shuffles deterministically with a seeded rand', () => {
    expect(applyOp('1\n2\n3', 'shuffle', () => 0)).toBe('2\n3\n1');
  });

  it('numbers and wraps', () => {
    expect(applyOp('x\ny', 'number')).toBe('1. x\n2. y');
    expect(wrapLines('a\nb', '"', '",')).toBe('"a",\n"b",');
  });

  it('cleans invisible characters and smart quotes', () => {
    expect(cleanText('a​b c “d”  e  \r\n')).toBe('ab c "d" e\n');
  });

  it('find/replace plain and regex', () => {
    expect(findReplace('a.b.c', '.', '-', { regex: false, caseSensitive: true })).toEqual({ text: 'a-b-c', count: 2 });
    expect(findReplace('2024-01-05', '(\\d+)-(\\d+)-(\\d+)', '$3.$2.$1', { regex: true, caseSensitive: true }).text).toBe('05.01.2024');
    expect(findReplace('x', '(', '', { regex: true, caseSensitive: true }).error).toBeTruthy();
    expect(findReplace('$1', 'x', '$&', { regex: false, caseSensitive: true }).text).toBe('$1');
  });
});
