import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useRoute } from 'wouter';
import { PanelLeftClose, PanelLeftOpen, Settings as SettingsIcon, Star } from 'lucide-react';
import { toolById, toolsIn } from '@/tools/registry';
import { rankTools, TOP_N } from '@/tools/rank';
import { categoryNames, categoryOrder, useI18n } from '@/lib/i18n';
import { settings, updateSettings, usageAtLaunch } from '@/lib/settings';
import { cx, IconButton } from '@/design/ui';
import { openBeside, openTab } from './wsStore';
import type { ToolManifest } from '@/lib/types';

function ToolLink({ tool, collapsed }: { tool: ToolManifest; collapsed: boolean }) {
  const { L } = useI18n();
  const [active] = useRoute(`/t/${tool.id}/:section?`);
  const ref = useRef<HTMLAnchorElement>(null);
  // switching tabs moves the highlight; bring it into view so you can see where you are
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [active]);
  return (
    <Link
      ref={ref}
      href={`/t/${tool.id}`}
      title={collapsed ? L(tool.name) : undefined}
      onClick={(e) => {
        // Shift: open beside (split); Ctrl: new tab
        if (e.shiftKey || e.ctrlKey) {
          e.preventDefault();
          if (e.shiftKey) openBeside(`/t/${tool.id}`);
          else openTab(`/t/${tool.id}`);
        }
      }}
      onAuxClick={(e) => {
        if (e.button === 1) {
          e.preventDefault();
          openTab(`/t/${tool.id}`);
        }
      }}
      className={cx(
        'group relative flex h-[calc(var(--row-h)+2px)] items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors',
        active ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg',
        collapsed && 'justify-center px-0',
      )}
    >
      {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent" />}
      <tool.icon size={16} className={cx('shrink-0', active ? 'text-accent' : 'text-faint group-hover:text-muted')} />
      {!collapsed && <span className="truncate">{L(tool.name)}</span>}
    </Link>
  );
}

export function Sidebar() {
  const { t, L, lang } = useI18n();
  const { favorites, sidebarCollapsed: collapsed, hiddenCategories, expandAll } = settings.use();
  const usage = usageAtLaunch;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [loc] = useLocation();
  const activeId = loc.startsWith('/t/') ? loc.split('/')[2] : '';
  const groups = useMemo(
    () =>
      categoryOrder
        .filter((c) => !hiddenCategories.includes(c))
        .map((c) => ({ c, list: rankTools(toolsIn(c, lang), usage) }))
        .filter((g) => g.list.length),
    [lang, hiddenCategories, usage],
  );
  const favTools = favorites.map((id) => toolById.get(id)).filter((x): x is ToolManifest => !!x);

  return (
    <aside
      className={cx(
        'flex shrink-0 flex-col border-r border-line bg-sunken transition-[width] duration-200 ease-[var(--ease-snap)] max-md:hidden',
        collapsed ? 'w-13' : 'w-60',
      )}
    >
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-1.5 py-2">
        {favTools.length > 0 && (
          <Group label={t('favorites')} collapsed={collapsed} icon={<Star size={11} />}>
            {favTools.map((tool) => (
              <ToolLink key={tool.id} tool={tool} collapsed={collapsed} />
            ))}
          </Group>
        )}
        {groups.map(({ c, list }) => {
          // Craft Studio is short and central: always show all of it
          const full = expandAll || open[c] || c === 'craft' || list.length <= TOP_N + 1;
          // Keep the open tool visible even when it sits below the fold.
          const shown = full ? list : list.filter((tl, i) => i < TOP_N || tl.id === activeId);
          return (
            <Group key={c} label={L(categoryNames[c])} collapsed={collapsed}>
              {shown.map((tool) => (
                <ToolLink key={tool.id} tool={tool} collapsed={collapsed} />
              ))}
              {!expandAll && c !== 'craft' && list.length > TOP_N + 1 && (
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [c]: !o[c] }))}
                  aria-expanded={!!open[c]}
                  title={open[c] ? t('showLess') : t('showMore')}
                  className={cx(
                    'h-6 rounded-md px-2 text-left text-2xs text-faint hover:text-accent',
                    collapsed && 'px-0 text-center',
                  )}
                >
                  {collapsed ? (open[c] ? '−' : '+') : open[c] ? t('showLess') : `${t('showMore')} (${list.length - TOP_N})`}
                </button>
              )}
            </Group>
          );
        })}
      </nav>

      <div className={cx('flex items-center gap-1 border-t border-line p-1.5', collapsed && 'flex-col')}>
        <Link href="/settings" className={cx('flex h-8 items-center gap-2 rounded-md px-2 text-xs text-muted hover:bg-surface-2 hover:text-fg', collapsed && 'justify-center px-0')}>
          <SettingsIcon size={16} />
          {!collapsed && t('settings')}
        </Link>
        <IconButton
          label={collapsed ? 'Expand' : 'Collapse'}
          className={collapsed ? '' : 'ml-auto'}
          onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </IconButton>
      </div>
    </aside>
  );
}

function Group({
  label,
  collapsed,
  icon,
  children,
}: {
  label: string;
  collapsed: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3">
      {collapsed ? (
        <div className="mx-auto mb-1 h-px w-5 bg-line" />
      ) : (
        <div className="mb-0.5 flex items-center gap-1 px-2 text-xs font-medium text-faint">
          {icon}
          {label}
        </div>
      )}
      <div className="flex flex-col gap-px">{children}</div>
    </div>
  );
}
