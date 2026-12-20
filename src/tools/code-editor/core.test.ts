import { expect, it } from 'vitest';
import { languageFor, sniff } from './core';

it('maps extensions and sniffs content', () => {
  expect(languageFor('App.TSX')).toBe('typescript');
  expect(languageFor('Dockerfile')).toBe('dockerfile');
  expect(languageFor('x.unknown')).toBe('plaintext');
  expect(sniff('{"a": 1}')).toBe('json');
  expect(sniff('interface A { b: string }')).toBe('typescript');
  expect(sniff('SELECT * FROM t')).toBe('sql');
  expect(sniff('name: toolbox\nversion: 1')).toBe('yaml');
});
