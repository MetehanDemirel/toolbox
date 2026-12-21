import { useBusy } from '@/design/useBusy';
import { useMemo, useState } from 'react';
import { FolderOpen, FolderSearch, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, formatBytes, NumField, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox } from '@/design/native-ui';
import { npost, pickPaths, reveal } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

interface Group { size: number; hash: string; files: string[] }

export default function DuplicateFinder(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [folders, setFolders] = useState<string[]>([]);
  const [minKb, setMinKb] = useState(10);
  const [res, setRes] = useState<{ scanned: number; groups: Group[] } | null>(null);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useBusy();
  const [error, setError] = useState<unknown>(null);
  const [msg, setMsg] = useState('');

  const add = async () => {
    const [p] = await pickPaths('folder').catch((e) => (setError(e), []));
    if (p) setFolders((f) => [...new Set([...f, p])]);
  };
  const scan = async () => {
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const r = await npost<{ scanned: number; groups: Group[] }>('duplicates', { paths: folders, min_size: minKb * 1024 });
      setRes(r);
      setMarked(new Set());
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  /** Keep one file per group, chosen by rule; mark the rest. */
  const autoMark = (keep: 'shortest' | 'oldest-path' | 'first') => {
    const m = new Set<string>();
    for (const g of res?.groups ?? []) {
      const sorted = keep === 'shortest' ? [...g.files].sort((a, b) => a.length - b.length) : keep === 'oldest-path' ? [...g.files].sort() : g.files;
      sorted.slice(1).forEach((f) => m.add(f));
    }
    setMarked(m);
  };

  const wasted = useMemo(() => (res?.groups ?? []).reduce((a, g) => a + g.size * (g.files.length - 1), 0), [res]);
  const markedSize = useMemo(() => (res?.groups ?? []).reduce((a, g) => a + g.files.filter((f) => marked.has(f)).length * g.size, 0), [res, marked]);

  const trash = async () => {
    const r = await npost<{ ok: boolean }[]>('trash', { paths: [...marked] });
    setMsg(tr ? `${r.filter((x) => x.ok).length} dosya Geri Dönüşüm Kutusu’na taşındı` : `${r.filter((x) => x.ok).length} files moved to the Recycle Bin`);
    await scan();
  };

  return (
    <ToolBody>
      <Toolbar>
        <Button onClick={() => void add()}><FolderOpen size={13} /> {tr ? 'Klasör ekle' : 'Add folder'}</Button>
        {folders.map((f) => (
          <Button key={f} variant="ghost" onClick={() => setFolders((x) => x.filter((y) => y !== f))} title={tr ? 'Kaldır' : 'Remove'} className="max-w-72 truncate font-mono text-2xs">{f} ×</Button>
        ))}
      </Toolbar>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'En küçük boyut (KB)' : 'Min size (KB)'} value={minKb} onChange={setMinKb} className="w-20" />
        <Button variant="accent" disabled={!folders.length || busy} onClick={() => void scan()}><FolderSearch size={13} /> {busy ? (tr ? 'Taranıyor…' : 'Scanning…') : tr ? 'Kopyaları bul' : 'Find duplicates'}</Button>
        {res && <Status items={[`${res.scanned} ${tr ? 'dosya tarandı' : 'files scanned'}`, `${res.groups.length} ${tr ? 'grup' : 'groups'}`, `${formatBytes(wasted)} ${tr ? 'boşa' : 'wasted'}`]} />}
      </Toolbar>
      <NativeErrorBox error={error} />
      {res && res.groups.length > 0 && (
        <>
          <Toolbar>
            <span className="text-2xs text-faint">{tr ? 'Her gruptan birini tut:' : 'Keep one per group:'}</span>
            <Segmented id="keep" value={'' as 'first'} onChange={autoMark} options={[{ value: 'shortest', label: tr ? 'En kısa yol' : 'Shortest path' }, { value: 'oldest-path', label: tr ? 'Alfabetik ilk' : 'First A–Z' }, { value: 'first', label: tr ? 'İlk bulunan' : 'First found' }]} />
            <Button variant="accent" className="bg-err text-white" disabled={!marked.size} onClick={() => void trash()}><Trash2 size={13} /> {tr ? `Çöpe taşı (${marked.size} · ${formatBytes(markedSize)})` : `Move to bin (${marked.size} · ${formatBytes(markedSize)})`}</Button>
            {msg && <Status tone="ok" items={[msg]} />}
          </Toolbar>
          <Panel bodyClassName="divide-y divide-line overflow-auto">
            {res.groups.slice(0, 300).map((g) => (
              <div key={g.hash} className="px-3 py-2">
                <p className="mb-1 font-mono text-2xs text-faint">{formatBytes(g.size)} × {g.files.length}</p>
                {g.files.map((f) => (
                  <label key={f} className={cx('flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs hover:bg-surface-2', marked.has(f) && 'text-err line-through')}>
                    <input type="checkbox" checked={marked.has(f)} onChange={() => setMarked((m) => { const n = new Set(m); if (n.has(f)) n.delete(f); else n.add(f); return n; })} className="accent-(--err)" />
                    <span className="flex-1 truncate font-mono text-2xs">{f}</span>
                    <button type="button" onClick={(e) => { e.preventDefault(); void reveal(f); }} className="text-2xs text-faint hover:text-accent">{tr ? 'Göster' : 'Reveal'}</button>
                  </label>
                ))}
              </div>
            ))}
          </Panel>
        </>
      )}
      {res && !res.groups.length && <Status tone="ok" items={[tr ? 'Kopya dosya bulunamadı' : 'No duplicate files found']} />}
    </ToolBody>
  );
}
