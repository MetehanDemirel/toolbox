import { describe, expect, it } from 'vitest';
import { buildGitignore, RECIPES } from './data';

describe('git-wizard', () => {
  it('dedupes .gitignore lines across templates', () => {
    const out = buildGitignore(['Node', 'Python']);
    expect(out.match(/^dist\/$/gm)).toHaveLength(1);
    expect(out).toContain('# Python\n__pycache__/');
  });

  it('every destructive recipe explains itself', () => {
    for (const r of RECIPES.filter((x) => x.danger && x.id !== 'clean')) expect(r.noteTr, r.id).toBeTruthy();
  });

  it('ids are unique', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });
});
