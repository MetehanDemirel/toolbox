import { useEffect, useState } from 'react';
import { Languages, Moon, Search, Sun } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { settings, updateSettings } from '@/lib/settings';
import { serverInfo, type ServerInfo } from '@/lib/storage';
import { cx, IconButton, Kbd } from '@/design/ui';
import { paletteOpen } from './uiState';
import { LanPopover } from './LanPanel';

export function TopBar() {
  const { t, lang } = useI18n();
  const { theme } = settings.use();
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [lanOpen, setLanOpen] = useState(false);

  useEffect(() => {
    void serverInfo().then(setInfo);
  }, []);

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3">
      <button
        type="button"
        onClick={() => paletteOpen.set(true)}
        className="flex h-7 w-full max-w-md items-center gap-2 rounded-md border border-line bg-sunken px-2.5 text-xs text-faint transition-colors hover:border-line-strong hover:text-muted"
      >
        <Search size={13} />
        {t('search')}
        <span className="ml-auto flex gap-0.5">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <div className="ml-auto flex items-center gap-0.5">
        {info && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setLanOpen((o) => !o)}
              className="flex h-7 items-center gap-1.5 rounded-md px-2 font-mono text-2xs text-muted hover:bg-surface-2 hover:text-fg"
            >
              <span className={cx('size-1.5 rounded-full', info.lan ? 'bg-accent shadow-[0_0_8px_var(--accent)]' : 'bg-faint')} />
              {info.lan ? 'LAN' : `:${info.port}`}
            </button>
            {lanOpen && <LanPopover info={info} onChange={setInfo} onClose={() => setLanOpen(false)} />}
          </div>
        )}
        <IconButton label={t('toggleLang')} onClick={() => updateSettings({ lang: lang === 'tr' ? 'en' : 'tr' })}>
          <span className="flex items-center gap-1 font-mono text-2xs uppercase">
            <Languages size={13} />
            {lang}
          </span>
        </IconButton>
        <IconButton label={t('toggleTheme')} onClick={() => updateSettings({ theme: theme === 'light' ? 'dark' : 'light' })}>
          {theme === 'light' ? <Sun size={14} /> : <Moon size={14} />}
        </IconButton>
      </div>
    </header>
  );
}
