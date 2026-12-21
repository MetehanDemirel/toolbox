import { useSyncExternalStore } from 'react';
import { createStore } from '@/lib/store';
import { kvGet, kvSet } from '@/lib/storage';

/**
 * The workspace: browser-style tabs, each holding one or two panes. Every pane has its own
 * back/forward history and its own route, so two tools can run side by side.
 * Routing is in-memory (wouter's Router `hook` per pane); the browser URL is left alone.
 */
export interface Pane {
  id: string;
  history: string[];
  index: number;
}
export interface Tab {
  id: string;
  panes: Pane[];
  split: 'h' | 'v' | null;
  active: number;
  /** split ratio of the first pane, 0.2..0.8 */
  ratio: number;
}
export interface Workspace {
  tabs: Tab[];
  active: string;
}

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;
const newPane = (path = '/'): Pane => ({ id: uid('p'), history: [path], index: 0 });
const newTabOf = (path = '/'): Tab => ({ id: uid('t'), panes: [newPane(path)], split: null, active: 0, ratio: 0.5 });

/** The Hub opened as its own window (`/hub-solo`): no sidebar or tabs, separate from the main layout. */
export const solo = typeof location !== 'undefined' && location.pathname.startsWith('/hub-solo');

const first = newTabOf(solo ? '/t/hub' : typeof location !== 'undefined' ? location.pathname + location.search.replace(/[?&]app=1/, '').replace(/^&/, '?') : '/');
export const workspace = createStore<Workspace>({ tabs: [first], active: first.id });

/** The app window keeps the layout between runs; browser tabs (other devices) start fresh. */
export const isAppWindow = typeof location !== 'undefined' && (new URLSearchParams(location.search).get('app') === '1' || sessionStorage.getItem('tb-app') === '1');
if (isAppWindow) sessionStorage.setItem('tb-app', '1');

export async function loadWorkspace() {
  if (!isAppWindow || solo) return;
  const saved = await kvGet<Workspace | null>('workspace', null);
  if (!saved?.tabs?.length) return;
  // a deep link (e.g. a hotkey opening /t/screenshot) wins over the restored tab
  const start = first.panes[0].history[0];
  const tabs = saved.tabs.map((t) => ({ ...t, panes: t.panes.map((p) => ({ ...p, history: p.history.slice(-50), index: Math.min(p.index, 49) })) }));
  const active = tabs.find((t) => t.id === saved.active) ?? tabs[0];
  workspace.set({ tabs, active: active.id });
  if (start !== '/') navigate(start);
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
workspace.subscribe(() => {
  if (!isAppWindow || solo) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void kvSet('workspace', workspace.get()), 500);
});

/* ── selectors ─────────────────────────────────────────── */

export const activeTab = (w = workspace.get()) => w.tabs.find((t) => t.id === w.active) ?? w.tabs[0];
export const activePane = (w = workspace.get()) => {
  const t = activeTab(w);
  return t.panes[Math.min(t.active, t.panes.length - 1)];
};
const findPane = (w: Workspace, id: string) => {
  for (const t of w.tabs) for (const p of t.panes) if (p.id === id) return p;
  return null;
};
export const panePath = (p: Pane) => p.history[p.index] ?? '/';

/* ── mutations ─────────────────────────────────────────── */

const mapPane = (id: string, fn: (p: Pane) => Pane) =>
  workspace.set((w) => ({ ...w, tabs: w.tabs.map((t) => ({ ...t, panes: t.panes.map((p) => (p.id === id ? fn(p) : p)) })) }));
const mapTab = (id: string, fn: (t: Tab) => Tab) => workspace.set((w) => ({ ...w, tabs: w.tabs.map((t) => (t.id === id ? fn(t) : t)) }));

export function navigatePane(paneId: string, to: string, opts?: { replace?: boolean }) {
  mapPane(paneId, (p) => {
    if (panePath(p) === to) return p;
    if (opts?.replace) return { ...p, history: p.history.map((h, i) => (i === p.index ? to : h)) };
    const history = [...p.history.slice(0, p.index + 1), to].slice(-50);
    return { ...p, history, index: history.length - 1 };
  });
}
/** Navigate the focused pane (sidebar, palette, hotkeys). */
export const navigate = (to: string, opts?: { replace?: boolean }) => navigatePane(activePane().id, to, opts);

export const canBack = (p: Pane) => p.index > 0;
export const canForward = (p: Pane) => p.index < p.history.length - 1;
export const back = (paneId = activePane().id) => mapPane(paneId, (p) => (canBack(p) ? { ...p, index: p.index - 1 } : p));
export const forward = (paneId = activePane().id) => mapPane(paneId, (p) => (canForward(p) ? { ...p, index: p.index + 1 } : p));

export function openTab(path = '/') {
  const t = newTabOf(path);
  workspace.set((w) => {
    const i = w.tabs.findIndex((x) => x.id === w.active);
    const tabs = [...w.tabs];
    tabs.splice(i + 1, 0, t);
    return { tabs, active: t.id };
  });
}
export function closeTab(id: string) {
  workspace.set((w) => {
    if (w.tabs.length === 1) {
      const t = newTabOf('/');
      return { tabs: [t], active: t.id };
    }
    const i = w.tabs.findIndex((t) => t.id === id);
    const tabs = w.tabs.filter((t) => t.id !== id);
    const active = w.active === id ? tabs[Math.min(i, tabs.length - 1)].id : w.active;
    return { tabs, active };
  });
}
export const selectTab = (id: string) => workspace.set((w) => ({ ...w, active: id }));
export function cycleTab(dir: 1 | -1) {
  const w = workspace.get();
  const i = w.tabs.findIndex((t) => t.id === w.active);
  selectTab(w.tabs[(i + dir + w.tabs.length) % w.tabs.length].id);
}
export function moveTab(from: number, to: number) {
  workspace.set((w) => {
    const tabs = [...w.tabs];
    const [t] = tabs.splice(from, 1);
    tabs.splice(to, 0, t);
    return { ...w, tabs };
  });
}

/** Split the active tab; the new pane starts on the home screen (pick any tool there). */
export function split(dir: 'h' | 'v', path = '/') {
  const t = activeTab();
  if (t.panes.length > 1) return mapTab(t.id, (x) => ({ ...x, split: dir }));
  mapTab(t.id, (x) => ({ ...x, panes: [...x.panes, newPane(path)], split: dir, active: 1 }));
}
export function closePane(paneId: string) {
  workspace.set((w) => ({
    ...w,
    tabs: w.tabs.map((t) => {
      if (t.panes.length < 2 || !t.panes.some((p) => p.id === paneId)) return t;
      return { ...t, panes: t.panes.filter((p) => p.id !== paneId), split: null, active: 0 };
    }),
  }));
}
export function focusPane(paneId: string) {
  const w = workspace.get();
  const t = w.tabs.find((x) => x.panes.some((p) => p.id === paneId));
  if (!t) return;
  const i = t.panes.findIndex((p) => p.id === paneId);
  if (t.active !== i || w.active !== t.id) workspace.set((x) => ({ ...x, active: t.id, tabs: x.tabs.map((y) => (y.id === t.id ? { ...y, active: i } : y)) }));
}
export const setRatio = (tabId: string, ratio: number) => mapTab(tabId, (t) => ({ ...t, ratio: Math.max(0.2, Math.min(0.8, ratio)) }));
/** The other pane of a split tab, if any (Send-to "open beside"). */
export function otherPane(): Pane | null {
  const t = activeTab();
  return t.panes.length > 1 ? t.panes[t.active === 0 ? 1 : 0] : null;
}
/** Open a path beside the current pane, splitting if needed. */
export function openBeside(path: string) {
  const o = otherPane();
  if (o) {
    navigatePane(o.id, path);
    focusPane(o.id);
  } else split('v', path);
}

/* ── wouter hooks ──────────────────────────────────────── */

const splitPath = (full: string) => {
  const q = full.indexOf('?');
  return q < 0 ? [full, ''] : [full.slice(0, q), full.slice(q + 1)];
};

const paneHooks = new Map<string, { hook: () => [string, (to: string, o?: { replace?: boolean }) => void]; search: () => string }>();
/** Location hooks bound to one pane, stable per pane id. */
export function paneRouting(paneId: string) {
  let h = paneHooks.get(paneId);
  if (!h) {
    const get = () => {
      const p = findPane(workspace.get(), paneId);
      return p ? panePath(p) : '/';
    };
    const nav = (to: string, o?: { replace?: boolean }) => navigatePane(paneId, to, o);
    h = {
      hook: () => [splitPath(useSyncExternalStore(workspace.subscribe, get, get))[0], nav],
      search: () => splitPath(useSyncExternalStore(workspace.subscribe, get, get))[1],
    };
    paneHooks.set(paneId, h);
  }
  return h;
}

/**
 * Open a page from the sidebar, palette, Home or a hotkey: jump to the tab that already shows it,
 * otherwise open it in the focused pane. New tabs only on request (middle-click, Ctrl+click, menu).
 */
export function openPage(to: string, opts?: { replace?: boolean }) {
  const key = (p: string) => p.split('?')[0].split('/').slice(0, 3).join('/');
  const w = workspace.get();
  const here = activePane(w);
  if (!opts?.replace && key(to) !== '/' && key(panePath(here)) !== key(to))
    for (const t of w.tabs)
      for (const p of t.panes)
        if (key(panePath(p)) === key(to)) {
          if (panePath(p) !== to) navigatePane(p.id, to);
          focusPane(p.id);
          return;
        }
  navigatePane(here.id, to, opts);
}

const activeGet = () => panePath(activePane());
/** Location hook for everything outside the panes: it follows the focused pane. */
export const useActiveLocation = (): [string, (to: string, o?: { replace?: boolean }) => void] => [
  splitPath(useSyncExternalStore(workspace.subscribe, activeGet, activeGet))[0],
  openPage,
];
export const useActiveSearch = () => splitPath(useSyncExternalStore(workspace.subscribe, activeGet, activeGet))[1];
