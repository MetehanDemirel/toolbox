const EXT: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  json: 'json', jsonc: 'json', html: 'html', htm: 'html', css: 'css', scss: 'scss', less: 'less',
  md: 'markdown', markdown: 'markdown', py: 'python', rs: 'rust', go: 'go', java: 'java', kt: 'kotlin',
  cs: 'csharp', cpp: 'cpp', cc: 'cpp', h: 'cpp', hpp: 'cpp', c: 'c', php: 'php', rb: 'ruby', swift: 'swift',
  sql: 'sql', yaml: 'yaml', yml: 'yaml', xml: 'xml', svg: 'xml', sh: 'shell', bash: 'shell', ps1: 'powershell',
  bat: 'bat', cmd: 'bat', ini: 'ini', toml: 'ini', env: 'ini', dockerfile: 'dockerfile', lua: 'lua', dart: 'dart',
  r: 'r', vue: 'html', svelte: 'html', txt: 'plaintext', log: 'plaintext', csv: 'plaintext',
};

export function languageFor(name: string): string {
  const lower = name.toLowerCase();
  if (lower === 'dockerfile' || lower.endsWith('.dockerfile')) return 'dockerfile';
  if (lower === 'makefile') return 'plaintext';
  return EXT[lower.split('.').pop() ?? ''] ?? 'plaintext';
}

/** Guess a language from content when pasting into an untitled tab. */
export function sniff(text: string): string {
  const t = text.trimStart();
  if (/^[{[]/.test(t)) {
    try {
      JSON.parse(t);
      return 'json';
    } catch {
      /* not JSON */
    }
  }
  if (/^<!doctype html|^<html/i.test(t)) return 'html';
  if (/^<\?xml|^<svg/i.test(t)) return 'xml';
  if (/^(import|export|const|let|function|interface|type)\s/m.test(t)) return /:\s*(string|number|boolean)\b|interface\s/.test(t) ? 'typescript' : 'javascript';
  if (/^(def|class|import|from)\s.+:?$/m.test(t) && /:\s*$/m.test(t)) return 'python';
  if (/^\s*(SELECT|INSERT|UPDATE|CREATE|WITH)\b/i.test(t)) return 'sql';
  if (/^#!.*(bash|sh)/.test(t)) return 'shell';
  if (/^[\w-]+:\s/m.test(t) && !/[;{}]/.test(t)) return 'yaml';
  return 'plaintext';
}
