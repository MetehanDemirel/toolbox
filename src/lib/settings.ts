import { createStore } from './store';
import { kvGet, kvSet } from './storage';
import type { Lang } from './types';

export interface Settings {
  lang: Lang;
  theme: 'dark' | 'light';
  favorites: string[];
  recents: string[];
  sidebarCollapsed: boolean;
}

const defaults: Settings = { lang: 'tr', theme: 'dark', favorites: [], recents: [], sidebarCollapsed: false };

export const settings = createStore<Settings>(defaults);

let loaded = false;
export async function loadSettings() {
  const s = await kvGet<Partial<Settings>>('settings', {});
  settings.set({ ...defaults, ...s });
  loaded = true;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
settings.subscribe(() => {
  if (!loaded) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void kvSet('settings', settings.get()), 250);
});

export const updateSettings = (patch: Partial<Settings>) => settings.set((s) => ({ ...s, ...patch }));

export function toggleFavorite(id: string) {
  settings.set((s) => ({
    ...s,
    favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id],
  }));
}

export function pushRecent(id: string) {
  settings.set((s) => ({ ...s, recents: [id, ...s.recents.filter((r) => r !== id)].slice(0, 8) }));
}
