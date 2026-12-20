import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { fold } from '@/lib/fuzzy';
import { Button, CodeArea, CopyButton, cx, DownloadButton, Empty, IconButton, Input, Panel, SendTo, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { uuidV4 } from '@/tools/id-generator/core';
import { renderMarkdown } from '@/tools/markdown-studio/core';

interface Note {
  id: string;
  body: string;
  updated: number;
}

const KEY = 'notes.v1';
const titleOf = (n: Note) => n.body.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || '—';

export default function QuickNotes({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [preview, setPreview] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    void kvGet<Note[]>(KEY, []).then((n) => {
      setNotes(n);
      setSel(n[0]?.id ?? null);
    });
  }, []);

  const persist = (n: Note[]) => {
    setNotes(n);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void kvSet(KEY, n), 400);
  };

  const create = (body = '') => {
    const n = { id: uuidV4(), body, updated: Date.now() };
    persist([n, ...(notes ?? [])]);
    setSel(n.id);
    setPreview(false);
  };

  useEffect(() => {
    if (notes && input?.text) create(input.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, notes === null]);

  const list = useMemo(() => {
    const f = fold(q);
    return [...(notes ?? [])].sort((a, b) => b.updated - a.updated).filter((n) => !f || fold(n.body).includes(f));
  }, [notes, q]);
  const cur = notes?.find((n) => n.id === sel) ?? null;
  const html = useMemo(() => (preview && cur ? renderMarkdown(cur.body) : ''), [preview, cur]);

  if (!notes) return null;

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[260px_1fr]">
        <Panel className="min-h-0" bodyClassName="flex min-h-0 flex-col">
          <div className="flex gap-1 border-b border-line p-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Ara…' : 'Search…'} className="flex-1" />
            <IconButton label={tr ? 'Yeni not' : 'New note'} onClick={() => create()}>
              <Plus size={15} />
            </IconButton>
          </div>
          <div className="flex-1 overflow-auto p-1">
            {list.map((n) => (
              <button key={n.id} type="button" onClick={() => setSel(n.id)} className={cx('block w-full rounded-md px-2.5 py-2 text-left', n.id === sel ? 'bg-surface-2' : 'hover:bg-surface-2/50')}>
                <div className="truncate text-[12.5px]">{titleOf(n)}</div>
                <div className="text-2xs text-faint">{new Date(n.updated).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' })}</div>
              </button>
            ))}
            {list.length === 0 && <Empty>{tr ? 'Not yok' : 'No notes'}</Empty>}
          </div>
        </Panel>
        {cur ? (
          <Panel
            label={titleOf(cur)}
            actions={
              <>
                <IconButton label={preview ? (tr ? 'Düzenle' : 'Edit') : tr ? 'Önizle' : 'Preview'} onClick={() => setPreview(!preview)}>
                  {preview ? <Pencil size={14} /> : <Eye size={14} />}
                </IconButton>
                <CopyButton text={cur.body} compact />
                <DownloadButton data={() => cur.body} filename={`${titleOf(cur).replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'not'}.md`} />
                <SendTo payload={() => ({ type: 'text', text: cur.body })} />
                <IconButton
                  label={tr ? 'Sil' : 'Delete'}
                  onClick={() => {
                    if (!confirm(tr ? 'Not silinsin mi?' : 'Delete this note?')) return;
                    const rest = notes.filter((n) => n.id !== cur.id);
                    persist(rest);
                    setSel(rest[0]?.id ?? null);
                  }}
                >
                  <Trash2 size={14} />
                </IconButton>
              </>
            }
          >
            {preview ? (
              <article className="md-prose h-full overflow-auto p-4" dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <CodeArea
                autoFocus
                value={cur.body}
                onChange={(e) => persist(notes.map((n) => (n.id === cur.id ? { ...n, body: e.target.value, updated: Date.now() } : n)))}
                placeholder={tr ? '# Başlık\n\nYazmaya başlayın…' : '# Title\n\nStart writing…'}
                className="font-sans text-[14px]"
              />
            )}
          </Panel>
        ) : (
          <Panel>
            <Empty>
              <Button variant="accent" onClick={() => create()}>
                <Plus size={13} /> {tr ? 'İlk notu oluştur' : 'Create your first note'}
              </Button>
            </Empty>
          </Panel>
        )}
      </div>
    </ToolBody>
  );
}
