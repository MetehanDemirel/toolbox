import { expect, it } from 'vitest';
import { applyVars, parseCurl, shellWords, toCurl, toFetch } from './core';

it('splits shell words', () => {
  expect(shellWords(`curl 'a b' "c \\"d\\"" e\\ f`)).toEqual(['curl', 'a b', 'c "d"', 'e f']);
});

it('parses devtools-style curl', () => {
  const r = parseCurl(`curl 'https://api.example.com/v1/items?x=1' \\
  -H 'accept: application/json' \\
  -H 'authorization: Bearer abc' \\
  --data-raw '{"name":"Çay"}'`);
  expect(r).toEqual({ method: 'POST', url: 'https://api.example.com/v1/items?x=1', headers: [['accept', 'application/json'], ['authorization', 'Bearer abc']], body: '{"name":"Çay"}' });
  expect(parseCurl('curl -u user:pw https://x.dev')!.headers).toEqual([['Authorization', 'Basic dXNlcjpwdw==']]);
  expect(parseCurl('wget x')).toBeNull();
});

it('round-trips to curl and fetch', () => {
  const r = { method: 'PUT', url: 'https://x.dev/a', headers: [['X-Key', "it's"]] as [string, string][], body: '{}' };
  expect(parseCurl(toCurl(r))).toEqual(r);
  expect(toFetch(r)).toContain('"X-Key": "it\'s"');
  expect(applyVars('{{base}}/u/{{ id }}', { base: 'https://a', id: '7' })).toBe('https://a/u/7');
});
