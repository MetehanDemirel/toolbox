import { expect, it } from 'vitest';
import { conflicts, plan, type Rule } from './core';

const base: Rule = { template: '{name}', find: '', replace: '', regex: false, caseMode: 'keep', start: 1, step: 1, ext: '' };
const files = [{ name: 'IMG_0001.JPG', path: '' }, { name: 'Tatil Şişli.jpeg', path: '', modified: Date.UTC(2024, 6, 9, 12) }];

it('applies templates, numbering and case', () => {
  expect(plan(files, { ...base, template: 'tatil-{n:3}' })).toEqual(['tatil-001.JPG', 'tatil-002.jpeg']);
  expect(plan(files, { ...base, caseMode: 'slug' })).toEqual(['img-0001.jpg', 'tatil-sisli.jpeg']);
  expect(plan(files, { ...base, template: '{date} {name}' })[1]).toBe('2024-07-09 Tatil Şişli.jpeg');
  expect(plan(files, { ...base, find: 'IMG_', replace: '' })[0]).toBe('0001.JPG');
  expect(plan(files, { ...base, find: '(\\d+)', replace: '#$1', regex: true })[0]).toBe('IMG_#0001.JPG');
  expect(plan(files, { ...base, ext: 'jpg', caseMode: 'upper' })[1]).toBe('TATİL ŞİŞLİ.jpg');
  expect(plan([{ name: 'a:b?.txt', path: '' }], base)).toEqual(['a_b_.txt']);
});

it('flags collisions', () => {
  expect([...conflicts(['a.jpg', 'A.JPG', 'b.jpg'])]).toEqual([0, 1]);
});
