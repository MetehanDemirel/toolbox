import { useEffect, useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, cx, DropZone, Input, NumField, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

/** Fallback list when the Local Font Access API is unavailable; filtered by document.fonts.check. */
const COMMON = ['Arial', 'Bahnschrift', 'Calibri', 'Cambria', 'Candara', 'Cascadia Code', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Ebrima', 'Franklin Gothic Medium', 'Gabriola', 'Georgia', 'Impact', 'Ink Free', 'Lucida Console', 'Lucida Sans Unicode', 'Palatino Linotype', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Segoe UI Variable', 'Sitka Text', 'Sylfaen', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Helvetica', 'Helvetica Neue', 'Menlo', 'Monaco', 'SF Pro Text', 'Avenir', 'Futura', 'Gill Sans', 'Optima', 'Ubuntu', 'DejaVu Sans', 'Liberation Sans', 'Noto Sans', 'Roboto', 'Open Sans', 'Inter', 'Fira Code', 'JetBrains Mono', 'Geist Variable', 'Geist Mono Variable'];

const PANGRAM = { tr: 'Pijamalı hasta yağız şoföre çabucak güvendi. 0123456789', en: 'The quick brown fox jumps over the lazy dog. 0123456789' };

export default function FontPreviewer({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [fonts, setFonts] = useState<string[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  const [text, setText] = useState(PANGRAM[lang]);
  const [size, setSize] = useState(28);
  const [weight, setWeight] = useState<'300' | '400' | '600' | '800'>('400');
  const [q, setQ] = useState('');
  const [pinned, setPinned] = useState<string[]>([]);
  const [source, setSource] = useState<'list' | 'api'>('list');
  const [error, setError] = useState('');

  useEffect(() => {
    void document.fonts.ready.then(() => setFonts(COMMON.filter((f) => document.fonts.check(`12px "${f}"`) && isInstalled(f))));
  }, []);

  const loadFiles = async (files: File[]) => {
    const names: string[] = [];
    const bad: string[] = [];
    for (const f of files) {
      const name = f.name.replace(/\.(ttf|otf|woff2?)$/i, '');
      try {
        const face = new FontFace(name, await f.arrayBuffer());
        await face.load();
        document.fonts.add(face);
        names.push(name);
      } catch {
        bad.push(f.name);
      }
    }
    setCustom((c) => [...names, ...c]);
    setError(bad.length ? `${bad.join(', ')}: ${tr ? 'geçerli bir font dosyası değil' : 'not a valid font file'}` : '');
  };
  useEffect(() => {
    if (input?.files) void loadFiles(input.files.filter((f) => /\.(ttf|otf|woff2?)$/i.test(f.name)));
  }, [input]);

  const askSystem = async () => {
    try {
      // @ts-expect-error Local Font Access API (Chromium)
      const list: { family: string }[] = await window.queryLocalFonts();
      setFonts([...new Set(list.map((f) => f.family))].sort((a, b) => a.localeCompare(b)));
      setSource('api');
    } catch {
      setSource('list');
    }
  };

  const shown = useMemo(() => {
    const all = [...custom, ...fonts.filter((f) => !custom.includes(f))];
    const filtered = q ? all.filter((f) => f.toLowerCase().includes(q.toLowerCase())) : all;
    return [...filtered.filter((f) => pinned.includes(f)), ...filtered.filter((f) => !pinned.includes(f))];
  }, [fonts, custom, q, pinned]);

  return (
    <ToolBody>
      <Toolbar>
        <Input value={text} onChange={(e) => setText(e.target.value)} className="h-8 min-w-72 flex-1" />
        <NumField lang={lang} value={size} onChange={(n) => setSize(Math.max(8, Math.min(160, n)))} suffix="px" className="w-20" />
        <Segmented id="fw" value={weight} onChange={setWeight} options={(['300', '400', '600', '800'] as const).map((w) => ({ value: w, label: w }))} />
      </Toolbar>
      <Toolbar>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Font ara…' : 'Filter fonts…'} className="w-48" />
        {'queryLocalFonts' in window && source === 'list' && <Button onClick={() => void askSystem()}>{tr ? 'Tüm yüklü fontları listele' : 'List all installed fonts'}</Button>}
        <label className="cursor-pointer text-xs text-muted hover:text-fg">
          {tr ? 'Font dosyası aç (TTF/OTF/WOFF)' : 'Open font file (TTF/OTF/WOFF)'}
          <input type="file" multiple accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(e) => e.target.files && void loadFiles([...e.target.files])} />
        </label>
        {error && <Status tone="err" items={[error]} />}
        <Status items={[`${shown.length} font`, pinned.length > 0 && `${pinned.length} ${tr ? 'sabitlendi' : 'pinned'}`]} />
      </Toolbar>
      {custom.length === 0 && fonts.length === 0 && <DropZone accept=".ttf,.otf,.woff,.woff2" multiple onFiles={(f) => void loadFiles(f)} className="py-6" />}
      <Panel bodyClassName="divide-y divide-line overflow-auto">
        {shown.map((f) => (
          <div key={f} className="group flex flex-col gap-1 px-4 py-3">
            <div className="flex items-center gap-2 text-2xs text-faint">
              <button type="button" aria-label={tr ? 'Sabitle' : 'Pin'} onClick={() => setPinned((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]))} className={cx('hover:text-accent', pinned.includes(f) && 'text-accent')}>
                <Star size={12} fill={pinned.includes(f) ? 'currentColor' : 'none'} />
              </button>
              <span className="font-mono">{f}</span>
              {custom.includes(f) && <span className="rounded bg-accent-soft px-1 text-accent">{tr ? 'dosya' : 'file'}</span>}
              <span className="ml-auto opacity-0 group-hover:opacity-100"><CopyButton text={`font-family: "${f}";`} compact /></span>
            </div>
            <p className="truncate" style={{ fontFamily: `"${f}", system-ui`, fontSize: size, fontWeight: Number(weight), lineHeight: 1.25 }}>{text}</p>
          </div>
        ))}
      </Panel>
    </ToolBody>
  );
}

/** document.fonts.check returns true for unknown families too, so compare glyph widths against a fallback. */
function isInstalled(family: string) {
  const c = document.createElement('canvas').getContext('2d')!;
  const sample = 'mmmmmmmmmlli1WQ@';
  return ['monospace', 'serif'].some((base) => {
    c.font = `40px ${base}`;
    const w0 = c.measureText(sample).width;
    c.font = `40px "${family}", ${base}`;
    return c.measureText(sample).width !== w0;
  });
}
