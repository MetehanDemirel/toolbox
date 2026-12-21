import { lazy, Suspense, useEffect } from 'react';
import { Router } from 'wouter';
import { LazyMotion, MotionConfig } from 'motion/react';
import { settings } from '@/lib/settings';
import { useI18n } from '@/lib/i18n';
import { Sidebar } from './Sidebar';
import { TitleBar } from './TitleBar';
import { Workspace } from './Workspace';
import { openPage, solo, useActiveLocation, useActiveSearch } from './wsStore';
import { PaletteHost } from './PaletteHost';
import { SmartDrop } from './SmartDrop';
import { PipeTray } from './PipeTray';
import { JobTray } from './JobTray';
import { ErrorBoundary } from './ErrorBoundary';
import { ContextMenu } from './ContextMenu';

// first-run wizard: its own chunk, it only matters once
const Setup = lazy(() => import('./Setup').then((m) => ({ default: m.Setup })));
const loadMotion = () => import('@/design/motion-features').then((r) => r.default);

export function App() {
  const { theme, accent, backdrop, macCursor, lang, uiScale, codeSize, density, motion, focusRing } = settings.use();
  const { t } = useI18n();

  // Navigation requests from the desktop app's hotkeys and tray (e.g. the screenshot hotkey).
  useEffect(() => {
    const onCmd = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d.startsWith('/')) openPage(d);
    };
    window.addEventListener('tb:command', onCmd);
    return () => window.removeEventListener('tb:command', onCmd);
  }, []);

  // example text is selected on focus, so the first keystroke or paste replaces it
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const el = e.target;
      if (el instanceof HTMLTextAreaElement && el.dataset.demo) requestAnimationFrame(() => el.select());
    };
    window.addEventListener('focusin', onFocus);
    return () => window.removeEventListener('focusin', onFocus);
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.dataset.accent = accent;
    el.dataset.backdrop = backdrop;
    el.dataset.cursor = macCursor ? 'mac' : 'system';
    el.dataset.density = density;
    el.dataset.motion = motion;
    el.dataset.focus = focusRing;
    el.lang = lang;
    el.style.zoom = String(uiScale / 100);
    el.style.setProperty('--code-size', `${codeSize}px`);
  }, [theme, accent, backdrop, macCursor, lang, uiScale, codeSize, density, motion, focusRing]);

  return (
    <MotionConfig reducedMotion={motion === 'system' ? 'user' : motion === 'reduced' ? 'always' : 'never'}>
      <LazyMotion features={loadMotion} strict>
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-accent px-3 py-1.5 text-xs text-accent-fg focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
        >
          {t('skipToContent')}
        </a>
        <ErrorBoundary whole>
        <Router hook={useActiveLocation} searchHook={useActiveSearch}>
          <div className="flex h-full flex-col">
            <TitleBar />
            <div className="flex min-h-0 flex-1">
              {!solo && <Sidebar />}
              <div className="flex min-w-0 flex-1 flex-col">
                <Workspace />
                <PipeTray />
              </div>
            </div>
            <PaletteHost />
            <SmartDrop />
            <JobTray />
            <ContextMenu />
            <Suspense fallback={null}>
              <Setup />
            </Suspense>
          </div>
        </Router>
        </ErrorBoundary>
        <div id="sr-live" role="status" aria-live="polite" className="sr-only" />
      </LazyMotion>
    </MotionConfig>
  );
}
