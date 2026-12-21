import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useLocation } from 'wouter';
import { FileInput, X } from 'lucide-react';
import { suggestTools, handOff, payloadFrom, type Detected } from '@/lib/pipes';
import { toolHref } from '@/lib/href';
import { useI18n } from '@/lib/i18n';
import { cx, formatBytes, IconButton, Kbd } from '@/design/ui';
import type { DetectInput } from '@/lib/types';
import { smartInput } from './uiState';

const isEditable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/**
 * Global smart routing: paste (outside of a text field) or drop anything on the window and get
 * a ranked list of tools that understand it. Enter opens the top match with the input prefilled.
 */
export function SmartDrop() {
  const input = smartInput.use();
  const { t, L } = useI18n();
  const [, navigate] = useLocation();
  const [dragging, setDragging] = useState(false);
  const [sel, setSel] = useState(0);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return;
      const files = [...(e.clipboardData?.files ?? [])];
      const text = e.clipboardData?.getData('text/plain');
      if (!files.length && !text?.trim()) return;
      e.preventDefault();
      smartInput.set(files.length ? { files } : { text: text! });
    };
    let depth = 0;
    const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const onOver = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const onDrop = (e: DragEvent) => {
      depth = 0;
      setDragging(false);
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!files.length || e.defaultPrevented) return;
      e.preventDefault();
      smartInput.set({ files });
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  const matches = useMemo(() => (input ? suggestTools(input) : []), [input]);
  useEffect(() => setSel(0), [input]);

  const open = (m: Detected, inp: DetectInput) => {
    const p = payloadFrom(inp);
    if (p) handOff(p, m.tool.id);
    smartInput.set(null);
    navigate(toolHref(m.tool.id, m.section?.id));
  };

  useEffect(() => {
    if (!input) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') smartInput.set(null);
      else if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, matches.length - 1));
      else if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0));
      else if (e.key === 'Enter' && matches[sel]) open(matches[sel], input);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, matches, sel]);

  const summary = input?.files?.length
    ? input.files.length === 1
      ? `${input.files[0].name} · ${formatBytes(input.files[0].size)}`
      : `${input.files.length} files · ${formatBytes(input.files.reduce((a, f) => a + f.size, 0))}`
    : (input?.text ?? '').slice(0, 120).replace(/\s+/g, ' ');

  return (
    <>
      <AnimatePresence>
        {dragging && (
          <m.div
            className="pointer-events-none fixed inset-2 z-50 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-accent-soft"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
          >
            <span className="rounded-md bg-surface px-3 py-1.5 text-xs shadow-pop">{t('dropHere')}</span>
          </m.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {input && (
          <m.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
            className="fixed bottom-4 left-1/2 z-50 w-[min(560px,92vw)] -translate-x-1/2 overflow-hidden rounded-xl bg-surface shadow-pop"
          >
            <div className="flex items-center gap-2 border-b border-line px-3 py-2">
              <FileInput size={14} className="shrink-0 text-accent" />
              <span className="truncate font-mono text-2xs text-muted">{summary}</span>
              <IconButton label="Close" className="ml-auto" onClick={() => smartInput.set(null)}>
                <X size={13} />
              </IconButton>
            </div>
            <div className="p-1.5">
              <div className="px-2 pb-1 pt-0.5 text-xs text-faint">{t('suggested')}</div>
              {matches.length === 0 && <div className="px-2 py-2 text-xs text-faint">{t('noMatch')}</div>}
              {matches.map((m, i) => (
                <button
                  key={m.tool.id + (m.section?.id ?? '')}
                  type="button"
                  onMouseEnter={() => setSel(i)}
                  onClick={() => open(m, input)}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs',
                    i === sel ? 'bg-surface-2 text-fg' : 'text-muted',
                  )}
                >
                  <m.tool.icon size={15} className={i === sel ? 'text-accent' : 'text-faint'} />
                  <span>{m.section ? L(m.section.name) : L(m.tool.name)}</span>
                  <span className="truncate text-faint">{m.section ? L(m.tool.name) : L(m.tool.desc)}</span>
                  {m.score > 0 && <span className="ml-auto shrink-0 font-mono text-2xs text-faint">{Math.round(m.score * 100)}%</span>}
                  {i === sel && (
                    <span className={m.score > 0 ? '' : 'ml-auto'}>
                      <Kbd>↵</Kbd>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
