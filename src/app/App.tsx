import { useEffect } from 'react';
import { Route, Switch } from 'wouter';
import { LazyMotion } from 'motion/react';
import { settings } from '@/lib/settings';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from './CommandPalette';
import { SmartDrop } from './SmartDrop';
import { Home } from './Home';
import { ToolHost } from './ToolHost';
import { SettingsPage } from './SettingsPage';
import { PipeTray } from './PipeTray';

const loadMotion = () => import('@/design/motion-features').then((r) => r.default);

export function App() {
  const { theme, lang } = settings.use();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
  }, [theme, lang]);

  return (
    <LazyMotion features={loadMotion} strict>
      <div className="flex h-full">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="relative flex min-h-0 flex-1 flex-col overflow-auto">
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/t/:id/:section?">{(p) => <ToolHost id={p.id} section={p.section} />}</Route>
              <Route path="/settings" component={SettingsPage} />
              <Route component={Home} />
            </Switch>
          </main>
          <PipeTray />
        </div>
        <CommandPalette />
        <SmartDrop />
      </div>
    </LazyMotion>
  );
}
