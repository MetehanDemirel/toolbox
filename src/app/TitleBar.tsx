import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Columns2, Copy, House, Languages, Minus, Palette, Plus, Rows2, Search, Settings, Square, X } from 'lucide-react';
import { useLocation } from 'wouter';
import { useI18n } from '@/lib/i18n';
import { serverInfo, type ServerInfo } from '@/lib/storage';
import { updateSettings } from '@/lib/settings';
import { toolById } from '@/tools/registry';
import { cx, Kbd } from '@/design/ui';
import { paletteOpen } from './uiState';
import { LanPopover } from './LanPanel';
import { ThemePopover } from './ThemePicker';
import {
  activePane,
  activeTab,
  back,
  canBack,
  canForward,
  closePane,
  closeTab,
  forward,
  isAppWindow,
  solo,
  moveTab,
  openTab,
  panePath,
  selectTab,
  split,
  workspace,
  type Tab,
} from './wsStore';

const win = (action: string) => fetch(`/api/window/${action}${solo ? '?win=hub' : ''}`, { method: 'POST' }).then((r) => (r.ok ? (r.json() as Promise<{ maximized: boolean }>) : null));

/** Title of what a pane shows: the tool name, or Home/Settings. */
export function pageTitle(path: string, lang: 'tr' | 'en') {
  if (path.startsWith('/t/')) {
    const t = toolById.get(path.split('/')[2]?.split('?')[0] ?? '');
    if (t) return { title: t.name[lang], Icon: t.icon };
  }
  if (path.startsWith('/settings')) return { title: lang === 'tr' ? 'Ayarlar' : 'Settings', Icon: Settings };
  return { title: lang === 'tr' ? 'Ana sayfa' : 'Home', Icon: House };
}

/**
 * Borderless title bar: navigation, workspace tabs, search and window controls in one row.
 * Empty space drags the window; double-click maximizes.
 */
export function TitleBar() {
  const { t, lang } = useI18n();
  const ws = workspace.use();
  const tab = activeTab(ws);
  const pane = activePane(ws);
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [pop, setPop] = useState<'lan' | 'theme' | null>(null);
  const [maxed, setMaxed] = useState(false);
  const [, nav] = useLocation();
  const dragFrom = useRef<number | null>(null);
  const tr = lang === 'tr';

  useEffect(() => {
    void serverInfo().then(setInfo);
    if (isAppWindow) void win('state').then((s) => s && setMaxed(s.maximized));
  }, []);

  const onBarDown = (e: React.MouseEvent) => {
    if (!isAppWindow || e.button !== 0 || e.target !== e.currentTarget) return;
    if (e.detail === 2) void win('maximize').then((s) => s && setMaxed(s.maximized));
    else void win('drag');
  };

  return (
    <header
      onMouseDown={onBarDown}
      className="flex h-10 shrink-0 select-none items-center gap-1 border-b border-line bg-sunken pl-2"
    >
      <span className="mr-1 grid size-6 place-items-center rounded-md bg-accent font-mono text-[11px] font-bold text-accent-fg">tb</span>
      <NavBtn label={tr ? 'Geri (Alt+←)' : 'Back (Alt+←)'} disabled={!canBack(pane)} onClick={() => back()}>
        <ArrowLeft size={16} />
      </NavBtn>
      <NavBtn label={tr ? 'İleri (Alt+→)' : 'Forward (Alt+→)'} disabled={!canForward(pane)} onClick={() => forward()}>
        <ArrowRight size={16} />
      </NavBtn>

      <div
        onMouseDown={onBarDown}
        // many tabs: scroll the strip sideways with the wheel instead of squeezing the tabs
        onWheel={(e) => e.deltaY && (e.currentTarget.scrollLeft += e.deltaY)}
        className={cx('flex min-w-0 flex-1 items-center gap-0.5 self-stretch overflow-x-auto pl-1 pr-2 [scrollbar-width:none] max-md:invisible', solo && 'invisible')}
      >
        {ws.tabs.map((x, i) => (
          <TabChip
            key={x.id}
            tab={x}
            active={x.id === ws.active}
            lang={lang}
            closable={ws.tabs.length > 1}
            onDragStart={() => (dragFrom.current = i)}
            onDrop={() => dragFrom.current != null && moveTab(dragFrom.current, i)}
          />
        ))}
        <NavBtn label={tr ? 'Yeni sekme (Ctrl+T)' : 'New tab (Ctrl+T)'} onClick={() => openTab()}>
          <Plus size={15} />
        </NavBtn>
      </div>

      <button
        type="button"
        onClick={() => paletteOpen.set(true)}
        className="flex h-7 w-56 shrink items-center gap-2 rounded-md border border-line bg-bg px-2.5 text-xs text-faint transition-colors hover:border-line-strong hover:text-muted max-md:w-8 max-md:px-2"
      >
        <Search size={14} className="shrink-0" />
        <span className="truncate max-md:hidden">{t('search')}</span>
        <span className="ml-auto flex gap-0.5 max-lg:hidden">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <div className="ml-1 flex items-center max-sm:hidden">
        <NavBtn
          label={tab.panes.length > 1 ? (tr ? 'Bölmeyi kapat' : 'Close split') : tr ? 'Yan yana böl (Ctrl+\\)' : 'Split side by side (Ctrl+\\)'}
          onClick={() => (tab.panes.length > 1 ? closePane(pane.id) : split('v'))}
          active={tab.panes.length > 1}
        >
          <Columns2 size={15} />
        </NavBtn>
        {tab.panes.length > 1 && (
          <NavBtn label={tr ? 'Yönü değiştir' : 'Toggle direction'} onClick={() => split(tab.split === 'v' ? 'h' : 'v')}>
            <Rows2 size={15} />
          </NavBtn>
        )}
        {info && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setPop((p) => (p === 'lan' ? null : 'lan'))}
              title={tr ? 'Yerel ağ paylaşımı' : 'LAN sharing'}
              className="flex h-8 items-center gap-1.5 rounded-md px-2 font-mono text-2xs text-muted hover:bg-surface-2 hover:text-fg"
            >
              <span className={cx('size-2 rounded-full', info.lan ? 'bg-accent shadow-[0_0_8px_var(--accent)]' : 'bg-faint')} />
              {info.lan ? 'LAN' : tr ? 'Ağ' : 'LAN'}
            </button>
            {pop === 'lan' && <LanPopover info={info} onChange={setInfo} onClose={() => setPop(null)} />}
          </div>
        )}
        <NavBtn label={t('toggleLang')} onClick={() => updateSettings({ lang: lang === 'tr' ? 'en' : 'tr' })}>
          <span className="flex items-center gap-1 font-mono text-2xs uppercase">
            <Languages size={15} />
            {lang}
          </span>
        </NavBtn>
        <div className="relative">
          <NavBtn label={tr ? 'Tema' : 'Theme'} onClick={() => setPop((p) => (p === 'theme' ? null : 'theme'))} active={pop === 'theme'}>
            <Palette size={15} />
          </NavBtn>
          {pop === 'theme' && <ThemePopover onClose={() => setPop(null)} />}
        </div>
        <NavBtn label={t('settings')} onClick={() => nav('/settings')} active={panePath(pane).startsWith('/settings')}>
          <Settings size={16} />
        </NavBtn>
      </div>

      {isAppWindow ? (
        <div className="ml-1 flex self-stretch">
          <WinBtn label={tr ? 'Küçült' : 'Minimize'} onClick={() => void win('minimize')}>
            <Minus size={15} />
          </WinBtn>
          <WinBtn label={maxed ? (tr ? 'Geri getir' : 'Restore') : tr ? 'Büyüt' : 'Maximize'} onClick={() => void win('maximize').then((s) => s && setMaxed(s.maximized))}>
            {maxed ? <Copy size={13} className="-scale-x-100" /> : <Square size={12} />}
          </WinBtn>
          <WinBtn label={tr ? 'Kapat' : 'Close'} danger onClick={() => void win('close')}>
            <X size={16} />
          </WinBtn>
        </div>
      ) : (
        <span className="w-2" />
      )}
    </header>
  );
}

function TabChip({
  tab,
  active,
  lang,
  closable,
  onDragStart,
  onDrop,
}: {
  tab: Tab;
  active: boolean;
  lang: 'tr' | 'en';
  closable: boolean;
  onDragStart: () => void;
  onDrop: () => void;
}) {
  const p = tab.panes[tab.active] ?? tab.panes[0];
  const { title, Icon } = pageTitle(panePath(p), lang);
  const extra = tab.panes.length > 1 ? pageTitle(panePath(tab.panes[tab.active === 0 ? 1 : 0]), lang).title : null;
  return (
    <div
      ref={(el) => {
        if (active && el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }}
      role="tab"
      data-tab={tab.id}
      aria-selected={active}
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onMouseDown={(e) => {
        if (e.button === 1) {
          e.preventDefault();
          closeTab(tab.id);
        }
      }}
      onClick={() => selectTab(tab.id)}
      title={extra ? `${title} | ${extra}` : title}
      className={cx(
        'group flex h-7 min-w-28 max-w-48 shrink-0 cursor-default items-center gap-1.5 overflow-hidden rounded-md pl-2 pr-1 text-xs transition-colors',
        active ? 'bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--line)]' : 'text-muted hover:bg-surface-2/60 hover:text-fg',
      )}
    >
      {Icon ? <Icon size={14} className={cx('shrink-0', active ? 'text-accent' : 'text-faint')} /> : <span className="size-1.5 shrink-0 rounded-full bg-faint" />}
      <span className="truncate">{title}</span>
      {extra && <span className="shrink-0 font-mono text-2xs text-faint">+1</span>}
      {closable && (
        <button
          type="button"
          aria-label="Close tab"
          onClick={(e) => {
            e.stopPropagation();
            closeTab(tab.id);
          }}
          className={cx('grid size-5 shrink-0 place-items-center rounded text-faint hover:bg-surface hover:text-fg', !active && 'opacity-0 group-hover:opacity-100')}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}

function NavBtn({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'grid h-8 min-w-8 shrink-0 place-items-center rounded-md px-1.5 transition-colors disabled:opacity-30',
        active ? 'bg-surface-2 text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}

function WinBtn({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx('grid w-11 place-items-center text-muted transition-colors', danger ? 'hover:bg-[#c42b1c] hover:text-white' : 'hover:bg-surface-2 hover:text-fg')}
    >
      {children}
    </button>
  );
}
