import { useEffect, useState } from 'react';
import { Pin, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, Empty, IconButton, Input, Kbd, Panel, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { kvGet, kvSet } from '@/lib/storage';
import { nget, npost } from '@/lib/native';
import { announce } from '@/lib/a11y';
import type { ToolProps } from '@/lib/types';

interface Clip { t: number; text: string }

export default function ClipboardHistory(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data, error, reload } = useNative(() => nget<{ enabled: boolean; items: Clip[] }>('clipboard'), []);
  const [q, setQ] = useState('');
  const [pinned, setPinned] = useState<string[]>([]);
  const [sel, setSel] = useState(0);

  useEffect(() => {
    void kvGet<string[]>('clipboard-pins', []).then(setPinned);
  }, []);
  // Refresh while open so new copies appear.
  useEffect(() => {
    const id = setInterval(() => void reload(), 2000);
    return () => clearInterval(id);
  }, [reload]);

  const toggle = async (enabled: boolean) => {
    await npost('clipboard/settings', { enabled });
    void reload();
  };
  const copy = async (text: string) => {
    await npost('clipboard', { text });
    announce(tr ? 'Kopyalandı' : 'Copied');
  };
  const pin = (text: string) => {
    const p = pinned.includes(text) ? pinned.filter((x) => x !== text) : [text, ...pinned];
    setPinned(p);
    void kvSet('clipboard-pins', p);
  };

  const items = [...pinned.map((text) => ({ t: 0, text, pinned: true })), ...(data?.items ?? []).filter((c) => !pinned.includes(c.text)).map((c) => ({ ...c, pinned: false }))].filter((c) => !q || c.text.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
      if (e.key === 'ArrowDown') setSel((s) => Math.min(items.length - 1, s + 1));
      else if (e.key === 'ArrowUp') setSel((s) => Math.max(0, s - 1));
      else if (e.key === 'Enter' && items[sel]) void copy(items[sel].text);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <ToolBody>
      <NativeErrorBox error={error} />
      {data && (
        <Panel bodyClassName="flex flex-col gap-2 p-3">
          <Toggle checked={data.enabled} onChange={(v) => void toggle(v)} label={tr ? 'Pano geçmişini kaydet (yalnızca bellekte; uygulama kapanınca silinir)' : 'Record clipboard history (memory only; cleared when the app quits)'} />
          <p className="flex items-center gap-1 text-2xs text-faint">
            {tr ? 'Açıkken her yerden' : 'When on, open it from anywhere with'} <Kbd>Alt</Kbd>+<Kbd>Shift</Kbd>+<Kbd>V</Kbd>. {tr ? 'Parola yöneticilerinden kopyalananlar da kaydedilebilir; gerektiğinde kapatın.' : 'Copies from password managers may be recorded too; switch it off when needed.'}
          </p>
        </Panel>
      )}
      <Toolbar>
        <Input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder={tr ? 'Ara… (↑↓ ve Enter ile kopyala)' : 'Search… (↑↓ and Enter to copy)'} className="w-80" />
        <Button variant="ghost" onClick={() => void npost('clipboard/settings', { clear: true }).then(() => reload())}>{tr ? 'Geçmişi temizle' : 'Clear history'}</Button>
        <Status items={[`${data?.items.length ?? 0} ${tr ? 'öğe' : 'items'}`, pinned.length > 0 && `${pinned.length} ${tr ? 'sabit' : 'pinned'}`]} />
      </Toolbar>
      {data && !items.length && <Empty>{data.enabled ? (tr ? 'Henüz bir şey kopyalanmadı' : 'Nothing copied yet') : tr ? 'Geçmiş kapalı' : 'History is off'}</Empty>}
      <Panel bodyClassName="divide-y divide-line overflow-auto">
        {items.map((c, i) => (
          <div key={`${c.t}-${i}`} className={`group flex items-start gap-2 px-3 py-2 ${i === sel ? 'bg-surface-2' : ''}`}>
            <button type="button" onClick={() => void copy(c.text)} className="min-w-0 flex-1 text-left">
              <p className="line-clamp-3 whitespace-pre-wrap break-all font-mono text-xs">{c.text}</p>
              <p className="mt-0.5 text-2xs text-faint">{c.pinned ? (tr ? 'Sabitlendi' : 'Pinned') : new Date(c.t).toLocaleTimeString(tr ? 'tr-TR' : 'en-GB')} · {c.text.length} {tr ? 'karakter' : 'chars'}</p>
            </button>
            <IconButton label={c.pinned ? (tr ? 'Sabitlemeyi kaldır' : 'Unpin') : tr ? 'Sabitle' : 'Pin'} onClick={() => pin(c.text)}><Pin size={12} className={c.pinned ? 'fill-current text-accent' : ''} /></IconButton>
            {!c.pinned && <IconButton label={tr ? 'Sil' : 'Delete'} onClick={() => void npost('clipboard/settings', { remove: c.t }).then(() => reload())}><Trash2 size={12} /></IconButton>}
          </div>
        ))}
      </Panel>
    </ToolBody>
  );
}
