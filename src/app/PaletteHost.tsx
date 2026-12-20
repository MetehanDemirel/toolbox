import { lazy, Suspense, useEffect, useState } from 'react';
import { paletteOpen } from './uiState';

// cmdk, Radix dialog and the fuzzy matcher stay out of the startup bundle until first use.
const load = () => import('./CommandPalette');
const CommandPalette = lazy(load);

export function PaletteHost() {
  const open = paletteOpen.use();
  const [wanted, setWanted] = useState(false);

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
    // Global hotkey from the desktop app (Alt+Space by default).
    const onCmd = (e: Event) => (e as CustomEvent<string>).detail === 'palette' && paletteOpen.set(true);
    window.addEventListener('tb:command', onCmd);
    // Warm the chunk once the app is idle so the first open is instant.
    const idle = setTimeout(() => void load(), 2500);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('tb:command', onCmd);
      clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    if (open) setWanted(true);
  }, [open]);

  return wanted ? (
    <Suspense fallback={null}>
      <CommandPalette />
    </Suspense>
  ) : null;
}
