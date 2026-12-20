import { diffArrays, diffChars, diffLines, diffWordsWithSpace, type ChangeObject } from 'diff';

export type DiffMode = 'lines' | 'words' | 'chars';

export interface DiffResult {
  parts: ChangeObject<string>[];
  added: number;
  removed: number;
  same: boolean;
}

export function computeDiff(a: string, b: string, mode: DiffMode, opts: { ignoreCase: boolean; ignoreWs: boolean }): DiffResult {
  const parts =
    mode === 'lines'
      ? opts.ignoreCase || opts.ignoreWs
        ? linesFolded(a, b, opts)
        : diffLines(a, b)
      : mode === 'words'
        ? diffWordsWithSpace(a, b, { ignoreCase: opts.ignoreCase })
        : diffChars(a, b, { ignoreCase: opts.ignoreCase });
  const unit = (p: ChangeObject<string>) => (mode === 'lines' ? (p.count ?? 0) : p.value.length);
  let added = 0;
  let removed = 0;
  for (const p of parts) {
    if (p.added) added += unit(p);
    else if (p.removed) removed += unit(p);
  }
  return { parts, added, removed, same: added === 0 && removed === 0 };
}

/** Classic unified-ish patch text for copying. */
export function toPatch(parts: ChangeObject<string>[]): string {
  return parts
    .flatMap((p) =>
      p.value
        .replace(/\n$/, '')
        .split('\n')
        .map((l) => (p.added ? '+ ' : p.removed ? '- ' : '  ') + l),
    )
    .join('\n');
}

/**
 * Line diff on normalised lines, keeping the original text for display. diffLines has no
 * ignoreCase, and its ignoreWhitespace only trims line ends rather than collapsing inner runs.
 */
function linesFolded(a: string, b: string, opts: { ignoreCase: boolean; ignoreWs: boolean }): ChangeObject<string>[] {
  const norm = (l: string) => {
    const f = opts.ignoreCase ? l.toLocaleLowerCase('tr') : l;
    return opts.ignoreWs ? f.replace(/\s+/g, ' ').trim() : f;
  };
  const split = (s: string) => (s.endsWith('\n') ? s.slice(0, -1) : s).split('\n');
  return diffArrays(split(a), split(b), { comparator: (x, y) => norm(x) === norm(y) }).map((p) => ({
    value: p.value.map((l) => l + '\n').join(''),
    added: p.added,
    removed: p.removed,
    count: p.value.length,
  }));
}
