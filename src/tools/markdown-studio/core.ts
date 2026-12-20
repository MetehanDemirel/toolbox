import { marked } from 'marked';
import DOMPurify from 'dompurify';

export function renderMarkdown(md: string): string {
  const html = marked.parse(md, { gfm: true, breaks: false, async: false });
  return DOMPurify.sanitize(html);
}

export function standaloneHtml(body: string, title = 'Document'): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title.replace(/</g, '&lt;')}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#1d1f23}
pre,code{font-family:ui-monospace,monospace;background:#f3f4f6;border-radius:4px}pre{padding:12px;overflow:auto}code{padding:1px 4px}
table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:6px 10px}blockquote{border-left:3px solid #ddd;margin:0;padding-left:12px;color:#555}
img{max-width:100%}</style></head><body>
${body}
</body></html>`;
}

/* ── tables ──────────────────────────────────────────────── */

export type Align = 'left' | 'center' | 'right';

export function parseGrid(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes('|') ? '|' : lines[0].includes(';') ? ';' : ',';
  return lines
    .filter((l) => !/^\s*\|?\s*:?-{2,}/.test(l)) // drop existing markdown separator rows
    .map((l) => {
      const cells = l.split(sep).map((c) => c.trim());
      return sep === '|' ? cells.filter((_, i, a) => !((i === 0 || i === a.length - 1) && a[i] === '')) : cells;
    });
}

const width = (s: string) => [...s].length;
const pad = (s: string, w: number, a: Align) => {
  const gap = w - width(s);
  if (a === 'right') return ' '.repeat(gap) + s;
  if (a === 'center') return ' '.repeat(Math.floor(gap / 2)) + s + ' '.repeat(Math.ceil(gap / 2));
  return s + ' '.repeat(gap);
};

function normalize(rows: string[][]): { rows: string[][]; widths: number[] } {
  const cols = Math.max(...rows.map((r) => r.length));
  const full = rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ''));
  const widths = Array.from({ length: cols }, (_, i) => Math.max(3, ...full.map((r) => width(r[i]))));
  return { rows: full, widths };
}

export function toMarkdownTable(input: string[][], align: Align = 'left'): string {
  if (!input.length) return '';
  const { rows, widths } = normalize(input);
  const line = (r: string[]) => `| ${r.map((c, i) => pad(c, widths[i], align)).join(' | ')} |`;
  const sep = widths.map((w) => {
    const d = '-'.repeat(w);
    return align === 'center' ? `:${d.slice(2)}:` : align === 'right' ? `${d.slice(1)}:` : d;
  });
  return [line(rows[0]), `| ${sep.join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}

export function toBoxTable(input: string[][], align: Align = 'left', style: 'single' | 'double' | 'ascii' = 'single'): string {
  if (!input.length) return '';
  const { rows, widths } = normalize(input);
  const ch =
    style === 'ascii'
      ? { h: '-', v: '|', tl: '+', tm: '+', tr: '+', ml: '+', mm: '+', mr: '+', bl: '+', bm: '+', br: '+' }
      : style === 'double'
        ? { h: '═', v: '║', tl: '╔', tm: '╦', tr: '╗', ml: '╠', mm: '╬', mr: '╣', bl: '╚', bm: '╩', br: '╝' }
        : { h: '─', v: '│', tl: '┌', tm: '┬', tr: '┐', ml: '├', mm: '┼', mr: '┤', bl: '└', bm: '┴', br: '┘' };
  const rule = (l: string, m: string, r: string) => l + widths.map((w) => ch.h.repeat(w + 2)).join(m) + r;
  const line = (r: string[]) => ch.v + r.map((c, i) => ` ${pad(c, widths[i], align)} `).join(ch.v) + ch.v;
  return [
    rule(ch.tl, ch.tm, ch.tr),
    line(rows[0]),
    rule(ch.ml, ch.mm, ch.mr),
    ...rows.slice(1).map(line),
    rule(ch.bl, ch.bm, ch.br),
  ].join('\n');
}
