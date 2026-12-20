import { useEffect, useRef, useState } from 'react';
import { ClipboardCopy } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, cx, downloadBlob, Input, Panel, Segmented, Select, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { GRADIENTS } from '@/design/gradients';
import { canvasOf, roundRect } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

const LANGS = ['typescript', 'tsx', 'javascript', 'jsx', 'python', 'rust', 'go', 'java', 'kotlin', 'csharp', 'cpp', 'c', 'php', 'ruby', 'swift', 'sql', 'json', 'yaml', 'toml', 'html', 'css', 'scss', 'bash', 'powershell', 'dockerfile', 'markdown', 'diff', 'lua', 'dart'] as const;
const THEMES = ['github-dark', 'one-dark-pro', 'dracula', 'nord', 'tokyo-night', 'vitesse-dark', 'github-light', 'vitesse-light', 'min-light'] as const;
type Lang = (typeof LANGS)[number];
type Theme = (typeof THEMES)[number];

const SAMPLE = `// Türkçe karakterler de sorunsuz: ğüşıöç
export function slugify(s: string) {
  return s
    .toLocaleLowerCase('tr-TR')
    .normalize('NFKD')
    .replace(/[^\\w\\s-]/g, '')
    .trim()
    .replace(/\\s+/g, '-');
}`;

interface Tok { content: string; color?: string; fontStyle?: number }

function guess(code: string): Lang {
  if (/^\s*[{[]/.test(code) && /"\s*:/.test(code)) return 'json';
  if (/\bfn\s+\w+\(|let mut |::/.test(code)) return 'rust';
  if (/^\s*(def|import|from)\s|:\s*$/m.test(code) && !/[{;]\s*$/m.test(code)) return 'python';
  if (/\bfunc\s+\w+\(|package main/.test(code)) return 'go';
  if (/<\/?[a-z][\s\S]*>/i.test(code) && !/=>|const /.test(code)) return 'html';
  if (/^\s*(SELECT|INSERT|UPDATE|CREATE)\b/im.test(code)) return 'sql';
  if (/^\s*[.#]?[\w-]+\s*\{[^}]*:[^}]*\}/m.test(code)) return 'css';
  if (/^\s*(\$|sudo |npm |git |cd )/m.test(code)) return 'bash';
  return /:\s*(string|number|boolean)\b|interface |type \w+ =/.test(code) ? 'typescript' : 'javascript';
}

export default function CodeScreenshot({ input }: ToolProps) {
  const { lang: ui } = useI18n();
  const tr = ui === 'tr';
  const [code, setCode] = useState(input?.text ?? SAMPLE);
  const [lang, setLang] = useState<Lang | 'auto'>('auto');
  const [theme, setTheme] = useState<Theme>('github-dark');
  const [bg, setBg] = useState(0);
  const [pad, setPad] = useState<'32' | '64' | '96'>('64');
  const [title, setTitle] = useState('slugify.ts');
  const [lines, setLines] = useState(true);
  const [scale, setScale] = useState<'1' | '2' | '3'>('2');
  const [toks, setToks] = useState<{ lines: Tok[][]; bg: string; fg: string } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (input?.text) setCode(input.text);
  }, [input]);

  const effLang = lang === 'auto' ? guess(code) : lang;
  useEffect(() => {
    let live = true;
    void import('shiki').then(async ({ codeToTokens }) => {
      const r = await codeToTokens(code.replace(/\t/g, '  '), { lang: effLang, theme });
      if (live) setToks({ lines: r.tokens, bg: r.bg ?? '#1e1e1e', fg: r.fg ?? '#fff' });
    });
    return () => {
      live = false;
    };
  }, [code, effLang, theme]);

  const render = (k: number) => {
    if (!toks) return canvasOf(1, 1)[0];
    const fs = 14 * k;
    const lh = fs * 1.6;
    const font = `${fs}px "Geist Mono Variable", "Cascadia Code", Consolas, monospace`;
    const probe = canvasOf(1, 1)[1];
    probe.font = font;
    const gutter = lines ? probe.measureText(String(toks.lines.length)).width + fs * 1.4 : 0;
    const textW = Math.max(...toks.lines.map((l) => probe.measureText(l.map((t) => t.content).join('')).width), 320 * k);
    const bar = 40 * k;
    const p = Number(pad) * k;
    const winW = textW + gutter + 40 * k;
    const winH = bar + toks.lines.length * lh + 24 * k;
    const [c, ctx] = canvasOf(winW + p * 2, winH + p * 2);
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, GRADIENTS[bg][0]);
    g.addColorStop(1, GRADIENTS[bg][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.shadowColor = 'rgb(0 0 0 / 0.45)';
    ctx.shadowBlur = 40 * k;
    ctx.shadowOffsetY = 16 * k;
    roundRect(ctx, p, p, winW, winH, 10 * k);
    ctx.fillStyle = toks.bg;
    ctx.fill();
    ctx.restore();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p + 20 * k + i * 20 * k, p + bar / 2, 6 * k, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = `${12.5 * k}px system-ui, sans-serif`;
    ctx.fillStyle = toks.fg;
    ctx.globalAlpha = 0.6;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, p + winW / 2, p + bar / 2);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    toks.lines.forEach((line, i) => {
      const y = p + bar + 8 * k + (i + 1) * lh - lh * 0.3;
      if (lines) {
        ctx.font = font;
        ctx.fillStyle = toks.fg;
        ctx.globalAlpha = 0.3;
        ctx.textAlign = 'right';
        ctx.fillText(String(i + 1), p + 20 * k + gutter - fs * 0.9, y);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';
      }
      let x = p + 20 * k + gutter;
      for (const t of line) {
        ctx.font = `${t.fontStyle && t.fontStyle & 1 ? 'italic ' : ''}${t.fontStyle && t.fontStyle & 2 ? 'bold ' : ''}${font}`;
        ctx.fillStyle = t.color ?? toks.fg;
        ctx.fillText(t.content, x, y);
        x += ctx.measureText(t.content).width;
      }
    });
    return c;
  };

  useEffect(() => {
    if (!toks) return;
    void document.fonts.ready.then(() => {
      const c = render(1);
      const v = view.current!;
      const kk = Math.min(1, (v.parentElement!.clientWidth - 24) / c.width);
      v.width = c.width * kk;
      v.height = c.height * kk;
      v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height);
    });
    setFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toks, bg, pad, title, lines]);

  const blob = () => new Promise<Blob>((r) => render(Number(scale)).toBlob((b) => r(b!), 'image/png'));

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="flex min-h-0 flex-col gap-3">
          <Toolbar>
            <Select value={lang} onChange={setLang} options={[{ value: 'auto', label: `Auto (${effLang})` }, ...LANGS.map((l) => ({ value: l, label: l }))]} />
            <Select value={theme} onChange={setTheme} options={THEMES.map((t) => ({ value: t, label: t }))} />
            <Input value={title} onChange={(e) => setTitle(e.target.value)} className="w-36" aria-label={tr ? 'Başlık' : 'Title'} />
          </Toolbar>
          <Panel className="flex-1"><CodeArea value={code} onChange={(e) => setCode(e.target.value)} /></Panel>
        </div>
        <div className="flex flex-col gap-3">
          <Panel bodyClassName="grid place-items-center p-3"><canvas ref={view} className="max-w-full" /></Panel>
          <Toolbar>
            {GRADIENTS.map((g, i) => (
              <button key={i} type="button" aria-label={`${g[0]} → ${g[1]}`} onClick={() => setBg(i)} className={cx('size-7 rounded border-2', i === bg ? 'border-accent' : 'border-transparent')} style={{ background: `linear-gradient(135deg, ${g[0]}, ${g[1]})` }} />
            ))}
          </Toolbar>
          <Toolbar>
            <Segmented id="cpad" value={pad} onChange={setPad} options={['32', '64', '96'].map((v) => ({ value: v as '32', label: `${v}px` }))} />
            <Segmented id="cscale" value={scale} onChange={setScale} options={['1', '2', '3'].map((v) => ({ value: v as '1', label: `${v}×` }))} />
            <Toggle checked={lines} onChange={setLines} label={tr ? 'Satır numarası' : 'Line numbers'} />
          </Toolbar>
          <Toolbar>
            <Button variant="accent" onClick={() => void blob().then((b) => { const f = new File([b], `${title || 'code'}.png`, { type: 'image/png' }); setFile(f); downloadBlob(f, f.name, f.type); })}>PNG</Button>
            <Button onClick={() => void navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })])}><ClipboardCopy size={13} /> {tr ? 'Görseli kopyala' : 'Copy image'}</Button>
            {file && <SendTo payload={() => ({ type: 'image', files: [file], from: 'code-screenshot' })} />}
            <Status items={[`${toks?.lines.length ?? 0} ${tr ? 'satır' : 'lines'}`, effLang]} />
          </Toolbar>
        </div>
      </div>
    </ToolBody>
  );
}
