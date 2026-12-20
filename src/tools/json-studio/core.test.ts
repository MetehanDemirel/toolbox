import { describe, expect, it } from 'vitest';
import { parseJson, queryPath, sortKeysDeep, stats } from './core';

const doc = { store: { book: [{ title: 'A', price: 8 }, { title: 'B', price: 12 }], bike: { price: 20 } } };

describe('json-studio', () => {
  it('reports error location', () => {
    const r = parseJson('{\n  "a": 1,\n  "b": }');
    expect(r.ok).toBe(false);
    if (!r.ok) expect([r.line, r.col]).toEqual([3, 8]);
  });

  it('queries paths', () => {
    expect(queryPath(doc, '$.store.book[1].title')).toEqual(['B']);
    expect(queryPath(doc, '$.store.book[*].price')).toEqual([8, 12]);
    expect(queryPath(doc, '$..price')).toEqual([8, 12, 20]);
    expect(queryPath(doc, "$['store']['bike']")).toEqual([{ price: 20 }]);
    expect(() => queryPath(doc, '$.store!')).toThrow();
  });

  it('sorts keys deeply', () => {
    expect(JSON.stringify(sortKeysDeep({ b: 1, a: { d: 1, c: 2 } }))).toBe('{"a":{"c":2,"d":1},"b":1}');
  });

  it('computes stats', () => {
    expect(stats(doc)).toEqual({ keys: 8, depth: 4 });
  });
});
