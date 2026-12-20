import { useEffect, useMemo, useState } from 'react';
import { Check, Download, FolderOpen, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { allow, consent, loadPipeline, MODELS } from '@/lib/ai';
import { kvSet } from '@/lib/storage';
import { Button, cx, formatBytes, IconButton, Status, Toolbar } from './ui';

const MP_WASM = '@mediapipe/tasks-vision@1.5.0/wasm';

/** Everything optional the app can download, in one list. */
const ITEMS = [
  ...Object.entries(MODELS).map(([key, m]) => ({ key, kind: 'hf' as const, id: m.id, name: m.name, mb: m.mb, license: m.license })),
  { key: 'faces', kind: 'cdn' as const, id: '@mediapipe', name: { tr: 'Yüz bulma çalışma ortamı', en: 'Face detection runtime' }, mb: 9, license: 'Apache-2.0' },
];
type Item = (typeof ITEMS)[number];

interface Cached { id: string; kind: 'hf' | 'cdn'; size: number }

async function fetchList(): Promise<{ root: string; items: Cached[] } | null> {
  try {
    const r = await fetch('/api/models/list');
    return r.ok ? r.json() : null;
  } catch {
    return null;
  }
}

/** Download one item fully (pipelines fetch every file they need on load). */
async function fetchItem(it: Item, onProgress: (f: number) => void) {
  allow(it.key);
  if (it.key === 'faces') {
    const files = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];
    for (const [i, f] of files.entries()) {
      const r = await fetch(`/api/models/cdn/${MP_WASM}/${f}`);
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      await r.arrayBuffer();
      onProgress((i + 1) / files.length);
    }
    return;
  }
  const seen: Record<string, [number, number]> = {};
  await loadPipeline(it.key as keyof typeof MODELS, (p) => {
    seen[p.file] = [p.loaded, p.total];
    const all = Object.values(seen);
    const t = all.reduce((a, [, x]) => a + x, 0);
    onProgress(t ? all.reduce((a, [x]) => a + x, 0) / t : 0);
  });
  onProgress(1);
}

export function DownloadsManager() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [cached, setCached] = useState<{ root: string; items: Cached[] } | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const agreed = consent.use();

  const refresh = () => void fetchList().then(setCached);
  useEffect(refresh, []);

  const sizeOf = (it: Item) => (cached?.items ?? []).filter((c) => c.kind === it.kind && (c.id === it.id || c.id.startsWith(it.id))).reduce((a, c) => a + c.size, 0);
  const isDone = (it: Item) => sizeOf(it) > it.mb * 1024 * 1024 * 0.5;
  const runtime = (cached?.items ?? []).filter((c) => c.kind === 'cdn' && c.id.startsWith('onnxruntime')).reduce((a, c) => a + c.size, 0);
  const total = (cached?.items ?? []).reduce((a, c) => a + c.size, 0);
  const pending = useMemo(() => ITEMS.filter((it) => !isDone(it)), [cached]);

  const download = async (list: Item[]) => {
    setRunning(true);
    for (const it of list) {
      setProgress((p) => ({ ...p, [it.key]: 0 }));
      try {
        await fetchItem(it, (f) => setProgress((p) => ({ ...p, [it.key]: f })));
      } catch (e) {
        setErrors((x) => ({ ...x, [it.key]: e instanceof Error ? e.message : String(e) }));
      }
      refresh();
    }
    setRunning(false);
    setSel(new Set());
  };

  const remove = async (it: Item) => {
    const targets = (cached?.items ?? []).filter((c) => c.kind === it.kind && (c.id === it.id || c.id.startsWith(it.id)));
    for (const c of targets) await fetch('/api/models/delete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: c.kind, id: c.id }) });
    const next = agreed.filter((k) => k !== it.key);
    consent.set(next);
    void kvSet('ai-consent', next);
    setProgress((p) => ({ ...p, [it.key]: 0 }));
    refresh();
  };

  if (!cached) return <p className="text-xs text-faint">{tr ? 'İndirilebilir içerik yalnızca toolbox uygulaması çalışırken yönetilebilir.' : 'Downloads can be managed while the toolbox app is running.'}</p>;

  const selected = ITEMS.filter((it) => sel.has(it.key));
  const selMb = selected.reduce((a, it) => a + it.mb, 0);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">{tr ? 'Yapay zekâ araçlarının modelleri isteğe bağlıdır. İsterseniz hepsini şimdi indirip internetsiz kullanıma hazırlayın; ya da araç ilk açıldığında tek tek indirilir.' : 'AI models are optional. Download them all now to be ready offline, or let each tool fetch its own on first use.'}</p>
      <Toolbar>
        <Button variant="accent" disabled={running || !pending.length} onClick={() => void download(pending)}><Download size={13} /> {tr ? `Hepsini indir (~${pending.reduce((a, i) => a + i.mb, 0)} MB)` : `Download all (~${pending.reduce((a, i) => a + i.mb, 0)} MB)`}</Button>
        <Button disabled={running || !selected.length} onClick={() => void download(selected)}>{tr ? `Seçilenleri indir (${selected.length} · ~${selMb} MB)` : `Download selected (${selected.length} · ~${selMb} MB)`}</Button>
        <IconButton label={tr ? 'Klasörü aç' : 'Open folder'} onClick={() => void fetch('/api/native/reveal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: cached.root }) })}><FolderOpen size={14} /></IconButton>
        <Status items={[`${tr ? 'Kullanılan' : 'Used'} ${formatBytes(total)}`, runtime > 0 && `${tr ? 'çalışma ortamı' : 'runtime'} ${formatBytes(runtime)}`]} />
      </Toolbar>
      <div className="flex flex-col divide-y divide-line rounded-md border border-line">
        {ITEMS.map((it) => {
          const done = isDone(it);
          const p = progress[it.key];
          const busy = p !== undefined && p < 1 && running;
          return (
            <label key={it.key} className={cx('flex items-center gap-3 px-3 py-2 text-xs', !done && 'cursor-pointer hover:bg-surface-2/50')}>
              {done ? <Check size={14} className="text-ok" aria-label={tr ? 'İndirildi' : 'Downloaded'} /> : <input type="checkbox" checked={sel.has(it.key)} disabled={running} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(it.key)) n.delete(it.key); else n.add(it.key); return n; })} className="accent-(--accent)" />}
              <span className="flex-1">
                {it.name[lang]}
                <span className="ml-2 text-2xs text-faint">{it.license}</span>
                {errors[it.key] && <span className="ml-2 text-2xs text-err">{errors[it.key]}</span>}
              </span>
              {busy && <span className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-accent" style={{ width: `${Math.max(3, p * 100)}%` }} /></span>}
              <span className="w-20 text-right font-mono text-2xs text-muted">{done ? formatBytes(sizeOf(it)) : `~${it.mb} MB`}</span>
              {done ? <IconButton label={tr ? 'Sil' : 'Delete'} onClick={(e) => { e.preventDefault(); void remove(it); }}><Trash2 size={13} /></IconButton> : <span className="w-7" />}
            </label>
          );
        })}
        <div className="flex items-center gap-3 px-3 py-2 text-xs text-muted">
          <Check size={14} className="text-ok" />
          <span className="flex-1">{tr ? 'OCR (Türkçe + İngilizce) ve uygulamanın geri kalanı' : 'OCR (Turkish + English) and the rest of the app'}</span>
          <span className="text-2xs text-faint">{tr ? 'dahil' : 'built in'}</span>
        </div>
      </div>
    </div>
  );
}
