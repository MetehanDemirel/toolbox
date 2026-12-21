/**
 * Persistent key-value storage. The Rust server owns the data (shared by the app window
 * and every browser tab); when the API is unreachable (plain `vite` dev) we fall back
 * to localStorage so the UI still works.
 */
let apiAvailable: Promise<boolean> | null = null;

function api(): Promise<boolean> {
  apiAvailable ??= fetch('/api/info', { credentials: 'same-origin' })
    .then((r) => r.ok && (r.headers.get('content-type') ?? '').includes('json'))
    .catch(() => false);
  return apiAvailable;
}

export const hasServer = api;

const lsKey = (k: string) => `toolbox:${k}`;

export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  if (await api()) {
    const r = await fetch(`/api/kv/${encodeURIComponent(key)}`, { credentials: 'same-origin' });
    const v = r.ok ? ((await r.json()) as T | null) : null;
    return v ?? fallback;
  }
  try {
    const raw = localStorage.getItem(lsKey(key));
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  if (await api()) {
    await fetch(`/api/kv/${encodeURIComponent(key)}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(value),
    });
    return;
  }
  try {
    localStorage.setItem(lsKey(key), JSON.stringify(value));
  } catch {
    /* storage blocked; settings just won't persist */
  }
}

export interface ServerInfo {
  version: string;
  port: number;
  lan: boolean;
  lanUrl: string | null;
  localUrl: string;
}

export async function serverInfo(): Promise<ServerInfo | null> {
  if (!(await api())) return null;
  const r = await fetch('/api/info', { credentials: 'same-origin' });
  return r.ok ? ((await r.json()) as ServerInfo) : null;
}

export interface LanDiag {
  adapters: { name: string; ip: string }[];
  current: string | null;
  firewall: boolean;
  windows: boolean;
}

export async function lanDiag(): Promise<LanDiag | null> {
  if (!(await api())) return null;
  const r = await fetch('/api/lan/diag', { credentials: 'same-origin' });
  return r.ok ? ((await r.json()) as LanDiag) : null;
}

/** Ask Windows to let phones in (one UAC prompt); true when the rule is in place afterwards. */
export async function fixFirewall(): Promise<boolean> {
  const r = await fetch('/api/lan/firewall', { method: 'POST', credentials: 'same-origin' });
  return r.ok;
}

export async function setLan(on: boolean, ip?: string): Promise<ServerInfo | null> {
  if (!(await api())) return null;
  const r = await fetch('/api/lan', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ on, ip }),
  });
  return r.ok ? ((await r.json()) as ServerInfo) : null;
}

/** Ask the native side to open the local URL in the default browser. */
export async function openInBrowser(): Promise<void> {
  if (await api()) await fetch('/api/open-browser', { method: 'POST', credentials: 'same-origin' });
}
