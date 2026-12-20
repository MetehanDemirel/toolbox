import { describe, expect, it } from 'vitest';
import { parseGrid, toBoxTable, toMarkdownTable } from './core';

describe('markdown tables', () => {
  const grid = parseGrid('Ad,Şehir\nAyşe,İzmir\nMehmet,Ankara');

  it('parses csv, tsv and existing markdown tables', () => {
    expect(grid).toEqual([
      ['Ad', 'Şehir'],
      ['Ayşe', 'İzmir'],
      ['Mehmet', 'Ankara'],
    ]);
    expect(parseGrid('| a | b |\n|---|---|\n| 1 | 2 |')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('renders aligned markdown', () => {
    expect(toMarkdownTable(grid)).toBe('| Ad     | Şehir  |\n| ------ | ------ |\n| Ayşe   | İzmir  |\n| Mehmet | Ankara |');
  });

  it('renders box tables', () => {
    expect(toBoxTable([['a', 'b'], ['1', '2']])).toBe(
      '┌─────┬─────┐\n│ a   │ b   │\n├─────┼─────┤\n│ 1   │ 2   │\n└─────┴─────┘',
    );
  });
});
