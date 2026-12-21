import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Check, Columns2, Copy, Download, Upload, ArrowRight, X, TriangleAlert } from 'lucide-react';
import { openBeside } from '@/app/wsStore';
import { announce } from '@/lib/a11y';
import { useLocation } from 'wouter';
import { useI18n } from '@/lib/i18n';
import { consumers, handOff } from '@/lib/pipes';
import type { Payload } from '@/lib/types';
import { parseNum } from '@/lib/format';
import { saveFile } from '@/lib/jobs';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ── Buttons ─────────────────────────────────────────────── */

type BtnVariant = 'ghost' | 'solid' | 'accent';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium select-none whitespace-nowrap ' +
  'transition-[background,color,box-shadow,transform] duration-100 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none';
const btnVariants: Record<BtnVariant, string> = {
  ghost: 'text-muted hover:text-fg hover:bg-surface-2',
  solid: 'bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--line-strong)]',
  accent: 'bg-accent text-accent-fg hover:brightness-105',
};

export function Button({
  variant = 'solid',
  className,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return <button type="button" className={cx(btnBase, btnVariants[variant], className)} {...p} />;
}

export function IconButton({ label, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-grid place-items-center size-7 rounded-md text-muted hover:text-fg hover:bg-surface-2 transition-colors active:scale-95',
        className,
      )}
      {...p}
    />
  );
}

export const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-sm border border-line px-1 font-mono text-[10px] text-faint">
    {children}
  </kbd>
);

/* ── Layout ──────────────────────────────────────────────── */

export function Panel({
  label,
  actions,
  children,
  className,
  bodyClassName,
}: {
  label?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cx('flex min-h-0 min-w-0 flex-col rounded-lg border border-line bg-surface', className)}>
      {(label || actions) && (
        <header className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3">
          <span className="text-xs font-medium text-faint">{label}</span>
          <div className="ml-auto flex items-center gap-0.5">{actions}</div>
        </header>
      )}
      <div className={cx('min-h-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  );
}

/** Two-pane input/output split that stacks on narrow windows. */
export const Split = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('grid min-h-0 flex-1 gap-3 lg:grid-cols-2', className)}>{children}</div>
);

export const ToolBody = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('flex min-h-0 flex-1 flex-col gap-3', className)}>{children}</div>
);

export const Toolbar = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('flex flex-wrap items-center gap-2', className)}>{children}</div>
);

/** Bottom status line: "✓ valid · 2.1 KB · 0.4 ms" */
export function Status({ items, tone }: { items: (ReactNode | false | null | undefined)[]; tone?: 'ok' | 'err' | 'warn' }) {
  const shown = items.filter(Boolean);
  // Pair the tone with a shape so state never relies on colour alone.
  const Icon = tone === 'ok' ? Check : tone === 'err' ? X : tone === 'warn' ? TriangleAlert : null;
  return (
    <div
      role="status"
      className={cx(
        'flex min-h-5 items-center gap-2 font-mono text-2xs',
        tone === 'ok' ? 'text-ok' : tone === 'err' ? 'text-err' : tone === 'warn' ? 'text-warn' : 'text-faint',
      )}
    >
      {Icon && shown.length > 0 && <Icon size={11} aria-hidden className="-mr-1 shrink-0" />}
      {shown.map((it, i) => (
        <span key={i} className="flex items-center gap-2">
          {i > 0 && <span className="text-faint">·</span>}
          {it}
        </span>
      ))}
    </div>
  );
}

/* ── Inputs ──────────────────────────────────────────────── */

/**
 * Text state that starts as an example. The example is shown dimmed, is selected on focus so
 * typing or pasting replaces it, and is never saved; any real input (typing, Send-to, file) ends demo mode.
 */
export function useSample(sample: string): [string, (v: string) => void, boolean, () => void] {
  const [value, setValue] = useState(sample);
  const [demo, setDemo] = useState(true);
  const set = (v: string) => {
    setDemo(false);
    setValue(v);
  };
  return [value, set, demo, () => (setDemo(true), setValue(sample))];
}

export function CodeArea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      spellCheck={false}
      className={cx(
        'block h-full min-h-40 w-full resize-none bg-transparent p-3 font-mono text-[length:var(--code-size)] leading-relaxed outline-none placeholder:text-faint',
        className,
      )}
      {...p}
    />
  );
}

const fieldCls =
  'h-7 rounded-md border border-line bg-sunken px-2 text-xs outline-none transition-colors focus:border-accent placeholder:text-faint';

export function Input({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(fieldCls, className)} {...p} />;
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} className={cx(fieldCls, 'pr-6', className)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('flex flex-col gap-1', className)}>
      <span className="text-2xs text-faint">{label}</span>
      {children}
    </label>
  );
}

/** Segmented control with a sliding indicator. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  id,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  id: string;
}) {
  return (
    <div className="inline-flex h-7 items-center rounded-md border border-line bg-sunken p-0.5" role="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cx('relative h-full rounded-[4px] px-2.5 text-xs transition-colors', on ? 'text-fg' : 'text-muted hover:text-fg')}
          >
            {on && (
              <m.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[4px] bg-surface-2 shadow-[inset_0_0_0_1px_var(--line-strong)]"
                transition={{ type: 'spring', stiffness: 600, damping: 40 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-muted hover:text-fg">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative h-4 w-7 rounded-full transition-colors',
          checked ? 'bg-accent' : 'bg-line-strong',
        )}
      >
        <m.span
          className="absolute top-0.5 size-3 rounded-full bg-bg"
          animate={{ left: checked ? 14 : 2 }}
          transition={{ type: 'spring', stiffness: 700, damping: 35 }}
        />
      </button>
      {label}
    </label>
  );
}

/* ── Output actions ──────────────────────────────────────── */

export function CopyButton({ text, compact }: { text: string | (() => string); compact?: boolean }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);
    setDone(true);
    announce(t('copied'));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1200);
  };
  const icon = (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={done ? 'y' : 'n'}
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.5, opacity: 0 }}
        transition={{ duration: 0.12 }}
        className={cx('inline-grid', done && 'text-ok')}
      >
        {done ? <Check size={14} /> : <Copy size={14} />}
      </m.span>
    </AnimatePresence>
  );
  return compact ? (
    <IconButton label={done ? t('copied') : t('copy')} onClick={copy}>
      {icon}
    </IconButton>
  ) : (
    <Button variant="ghost" onClick={copy}>
      {icon}
      {done ? t('copied') : t('copy')}
    </Button>
  );
}

/** Save an export: Downloads\toolbox plus a "saved" toast in the app, a browser download elsewhere. */
export function downloadBlob(data: Blob | string, filename: string, type = 'text/plain') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  void saveFile(blob, filename);
}

export function DownloadButton({ data, filename, type }: { data: () => Blob | string; filename: string; type?: string }) {
  const { t } = useI18n();
  return (
    <IconButton label={t('download')} onClick={() => downloadBlob(data(), filename, type)}>
      <Download size={14} />
    </IconButton>
  );
}

/** "Send to →" menu: hands this tool's output to any tool that accepts its port type. */
export function SendTo({ payload }: { payload: () => Payload | null }) {
  const { t, L } = useI18n();
  const [open, setOpen] = useState(false);
  const [loc, navigate] = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<Payload['type'] | null>(null);
  // Open toward whichever side has room, so the menu is never clipped by the sidebar or window edge.
  const [place, setPlace] = useState({ left: false, up: false });

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);

  // the tool this pane shows (routing is per pane, so not the browser URL)
  const from = loc.split('/')[2];
  const list = type ? consumers(type, from) : [];

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        onClick={() => {
          const p = payload();
          setType(p?.type ?? null);
          const r = ref.current?.getBoundingClientRect();
          if (r) {
            const main = document.getElementById('main')?.getBoundingClientRect();
            setPlace({ left: r.right - 240 < (main?.left ?? 0) + 8, up: r.bottom + 300 > window.innerHeight && r.top > 300 });
          }
          setOpen((o) => !o && !!p);
        }}
      >
        {t('sendTo')} <ArrowRight size={13} />
      </Button>
      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.12, ease: [0.2, 0.9, 0.3, 1] }}
            className={cx('absolute z-30 max-h-72 w-60 overflow-auto rounded-lg bg-surface p-1 shadow-pop', place.left ? 'left-0' : 'right-0', place.up ? 'bottom-full mb-1' : 'top-full mt-1')}
          >
            {list.length === 0 && <div className="px-2 py-1.5 text-xs text-faint">{t('noMatch')}</div>}
            {list.map((tool) => (
              <div key={tool.id} className="group flex items-center rounded-md hover:bg-surface-2">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-xs"
                  onClick={() => {
                    const p = payload();
                    if (!p) return;
                    handOff({ ...p, from }, tool.id);
                    setOpen(false);
                    navigate(`/t/${tool.id}`);
                  }}
                >
                  <tool.icon size={14} className="shrink-0 text-muted" />
                  <span className="truncate">{L(tool.name)}</span>
                </button>
                <button
                  type="button"
                  title={t('openBeside')}
                  aria-label={t('openBeside')}
                  className="mr-1 grid size-6 shrink-0 place-items-center rounded text-faint opacity-0 hover:bg-surface hover:text-accent group-hover:opacity-100"
                  onClick={() => {
                    const p = payload();
                    if (!p) return;
                    handOff({ ...p, from }, tool.id);
                    setOpen(false);
                    openBeside(`/t/${tool.id}`);
                  }}
                >
                  <Columns2 size={13} />
                </button>
              </div>
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Files ───────────────────────────────────────────────── */

export function DropZone({
  accept,
  multiple,
  onFiles,
  hint,
  className,
}: {
  accept?: string;
  multiple?: boolean;
  onFiles: (f: File[]) => void;
  hint?: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const files = [...e.dataTransfer.files];
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      onClick={() => input.current?.click()}
      className={cx(
        'grid cursor-pointer place-items-center rounded-lg border border-dashed p-8 text-center transition-colors',
        over ? 'border-accent bg-accent-soft' : 'border-line-strong hover:border-faint hover:bg-surface-2/40',
        className,
      )}
    >
      <div className="flex flex-col items-center gap-2 text-muted">
        <Upload size={18} />
        <span className="text-xs">{hint ?? t('dropHere')}</span>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length) onFiles(files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const u = ['KB', 'MB', 'GB'];
  let i = -1;
  do {
    n /= 1024;
    i++;
  } while (n >= 1024 && i < u.length - 1);
  return `${n.toFixed(n < 10 ? 1 : 0)} ${u[i]}`;
}

/** Memoised pure transform that also reports elapsed ms for the status line. */
export function useTimed<T>(fn: () => T, deps: unknown[]): { value: T; ms: number } {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const t0 = performance.now();
    const value = fn();
    return { value, ms: performance.now() - t0 };
  }, deps);
}

/* ── Numbers & results ───────────────────────────────────── */

/** Row of headline figures (the "instrument readout" used by calculators and analyzers). */
export function Metrics({
  items,
  className,
}: {
  items: { label: ReactNode; value: ReactNode; hint?: ReactNode; accent?: boolean }[];
  className?: string;
}) {
  return (
    <div
      className={cx(
        'grid gap-px overflow-hidden rounded-lg border border-line bg-line',
        items.length <= 2 ? 'grid-cols-2' : items.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4',
        className,
      )}
    >
      {items.map((m, i) => (
        <div key={i} className="min-w-0 bg-surface px-3 py-2.5">
          <div className="truncate text-2xs text-faint">{m.label}</div>
          <div className={cx('truncate font-mono text-lg tabular-nums tracking-tight', m.accent && 'text-accent')}>{m.value}</div>
          {m.hint && <div className="truncate text-2xs text-faint">{m.hint}</div>}
        </div>
      ))}
    </div>
  );
}

/**
 * Number input that accepts "1.250,50" and "1,250.50" alike. Keeps the user's raw text while
 * typing so separators don't jump around; reports NaN for unparseable input.
 */
export function NumField({
  label,
  value,
  onChange,
  suffix,
  className,
  placeholder,
  lang,
}: {
  label?: string;
  value: number;
  onChange: (n: number) => void;
  suffix?: ReactNode;
  className?: string;
  placeholder?: string;
  lang: 'tr' | 'en';
}) {
  const [raw, setRaw] = useState(() => (Number.isFinite(value) ? fmtNumRaw(value, lang) : ''));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setRaw(Number.isFinite(value) ? fmtNumRaw(value, lang) : '');
  }, [value, lang]);
  const input = (
    <div className="relative flex items-center">
      <input
        inputMode="decimal"
        value={raw}
        placeholder={placeholder}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          if (Number.isFinite(value)) setRaw(fmtNumRaw(value, lang));
        }}
        onChange={(e) => {
          setRaw(e.target.value);
          onChange(parseNum(e.target.value, lang));
        }}
        className={cx(fieldCls, 'font-mono tabular-nums', !/(^|\s)w-/.test(className ?? '') && 'w-full', suffix ? 'pr-9' : '', className)}
      />
      {suffix && <span className="pointer-events-none absolute right-2 text-2xs text-faint">{suffix}</span>}
    </div>
  );
  return label ? <Field label={label}>{input}</Field> : input;
}

const fmtNumRaw = (n: number, lang: 'tr' | 'en') =>
  n.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 6, useGrouping: true });

/** Label/value rows with optional copy. */
export function KVList({ rows, className }: { rows: [ReactNode, ReactNode, string?][]; className?: string }) {
  return (
    <div className={cx('flex flex-col divide-y divide-line', className)}>
      {rows.map(([k, v, copy], i) => (
        <div key={i} className="group flex min-h-8 items-center gap-3 px-3 py-1">
          <span className="w-40 shrink-0 text-xs text-muted">{k}</span>
          <span className="min-w-0 flex-1 break-all font-mono text-xs">{v}</span>
          {copy !== undefined && (
            <span className="opacity-0 transition-opacity group-hover:opacity-100">
              <CopyButton text={copy} compact />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="grid h-full min-h-24 place-items-center p-6 text-center text-xs text-faint">{children}</div>
);

/** Small native colour picker shown as a swatch. */
export const ColorSwatch = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label?: string }) => (
  <label className="inline-flex items-center gap-1.5 text-xs text-muted">
    <span className="relative size-6 overflow-hidden rounded border border-line" style={{ background: value }}>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 cursor-pointer opacity-0" />
    </span>
    {label}
  </label>
);
