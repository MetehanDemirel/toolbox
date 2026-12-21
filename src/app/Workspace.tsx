import { lazy, Suspense, useEffect, useRef } from 'react';
import { Route, Router, Switch } from 'wouter';
import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cx } from '@/design/ui';
import { Home } from './Home';
import { ErrorBoundary } from './ErrorBoundary';
import { ToolHost } from './ToolHost';
import { SettingsPage } from './SettingsPage';
import { pageTitle } from './TitleBar';
import {
  back,
  closePane,
  closeTab,
  cycleTab,
  focusPane,
  forward,
  openTab,
  panePath,
  paneRouting,
  setRatio,
  split,
  workspace,
  activeTab,
  type Pane,
  type Tab,
} from './wsStore';

const LicensesPage = lazy(() => import('./LicensesPage'));

function PaneRoutes() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/t/:id/:section?">{(p) => <ToolHost id={p.id} section={p.section} />}</Route>
      <Route path="/settings" component={SettingsPage} />
      <Route path="/licenses">
        <Suspense fallback={null}>
          <LicensesPage />
        </Suspense>
      </Route>
      <Route component={Home} />
    </Switch>
  );
}

function PaneView({ pane, focused, showHeader, onClose }: { pane: Pane; focused: boolean; showHeader: boolean; onClose: () => void }) {
  const { lang } = useI18n();
  const r = paneRouting(pane.id);
  const { title, Icon } = pageTitle(panePath(pane), lang);
  return (
    <section
      onMouseDownCapture={() => focusPane(pane.id)}
      onFocusCapture={() => focusPane(pane.id)}
      className={cx('relative flex min-h-0 min-w-0 flex-1 flex-col', showHeader && focused && 'shadow-[inset_0_2px_0_var(--accent)]')}
    >
      {showHeader && (
        <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-line bg-sunken px-2 text-2xs text-muted">
          {Icon && <Icon size={12} className={focused ? 'text-accent' : 'text-faint'} />}
          <span className="truncate">{title}</span>
          <button type="button" aria-label="Close pane" onClick={onClose} className="ml-auto grid size-5 place-items-center rounded text-faint hover:bg-surface-2 hover:text-fg">
            <X size={12} />
          </button>
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-auto">
        <ErrorBoundary resetKey={panePath(pane)}>
          <Router hook={r.hook} searchHook={r.search}>
            <PaneRoutes />
          </Router>
        </ErrorBoundary>
      </div>
    </section>
  );
}

function TabView({ tab, visible }: { tab: Tab; visible: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const vertical = tab.split !== 'h';
  const dragging = useRef(false);
  const onDown = (e: React.PointerEvent) => {
    dragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current || !box.current) return;
    const b = box.current.getBoundingClientRect();
    setRatio(tab.id, vertical ? (e.clientX - b.left) / b.width : (e.clientY - b.top) / b.height);
  };
  const two = tab.panes.length > 1;
  return (
    <div ref={box} className={cx('min-h-0 flex-1', visible ? 'flex' : 'hidden', vertical ? 'flex-row' : 'flex-col')}>
      {tab.panes.map((p, i) => (
        <div key={p.id} className="flex min-h-0 min-w-0" style={two ? { flex: `${i === 0 ? tab.ratio : 1 - tab.ratio} 1 0` } : { flex: '1 1 0' }}>
          {i === 1 && (
            <div
              role="separator"
              aria-orientation={vertical ? 'vertical' : 'horizontal'}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={() => (dragging.current = false)}
              onDoubleClick={() => setRatio(tab.id, 0.5)}
              className={cx('shrink-0 bg-line transition-colors hover:bg-accent', vertical ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize')}
            />
          )}
          <PaneView pane={p} focused={tab.active === i} showHeader={two} onClose={() => closePane(p.id)} />
        </div>
      ))}
    </div>
  );
}

/**
 * All tabs stay mounted (inactive ones hidden) so switching tabs keeps each tool's state.
 */
export function Workspace() {
  const ws = workspace.use();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.altKey && !e.ctrlKey && k === 'arrowleft') back();
      else if (e.altKey && !e.ctrlKey && k === 'arrowright') forward();
      else if (e.ctrlKey && !e.shiftKey && k === 't') openTab();
      else if (e.ctrlKey && k === 'w') closeTab(workspace.get().active);
      else if (e.ctrlKey && k === 'tab') cycleTab(e.shiftKey ? -1 : 1);
      else if (e.ctrlKey && k === '\\') {
        const t = activeTab();
        if (t.panes.length > 1) closePane(t.panes[t.active].id);
        else split('v');
      } else return;
      e.preventDefault();
    };
    // mouse side buttons
    const onMouse = (e: MouseEvent) => {
      if (e.button === 3) back();
      else if (e.button === 4) forward();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mouseup', onMouse);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mouseup', onMouse);
    };
  }, []);

  return (
    <main id="main" tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col outline-none">
      {ws.tabs.map((t) => (
        <TabView key={t.id} tab={t} visible={t.id === ws.active} />
      ))}
    </main>
  );
}
