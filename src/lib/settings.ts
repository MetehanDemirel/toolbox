import { createStore } from './store';
import { kvGet, kvSet } from './storage';
import type { Lang } from './types';

export type Theme = 'dark' | 'dim' | 'midnight' | 'light' | 'paper' | 'contrast';
export type Accent = 'lime' | 'blue' | 'violet' | 'rose' | 'amber' | 'teal' | 'mono';
export type Backdrop = 'flat' | 'gradient' | 'aurora';

export interface Settings {
  lang: Lang;
  theme: Theme;
  accent: Accent;
  backdrop: Backdrop;
  /** macOS-style pointer instead of the system one */
  macCursor: boolean;
  favorites: string[];
  recents: string[];
  sidebarCollapsed: boolean;
  /** UI zoom in percent (90–130). */
  uiScale: number;
  /** Monospace / code font size in px. */
  codeSize: number;
  density: 'compact' | 'comfortable';
  motion: 'system' | 'reduced' | 'full';
  focusRing: 'subtle' | 'bold';
  /** Categories hidden from home and sidebar (still searchable). */
  hiddenCategories: string[];
  /** Show every tool in each category instead of the top few. */
  expandAll: boolean;
  /** Open counts per tool id, used to rank lists. Stays on this device. */
  usage: Record<string, number>;
}

const defaults: Settings = {
  lang: 'tr',
  theme: 'dark',
  accent: 'lime',
  backdrop: 'flat',
  macCursor: true,
  favorites: [],
  recents: [],
  sidebarCollapsed: false,
  uiScale: 100,
  codeSize: 12.5,
  density: 'compact',
  motion: 'system',
  focusRing: 'subtle',
  hiddenCategories: [],
  expandAll: false,
  usage: {},
};

export const settings = createStore<Settings>(defaults);

let loaded = false;
/**
 * Usage counts as they were at launch. Lists rank by this snapshot so they don't reshuffle
 * while you click around; new usage takes effect on the next start (or a usage reset).
 */
export let usageAtLaunch: Record<string, number> = {};
export async function loadSettings() {
  const s = await kvGet<Partial<Settings>>('settings', {});
  settings.set({ ...defaults, ...s });
  usageAtLaunch = { ...(s.usage ?? {}) };
  loaded = true;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
settings.subscribe(() => {
  if (!loaded) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void kvSet('settings', settings.get()), 250);
});

export const updateSettings = (patch: Partial<Settings>) => {
  if (patch.usage) usageAtLaunch = { ...patch.usage };
  settings.set((s) => ({ ...s, ...patch }));
};

export function toggleFavorite(id: string) {
  settings.set((s) => ({
    ...s,
    favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id],
  }));
}

export function toggleCategory(c: string) {
  settings.set((s) => ({
    ...s,
    hiddenCategories: s.hiddenCategories.includes(c)
      ? s.hiddenCategories.filter((x) => x !== c)
      : [...s.hiddenCategories, c],
  }));
}

export function pushRecent(id: string) {
  settings.set((s) => ({
    ...s,
    recents: [id, ...s.recents.filter((r) => r !== id)].slice(0, 8),
    usage: { ...s.usage, [id]: (s.usage[id] ?? 0) + 1 },
  }));
}
