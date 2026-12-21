/**
 * Shared shell for the Craft apps: a start screen (new from template, open a file, recent
 * documents), a document header with an editable title, autosave, and a simple menu bar.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronDown, Clock, FilePlus2, FolderOpen, Loader2, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { hasServer } from '@/lib/storage';
import { Button, cx, IconButton, Kbd } from './ui';

export interface DocMeta {
  id: string;
  title: string;
  updated: number;
  size?: number;
}

const lsKey = (app: string) => `toolbox:craft:${app}`;
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Documents of one Craft app: on disk through the app, or in localStorage without it. */
export const docStore = {
  async list(app: string): Promise<DocMeta[]> {
    if (await hasServer()) {
      const r = await fetch(`/api/docs/${app}`);
      return r.ok ? r.json() : [];
    }
    try {
      return JSON.parse(localStorage.getItem(lsKey(app)) ?? '[]');
    } catch {
      return [];
    }
  },
  async read(app: string, id: string): Promise<string | null> {
    if (await hasServer()) {
      const r = await fetch(`/api/docs/${app}/${id}`);
      return r.ok ? r.text() : null;
    }
    return localStorage.getItem(`${lsKey(app)}:${id}`);
  },
  async write(app: string, id: string, title: string, body: string) {
    if (await hasServer()) {
      const r = await fetch(`/api/docs/${app}/${id}?title=${encodeURIComponent(title)}`, { method: 'PUT', body });
      if (!r.ok) throw new Error(`save failed (${r.status})`);
      return;
    }
    localStorage.setItem(`${lsKey(app)}:${id}`, body);
    const list = (await docStore.list(app)).filter((d) => d.id !== id);
    localStorage.setItem(lsKey(app), JSON.stringify([{ id, title, updated: Date.now() }, ...list]));
  },
  /** Binary payloads (video, audio) for apps whose projects reference media files. Needs the app. */
  async writeBlob(app: string, id: string, title: string, body: Blob) {
    const r = await fetch(`/api/docs/${app}/${id}?title=${encodeURIComponent(title)}`, { method: 'PUT', body });
    if (!r.ok) throw new Error(`save failed (${r.status})`);
  },
  async readBlob(app: string, id: string): Promise<Blob | null> {
    const r = await fetch(`/api/docs/${app}/${id}`).catch(() => null);
    return r?.ok ? r.blob() : null;
  },
  async remove(app: string, id: string) {
    if (await hasServer()) await fetch(`/api/docs/${app}/${id}`, { method: 'DELETE' });
    else {
      localStorage.removeItem(`${lsKey(app)}:${id}`);
      localStorage.setItem(lsKey(app), JSON.stringify((await docStore.list(app)).filter((d) => d.id !== id)));
    }
  },
};

export interface Template<T> {
  id: string;
  name: { tr: string; en: string };
  make: () => T;
  /** small preview drawn on the card */
  preview?: ReactNode;
}

export interface CraftProps<T> {
  app: string;
  icon: ReactNode;
  name: string;
  templates: Template<T>[];
  /** file types the Open button accepts, e.g. ".docx,.txt" */
  accept: string;
  /** turn an opened file into a document; return null to reject */
  importFile: (f: File) => Promise<{ title: string; doc: T } | null>;
  serialize?: (d: T) => string;
  parse?: (s: string) => T;
  /** files handed over by Send to / smart paste */
  incoming?: File[];
  children: (ctx: { doc: T; setDoc: (d: T | ((p: T) => T)) => void; title: string; setTitle: (t: string) => void; close: () => void }) => ReactNode;
}

/** Start screen + open document with autosave. */
export function CraftApp<T>(p: CraftProps<T>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const ser = p.serialize ?? JSON.stringify;
  const par = p.parse ?? (JSON.parse as (s: string) => T);
  const [recents, setRecents] = useState<DocMeta[]>([]);
  const [open, setOpen] = useState<{ id: string; title: string; doc: T } | null>(null);
  const [state, setState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [err, setErr] = useState('');
  const fileIn = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(open);
  latest.current = open;

  const refresh = useCallback(() => void docStore.list(p.app).then(setRecents), [p.app]);
  useEffect(refresh, [refresh]);

  const flush = useCallback(async () => {
    const o = latest.current;
    if (!o) return;
    setState('saving');
    try {
      await docStore.write(p.app, o.id, o.title, ser(o.doc));
      setState('saved');
    } catch (e) {
      setState('error');
      setErr((e as Error).message);
    }
  }, [p.app, ser]);

  // autosave a moment after the last change, and when leaving
  const touch = () => {
    setState('dirty');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  };
  useEffect(() => () => {
    clearTimeout(timer.current);
    void flush();
  }, [flush]);

  const importFiles = async (files: File[]) => {
    setErr('');
    for (const f of files) {
      const r = await p.importFile(f).catch((e) => (setErr(String(e?.message ?? e)), null));
      if (r) {
        const id = newId();
        setOpen({ id, title: r.title, doc: r.doc });
        await docStore.write(p.app, id, r.title, ser(r.doc));
        refresh();
        return;
      }
    }
  };
  useEffect(() => {
    if (p.incoming?.length) void importFiles(p.incoming);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.incoming]);

  if (open)
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <IconButton
            label={tr ? 'Belgeler' : 'Documents'}
            onClick={async () => {
              clearTimeout(timer.current);
              await flush();
              setOpen(null);
              refresh();
            }}
          >
            <ArrowLeft size={15} />
          </IconButton>
          <span className="text-muted">{p.icon}</span>
          <input
            value={open.title}
            onChange={(e) => {
              setOpen({ ...open, title: e.target.value });
              touch();
            }}
            className="min-w-0 max-w-96 flex-1 rounded-md bg-transparent px-1.5 py-0.5 text-sm font-medium outline-none hover:bg-surface-2 focus:bg-surface-2"
          />
          <span className={cx('ml-auto flex items-center gap-1 text-2xs', state === 'error' ? 'text-err' : 'text-faint')} title={err}>
            {state === 'saving' ? <Loader2 size={11} className="animate-spin" /> : state === 'saved' ? <Check size={11} /> : null}
            {state === 'saved' ? (tr ? 'Kaydedildi' : 'Saved') : state === 'saving' ? (tr ? 'Kaydediliyor' : 'Saving') : state === 'dirty' ? (tr ? 'Değişti' : 'Edited') : tr ? 'Kaydedilemedi' : 'Not saved'}
          </span>
        </div>
        {p.children({
          doc: open.doc,
          setDoc: (d) => {
            setOpen((o) => (o ? { ...o, doc: typeof d === 'function' ? (d as (p: T) => T)(o.doc) : d } : o));
            touch();
          },
          title: open.title,
          setTitle: (t) => {
            setOpen((o) => (o ? { ...o, title: t } : o));
            touch();
          },
          close: () => setOpen(null),
        })}
      </div>
    );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-xs font-medium text-muted">
          <FilePlus2 size={13} /> {tr ? 'Yeni' : 'New'}
        </h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
          {p.templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                const id = newId();
                const title = t.id === 'blank' ? (tr ? `Adsız ${p.name}` : `Untitled ${p.name}`) : t.name[lang];
                setOpen({ id, title, doc: t.make() });
                setState('dirty');
                clearTimeout(timer.current);
                timer.current = setTimeout(() => void flush(), 300);
              }}
              className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface text-left transition-colors hover:border-accent"
            >
              <span className="grid aspect-[4/3] place-items-center overflow-hidden bg-sunken text-faint group-hover:text-accent">{t.preview ?? p.icon}</span>
              <span className="px-2.5 py-1.5 text-xs">{t.name[lang]}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => fileIn.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line text-xs text-muted hover:border-accent hover:text-fg"
          >
            <FolderOpen size={20} />
            {tr ? 'Dosya aç' : 'Open a file'}
            <span className="font-mono text-2xs text-faint">{p.accept.replaceAll(',', ' ')}</span>
          </button>
          <input ref={fileIn} type="file" accept={p.accept} className="hidden" onChange={(e) => (e.target.files && void importFiles([...e.target.files]), (e.target.value = ''))} />
        </div>
        {err && <p className="text-2xs text-err">{err}</p>}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-xs font-medium text-muted">
          <Clock size={13} /> {tr ? 'Son belgeler' : 'Recent'}
        </h2>
        {recents.length === 0 ? (
          <p className="text-2xs text-faint">{tr ? 'Henüz belge yok. Belgeler otomatik kaydedilir.' : 'No documents yet. Documents save automatically.'}</p>
        ) : (
          <div className="divide-y divide-line rounded-lg border border-line">
            {recents.map((d) => (
              <div key={d.id} className="group flex items-center gap-3 px-3 py-2 hover:bg-surface-2">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  onClick={async () => {
                    const s = await docStore.read(p.app, d.id);
                    if (s == null) return setErr(tr ? 'Belge açılamadı' : 'Could not open the document');
                    try {
                      setOpen({ id: d.id, title: d.title, doc: par(s) });
                      setState('saved');
                    } catch {
                      setErr(tr ? 'Belge bozuk' : 'The document is damaged');
                    }
                  }}
                >
                  <span className="text-muted">{p.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-xs">{d.title || (tr ? 'Adsız' : 'Untitled')}</span>
                  <span className="font-mono text-2xs text-faint">{new Date(d.updated).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </button>
                <IconButton
                  label={tr ? 'Sil' : 'Delete'}
                  className="opacity-0 group-hover:opacity-100"
                  onClick={() => confirm(tr ? `“${d.title}” silinsin mi?` : `Delete “${d.title}”?`) && void docStore.remove(p.app, d.id).then(refresh)}
                >
                  <Trash2 size={13} />
                </IconButton>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ── menu bar ─────────────────────────────────────────────── */

export interface MenuItem {
  label: string;
  keys?: string;
  run: () => void;
  disabled?: boolean;
  checked?: boolean;
}
export type Menu = { label: string; items: (MenuItem | 'sep')[] };

/** File / Edit / … menus, opened by click and then hover, like a desktop app. */
export function MenuBar({ menus, right }: { menus: Menu[]; right?: ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open == null) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(null);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="flex items-center gap-0.5 py-1">
      {menus.map((m, i) => (
        <div key={m.label} className="relative">
          <button
            type="button"
            onClick={() => setOpen(open === i ? null : i)}
            onMouseEnter={() => open != null && setOpen(i)}
            className={cx('flex h-7 items-center gap-0.5 rounded-md px-2 text-xs', open === i ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
          >
            {m.label}
            <ChevronDown size={11} className="opacity-50" />
          </button>
          {open === i && (
            <div className="absolute left-0 top-full z-40 mt-1 min-w-56 rounded-lg border border-line bg-surface p-1 shadow-pop">
              {m.items.map((it, j) =>
                it === 'sep' ? (
                  <div key={j} className="mx-2 my-1 h-px bg-line" />
                ) : (
                  <button
                    key={j}
                    type="button"
                    disabled={it.disabled}
                    onClick={() => {
                      setOpen(null);
                      it.run();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-fg disabled:opacity-35"
                  >
                    <span className="w-3">{it.checked ? <Check size={12} /> : null}</span>
                    <span className="flex-1">{it.label}</span>
                    {it.keys && <Kbd>{it.keys}</Kbd>}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
      <div className="ml-auto flex items-center gap-1">{right}</div>
    </div>
  );
}

/** Square toggle button for editor toolbars. */
export function ToolBtn({ label, active, onClick, children, disabled }: { label: string; active?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cx('grid size-8 shrink-0 place-items-center rounded-md transition-colors disabled:opacity-30', active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}
    >
      {children}
    </button>
  );
}

export const Sep = () => <span className="mx-1 h-5 w-px shrink-0 bg-line" />;

/** Undo/redo history for an immutable document value. */
export function useHistory<T>(value: T, set: (v: T) => void) {
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const [, bump] = useState(0);
  return {
    commit(next: T) {
      past.current = [...past.current.slice(-99), value];
      future.current = [];
      set(next);
      bump((n) => n + 1);
    },
    undo() {
      const prev = past.current.pop();
      if (prev === undefined) return;
      future.current.push(value);
      set(prev);
      bump((n) => n + 1);
    },
    redo() {
      const next = future.current.pop();
      if (next === undefined) return;
      past.current.push(value);
      set(next);
      bump((n) => n + 1);
    },
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}

export { Button };
