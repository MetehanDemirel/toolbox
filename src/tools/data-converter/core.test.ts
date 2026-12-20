import { describe, expect, it } from 'vitest';
import { convert, parse, sniff } from './core';

const csv = 'name,age\nAyşe,31\nMehmet,28';

describe('data-converter', () => {
  it('sniffs formats', () => {
    expect(sniff(csv)).toBe('csv');
    expect(sniff('a\tb\n1\t2')).toBe('tsv');
    expect(sniff('{"a":1}')).toBe('json');
    expect(sniff('<a>1</a>')).toBe('xml');
    expect(sniff('name: x\nage: 2')).toBe('yaml');
  });

  it('csv → json keeps types and Turkish chars', () => {
    expect(parse(csv, 'csv')).toEqual([
      { name: 'Ayşe', age: 31 },
      { name: 'Mehmet', age: 28 },
    ]);
  });

  it('json → csv flattens nested objects', () => {
    expect(convert('[{"a":{"b":1},"c":[1,2]}]', 'json', 'csv')).toBe('a.b,c\r\n1,"[1,2]"');
  });

  it('round-trips yaml', () => {
    const y = convert(csv, 'csv', 'yaml');
    expect(parse(y, 'yaml')).toEqual(parse(csv, 'csv'));
  });

  it('xml → json', () => {
    expect(parse('<r><item>1</item><item>2</item></r>', 'xml')).toEqual({ r: { item: [1, 2] } });
  });
});
