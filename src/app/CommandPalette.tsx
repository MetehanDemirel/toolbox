import { useEffect, useMemo, useState } from 'react';
import { Command } from 'cmdk';
import { AnimatePresence, m } from 'motion/react';
import { useLocation } from 'wouter';
import { Languages, Moon, Network, Settings as SettingsIcon, Star } from 'lucide-react';
import { tools, toolById } from '@/tools/registry';
import { buildEntries, searchEntries, toolHref, type Entry } from '@/lib/fuzzy';
import { categoryNames, useI18n } from '@/lib/i18n';
import { settings, updateSettings } from '@/lib/settings';
import { serverInfo, setLan } from '@/lib/storage';
import { Kbd } from '@/design/ui';
import type { ToolManifest } from '@/lib/types';

const entries = buildEntries(tools);
import { paletteOpen } from './uiState';

export function CommandPalette() {
  const open = paletteOpen.use();
  const { t, L, lang } = useI18n();
  const { favorites, recents, theme } = settings.use();
  const [q, setQ] = useState('');
  const [, navigate] = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        paletteOpen.set(!paletteOpen.get());
      } else if (e.key === 'Escape' && paletteOpen.get()) {
        paletteOpen.set(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  const results = useMemo(() => searchEntries(entries, q), [q]);
  const pinned = useMemo(() => {
    const ids = [...new Set([...favorites, ...recents])];
    return ids.map((id) => toolById.get(id)).filter((x): x is ToolManifest => !!x).slice(0, 6);
  }, [favorites, recents]);

  const go = (path: string) => {
    paletteOpen.set(false);
    navigate(path);
  };
  const act = (fn: () => void) => () => {
    paletteOpen.set(false);
    fn();
  };

  const item = ({ key, tool, section, href }: Entry, prefix: string) => (
    <Command.Item key={prefix + key} value={prefix + key} onSelect={() => go(href)} className="cmdk-item">
      <tool.icon size={15} className="shrink-0 text-muted" />
      <span className="truncate text-fg">{section ? L(section.name) : L(tool.name)}</span>
      <span className="truncate text-faint">{section ? L(tool.name) : L(tool.desc)}</span>
      <span className="ml-auto shrink-0 text-2xs text-faint">{L(categoryNames[tool.category])}</span>
    </Command.Item>
  );

  return (
    <AnimatePresence>
      {open && (
        <m.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[12vh] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          onMouseDown={(e) => e.target === e.currentTarget && paletteOpen.set(false)}
        >
          <m.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
            className="w-[min(640px,92vw)] overflow-hidden rounded-xl bg-surface shadow-pop"
          >
            <Command shouldFilter={false} loop label="Command palette">
              <Command.Input
                autoFocus
                value={q}
                onValueChange={setQ}
                placeholder={t('search')}
                className="h-12 w-full border-b border-line bg-transparent px-4 text-sm outline-none placeholder:text-faint"
              />
              <Command.List className="max-h-[52vh] overflow-y-auto p-1.5">
                <Command.Empty className="px-3 py-6 text-center text-xs text-faint">{t('noMatch')}</Command.Empty>
                {!q && pinned.length > 0 && (
                  <Command.Group heading={t('recents')} className="cmdk-group">
                    {pinned.map((tool) => item({ key: tool.id, tool, href: toolHref(tool.id) }, 'pin:'))}
                  </Command.Group>
                )}
                <Command.Group heading={q ? undefined : t('allTools')} className="cmdk-group">
                  {results.map((e) => item(e, ''))}
                </Command.Group>
                <Command.Group heading={t('actions')} className="cmdk-group">
                  {matches(q, ['tema', 'theme', 'dark', 'light', 'koyu', 'acik']) && (
                    <Command.Item
                      value="act:theme"
                      className="cmdk-item"
                      onSelect={act(() => updateSettings({ theme: theme === 'light' ? 'dark' : 'light' }))}
                    >
                      <Moon size={15} className="text-muted" /> {t('toggleTheme')}
                    </Command.Item>
                  )}
                  {matches(q, ['dil', 'language', 'english', 'turkce', 'lang']) && (
                    <Command.Item
                      value="act:lang"
                      className="cmdk-item"
                      onSelect={act(() => updateSettings({ lang: lang === 'tr' ? 'en' : 'tr' }))}
                    >
                      <Languages size={15} className="text-muted" /> {t('toggleLang')}
                    </Command.Item>
                  )}
                  {matches(q, ['lan', 'ag', 'network', 'wifi', 'qr', 'paylas', 'share']) && (
                    <Command.Item
                      value="act:lan"
                      className="cmdk-item"
                      onSelect={act(async () => {
                        const info = await serverInfo();
                        if (info) await setLan(!info.lan);
                        navigate('/settings');
                      })}
                    >
                      <Network size={15} className="text-muted" /> {t('toggleLan')}
                    </Command.Item>
                  )}
                  {matches(q, ['ayar', 'settings', 'favori']) && (
                    <Command.Item value="act:settings" className="cmdk-item" onSelect={() => go('/settings')}>
                      <SettingsIcon size={15} className="text-muted" /> {t('settings')}
                    </Command.Item>
                  )}
                </Command.Group>
              </Command.List>
              <footer className="flex items-center gap-3 border-t border-line px-3 py-2 text-2xs text-faint">
                <span className="flex items-center gap-1">
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd>
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>↵</Kbd>
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>esc</Kbd>
                </span>
                <span className="ml-auto flex items-center gap-1">
                  <Star size={11} /> {tools.length} {t('tools')}
                </span>
              </footer>
            </Command>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

const matches = (q: string, words: string[]) => {
  const s = q.trim().toLowerCase();
  return !s || words.some((w) => w.startsWith(s) || s.startsWith(w));
};
