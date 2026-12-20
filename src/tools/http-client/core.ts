export interface Req {
  method: string;
  url: string;
  headers: [string, string][];
  body: string;
}

/** Split a shell command line honouring single/double quotes and backslash-newlines. */
export function shellWords(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q: '"' | "'" | null = null;
  let has = false;
  const src = s.replace(/\\\r?\n/g, ' ').replace(/\^\r?\n/g, ' ');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === q) q = null;
      else if (c === '\\' && q === '"' && i + 1 < src.length) cur += src[++i];
      else cur += c;
    } else if (c === '"' || c === "'") {
      q = c;
      has = true;
    } else if (/\s/.test(c)) {
      if (cur || has) out.push(cur);
      cur = '';
      has = false;
    } else if (c === '\\' && i + 1 < src.length) cur += src[++i];
    else cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}

/** Parse a `curl …` command (as copied from browser devtools) into a request. */
export function parseCurl(cmd: string): Req | null {
  const w = shellWords(cmd.trim());
  if (w[0] !== 'curl' && w[0] !== 'curl.exe') return null;
  const r: Req = { method: '', url: '', headers: [], body: '' };
  for (let i = 1; i < w.length; i++) {
    const a = w[i];
    const next = () => w[++i] ?? '';
    if (a === '-X' || a === '--request') r.method = next().toUpperCase();
    else if (a === '-H' || a === '--header') {
      const h = next();
      const k = h.indexOf(':');
      if (k > 0) r.headers.push([h.slice(0, k).trim(), h.slice(k + 1).trim()]);
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'].includes(a)) r.body = r.body ? `${r.body}&${next()}` : next();
    else if (a === '--json') {
      r.body = next();
      r.headers.push(['Content-Type', 'application/json']);
    } else if (a === '-u' || a === '--user') r.headers.push(['Authorization', `Basic ${btoa(next())}`]);
    else if (a === '-A' || a === '--user-agent') r.headers.push(['User-Agent', next()]);
    else if (a === '-b' || a === '--cookie') r.headers.push(['Cookie', next()]);
    else if (a === '--url') r.url = next();
    else if (['-o', '--output', '-e', '--referer', '--max-time', '-m', '--connect-timeout', '-w'].includes(a)) next();
    else if (!a.startsWith('-') && !r.url) r.url = a;
  }
  r.method ||= r.body ? 'POST' : 'GET';
  return r.url ? r : null;
}

const sq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

export function toCurl(r: Req): string {
  const parts = ['curl'];
  if (r.method !== 'GET') parts.push('-X', r.method);
  parts.push(sq(r.url));
  for (const [k, v] of r.headers) if (k) parts.push('-H', sq(`${k}: ${v}`));
  if (r.body && r.method !== 'GET') parts.push('--data-raw', sq(r.body));
  return parts.join(' \\\n  ');
}

export function toFetch(r: Req): string {
  const init: string[] = [];
  if (r.method !== 'GET') init.push(`  method: ${JSON.stringify(r.method)},`);
  const h = r.headers.filter(([k]) => k);
  if (h.length) init.push(`  headers: {\n${h.map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n  },`);
  if (r.body && r.method !== 'GET') init.push(`  body: ${JSON.stringify(r.body)},`);
  return `const res = await fetch(${JSON.stringify(r.url)}${init.length ? `, {\n${init.join('\n')}\n}` : ''});\nconst data = await res.json();`;
}

/** Replace {{name}} with environment variables. */
export const applyVars = (s: string, vars: Record<string, string>) => s.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (m, k: string) => vars[k] ?? m);
