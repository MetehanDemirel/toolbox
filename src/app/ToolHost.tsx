import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { m } from 'motion/react';
import { Star, TriangleAlert } from 'lucide-react';
import { toolById } from '@/tools/registry';
import { categoryNames, useI18n } from '@/lib/i18n';
import { pending } from '@/lib/pipes';
import { pushRecent, settings, toggleFavorite } from '@/lib/settings';
import { cx, IconButton, Segmented } from '@/design/ui';
import { toolHref } from '@/lib/href';
import { useLocation } from 'wouter';
import type { Capability, Payload, ToolProps } from '@/lib/types';

/** Tools that were merged into a bigger one: old links and favourites keep working. */
const MOVED: Record<string, string> = {
  'excel-studio': '/t/gridcraft',
  'pdf-organizer': '/t/pdfcraft/organize',
  'pdf-sign': '/t/pdfcraft/sign',
  'pdf-stamp': '/t/pdfcraft/numbers',
  'pdf-forms': '/t/pdfcraft/fill',
};

const cache = new Map<string, LazyExoticComponent<ComponentType<ToolProps>>>();

const capabilityCheck: Record<Capability, () => boolean> = {
  webcodecs: () => 'VideoEncoder' in window,
  sharedArrayBuffer: () => typeof SharedArrayBuffer !== 'undefined' && crossOriginIsolated,
  displayMedia: () => !!navigator.mediaDevices?.getDisplayMedia,
  camera: () => !!navigator.mediaDevices?.getUserMedia,
  mic: () => !!navigator.mediaDevices?.getUserMedia,
  clipboardRead: () => !!navigator.clipboard?.read,
  // the server enforces this too; LAN devices never reach native endpoints
  native: () => location.hostname === '127.0.0.1' || location.hostname === 'localhost',
  secureContext: () => isSecureContext && !!crypto.subtle,
};

export function ToolHost({ id, section }: { id: string; section?: string }) {
  const tool = toolById.get(id);
  const { t, L } = useI18n();
  const { favorites } = settings.use();
  const [, navigate] = useLocation();
  // consume a handed-off payload exactly once, when it targets this tool
  const [input, setInput] = useState<Payload | null>(null);
  // StrictMode (dev) runs effects twice; the second run must not wipe the payload the first one took
  const opened = useRef<string | null>(null);

  useEffect(() => {
    if (opened.current === id) return;
    opened.current = id;
    const p = pending.get();
    if (p.target === id && p.payload) {
      setInput(p.payload);
      pending.set((s) => ({ ...s, payload: null, target: null }));
    } else {
      setInput(null);
      pending.set({ payload: null, target: null, trail: [] });
    }
    if (tool) pushRecent(id);
  }, [id, tool]);

  // a new hand-off can arrive while we're already on this tool (smart paste onto the same tool)
  useEffect(
    () =>
      pending.subscribe(() => {
        const p = pending.get();
        if (p.target === id && p.payload) {
          setInput(p.payload);
          pending.set((s) => ({ ...s, payload: null, target: null }));
        }
      }),
    [id],
  );

  const Comp = useMemo(() => {
    if (!tool) return null;
    let c = cache.get(tool.id);
    if (!c) cache.set(tool.id, (c = lazy(tool.load)));
    return c;
  }, [tool]);

  if (!tool && MOVED[id]) {
    queueMicrotask(() => navigate(MOVED[id], { replace: true }));
    return null;
  }
  if (!tool || !Comp) return <div className="p-8 text-sm text-faint">{t('notFound')}</div>;

  const missing = (tool.requires ?? []).filter((c) => !capabilityCheck[c]());
  const sections = tool.sections ?? [];
  const activeSection = sections.find((s) => s.id === section)?.id ?? sections[0]?.id;
  const fav = favorites.includes(tool.id);

  return (
    <m.div
      key={tool.id}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.2, 0.9, 0.3, 1] }}
      className="flex min-h-full flex-col gap-4 p-4 lg:p-5"
    >
      <header className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface">
          <tool.icon size={17} className="text-accent" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-[15px] font-semibold tracking-tight">{L(tool.name)}</h1>
            <span className="text-2xs text-faint">{L(categoryNames[tool.category])}</span>
          </div>
          <p className="text-xs text-muted">{L(tool.desc)}</p>
        </div>
        <IconButton
          label={fav ? t('removeFav') : t('addFav')}
          className="ml-auto"
          onClick={() => toggleFavorite(tool.id)}
        >
          <Star size={15} className={cx(fav && 'fill-accent text-accent')} />
        </IconButton>
      </header>
      {missing.length > 0 && (
        <div className="flex items-center gap-2 rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
          <TriangleAlert size={14} /> {t('unsupported')} <code className="font-mono text-2xs">({missing.join(', ')})</code>
        </div>
      )}
      {sections.length > 0 && activeSection && (
        <div className="-mt-1 overflow-x-auto">
          <Segmented
            id={`sec-${tool.id}`}
            value={activeSection}
            onChange={(s) => navigate(toolHref(tool.id, s), { replace: true })}
            options={sections.map((s) => ({ value: s.id, label: L(s.name) }))}
          />
        </div>
      )}
      <Suspense fallback={<div className="animate-pulse text-xs text-faint">{t('loading')}</div>}>
        <Comp input={input} section={activeSection} />
      </Suspense>
    </m.div>
  );
}
