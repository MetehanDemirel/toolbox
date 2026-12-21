import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// An effect written as an expression arrow returns that value, and React calls a returned value
// as the cleanup. When expr is e.g. scrollIntoView() (a Promise in new Chromium) the whole UI unmounts.
// Allowed bare forms: state setters and `() => () => …` cleanups.
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

test('effects never return a non-cleanup value', () => {
  const bad: string[] = [];
  for (const f of files('src')) {
    readFileSync(f, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/use(Layout)?Effect\(\(\) => (?!\{|\(\) =>|set[A-Z]\w*\()/.test(line)) bad.push(`${f}:${i + 1}`);
      });
  }
  expect(bad).toEqual([]);
});
