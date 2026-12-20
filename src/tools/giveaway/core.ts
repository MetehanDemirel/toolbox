import { randInt } from '@/tools/password-gen/core';

export interface Entry {
  user: string;
  text: string;
  mentions: number;
}

/**
 * Parse pasted comment exports. Accepts "@user: text", "user text", or one name per line.
 * Instagram/YouTube copy-paste usually puts the handle first.
 */
export function parseEntries(raw: string): Entry[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^@?([\p{L}\p{N}._-]{2,30})[:\s-]*(.*)$/u.exec(l);
      const user = (m?.[1] ?? l).toLocaleLowerCase('tr');
      const text = m?.[2] ?? '';
      return { user, text, mentions: (text.match(/@[\p{L}\p{N}._]+/gu) ?? []).length };
    });
}

export interface Rules {
  unique: boolean;
  minMentions: number;
  mustContain: string;
  exclude: string[];
}

export function eligible(entries: Entry[], r: Rules): string[] {
  const ex = new Set(r.exclude.map((x) => x.replace(/^@/, '').toLocaleLowerCase('tr')).filter(Boolean));
  const needle = r.mustContain.toLocaleLowerCase('tr').trim();
  const ok = entries.filter((e) => !ex.has(e.user) && e.mentions >= r.minMentions && (!needle || e.text.toLocaleLowerCase('tr').includes(needle)));
  const users = ok.map((e) => e.user);
  return r.unique ? [...new Set(users)] : users;
}

/** Unbiased draw without replacement (crypto RNG). */
export function draw(pool: string[], count: number): string[] {
  const p = [...pool];
  const out: string[] = [];
  while (out.length < count && p.length) {
    const i = randInt(p.length);
    const [w] = p.splice(i, 1);
    if (!out.includes(w)) out.push(w);
  }
  return out;
}
