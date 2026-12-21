import { useEffect, useRef } from 'react';
import { m } from 'motion/react';
import { Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { settings, updateSettings, type Accent, type Backdrop, type Theme } from '@/lib/settings';
import { cx, Segmented, Toggle } from '@/design/ui';

const THEMES: { id: Theme; tr: string; en: string; bg: string; fg: string; surf: string }[] = [
  { id: 'dark', tr: 'Koyu', en: 'Dark', bg: 'oklch(0.155 0.006 250)', surf: 'oklch(0.215 0.008 250)', fg: 'oklch(0.95 0 0)' },
  { id: 'midnight', tr: 'Gece mavisi', en: 'Midnight', bg: 'oklch(0.16 0.03 265)', surf: 'oklch(0.235 0.04 265)', fg: 'oklch(0.95 0.01 265)' },
  { id: 'dim', tr: 'Loş', en: 'Dim', bg: 'oklch(0.29 0.008 250)', surf: 'oklch(0.36 0.01 250)', fg: 'oklch(0.96 0 0)' },
  { id: 'light', tr: 'Açık', en: 'Light', bg: 'oklch(0.985 0.002 250)', surf: 'oklch(0.93 0.003 250)', fg: 'oklch(0.2 0.01 250)' },
  { id: 'paper', tr: 'Kâğıt', en: 'Paper', bg: 'oklch(0.965 0.012 85)', surf: 'oklch(0.92 0.015 85)', fg: 'oklch(0.25 0.02 60)' },
  { id: 'contrast', tr: 'Yüksek kontrast', en: 'High contrast', bg: 'oklch(0 0 0)', surf: 'oklch(0.22 0 0)', fg: 'oklch(1 0 0)' },
];
const ACCENTS: { id: Accent; hue: number; c: number }[] = [
  { id: 'lime', hue: 125, c: 0.19 },
  { id: 'teal', hue: 185, c: 0.15 },
  { id: 'blue', hue: 250, c: 0.17 },
  { id: 'violet', hue: 295, c: 0.19 },
  { id: 'rose', hue: 10, c: 0.19 },
  { id: 'amber', hue: 70, c: 0.17 },
  { id: 'mono', hue: 0, c: 0 },
];

export function ThemeOptions() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { theme, accent, backdrop, macCursor } = settings.use();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => updateSettings({ theme: t.id })}
            className={cx('flex flex-col overflow-hidden rounded-lg border text-left transition-colors', theme === t.id ? 'border-accent' : 'border-line hover:border-line-strong')}
          >
            <span className="flex h-10 items-end gap-1 p-1.5" style={{ background: t.bg }}>
              <span className="h-full w-3 rounded-sm" style={{ background: t.surf }} />
              <span className="h-2 w-6 rounded-sm" style={{ background: t.fg, opacity: 0.8 }} />
              <span className="ml-auto h-2 w-2 rounded-full bg-accent" />
            </span>
            <span className="flex items-center gap-1 px-2 py-1 text-2xs">
              {tr ? t.tr : t.en}
              {theme === t.id && <Check size={11} className="ml-auto text-accent" />}
            </span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="w-16 text-2xs text-faint">{tr ? 'Vurgu' : 'Accent'}</span>
        <div className="flex gap-1.5">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-label={a.id}
              title={a.id}
              onClick={() => updateSettings({ accent: a.id })}
              className={cx('grid size-6 place-items-center rounded-full ring-offset-2 ring-offset-[var(--surface)] transition', accent === a.id ? 'ring-2 ring-[var(--fg-muted)]' : 'hover:scale-110')}
              style={{ background: `oklch(0.78 ${a.c} ${a.hue})` }}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-16 text-2xs text-faint">{tr ? 'Arka plan' : 'Backdrop'}</span>
        <Segmented<Backdrop>
          id="backdrop"
          value={backdrop}
          onChange={(v) => updateSettings({ backdrop: v })}
          options={[
            { value: 'flat', label: tr ? 'Düz' : 'Flat' },
            { value: 'gradient', label: tr ? 'Gradyan' : 'Gradient' },
            { value: 'aurora', label: tr ? 'Aurora' : 'Aurora' },
          ]}
        />
      </div>
      <Toggle checked={macCursor} onChange={(v) => updateSettings({ macCursor: v })} label={tr ? 'macOS tarzı imleç' : 'macOS-style cursor'} />
    </div>
  );
}

export function ThemePopover({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.parentElement?.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [onClose]);
  return (
    <m.div
      ref={ref}
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.14 }}
      className="absolute right-0 z-40 mt-1.5 w-80 rounded-lg bg-surface p-3 shadow-pop"
    >
      <ThemeOptions />
    </m.div>
  );
}
