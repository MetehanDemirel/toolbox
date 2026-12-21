import { lazy, Suspense, useEffect } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { LazyMotion, MotionConfig } from 'motion/react';
import { settings } from '@/lib/settings';
import { useI18n } from '@/lib/i18n';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { PaletteHost } from './PaletteHost';
import { SmartDrop } from './SmartDrop';
import { Home } from './Home';
import { ToolHost } from './ToolHost';
import { SettingsPage } from './SettingsPage';
import { PipeTray } from './PipeTray';
import { JobTray } from './JobTray';
import { Onboarding } from './Permissions';

const LicensesPage = lazy(() => import('./LicensesPage'));
const loadMotion = () => import('@/design/motion-features').then((r) => r.default);

export function App() {
  const { theme, lang, uiScale, codeSize, density, motion, focusRing } = settings.use();
  const { t } = useI18n();
  const [, navigate] = useLocation();

  // Navigation requests from the desktop app's hotkeys and tray (e.g. the screenshot hotkey).
  useEffect(() => {
    const onCmd = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d.startsWith('/')) navigate(d);
    };
    window.addEventListener('tb:command', onCmd);
    return () => window.removeEventListener('tb:command', onCmd);
  }, [navigate]);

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
    el.dataset.density = density;
    el.dataset.motion = motion;
    el.dataset.focus = focusRing;
    el.lang = lang;
    el.style.zoom = String(uiScale / 100);
    el.style.setProperty('--code-size', `${codeSize}px`);
  }, [theme, lang, uiScale, codeSize, density, motion, focusRing]);

  return (
    <MotionConfig reducedMotion={motion === 'system' ? 'user' : motion === 'reduced' ? 'always' : 'never'}>
      <LazyMotion features={loadMotion} strict>
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-accent px-3 py-1.5 text-xs text-accent-fg focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
        >
          {t('skipToContent')}
        </a>
        <div className="flex h-full">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main id="main" tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col overflow-auto outline-none">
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
            </main>
            <PipeTray />
          </div>
          <PaletteHost />
          <SmartDrop />
          <JobTray />
          <Onboarding />
        </div>
        <div id="sr-live" role="status" aria-live="polite" className="sr-only" />
      </LazyMotion>
    </MotionConfig>
  );
}
