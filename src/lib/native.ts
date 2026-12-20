/** Client for /api/native/* (this PC only) and /api/drop/* (LAN File Drop). */

export class NativeError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function check(r: Response) {
  if (!r.ok) {
    const msg = await r.text().catch(() => '');
    throw new NativeError(r.status === 502 || r.status === 504 ? 'app-not-running' : msg || r.statusText, r.status);
  }
  return r;
}

export async function nget<T>(path: string): Promise<T> {
  return (await check(await fetch(`/api/native/${path}`))).json();
}

export async function npost<T>(path: string, body: unknown = {}): Promise<T> {
  return (await check(await fetch(`/api/native/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }))).json();
}

export async function nblob(path: string, body?: unknown): Promise<Blob> {
  const r = await fetch(`/api/native/${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return (await check(r)).blob();
}

/** Native file/folder picker; returns absolute paths (empty when cancelled). */
export const pickPaths = (kind: 'file' | 'files' | 'folder' | 'save', title?: string) => npost<string[]>('pick', { kind, title });

export const reveal = (path: string) => fetch('/api/native/reveal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path }) });

/** Human message for the common failure: the UI is open in a browser but the app isn't running. */
export const nativeErrorText = (e: unknown, tr: boolean) =>
  e instanceof NativeError && e.message === 'app-not-running'
    ? tr
      ? 'Bu araç toolbox uygulaması çalışırken kullanılabilir.'
      : 'This tool needs the toolbox app to be running.'
    : e instanceof NativeError && e.status === 403
      ? tr
        ? 'Bu araç yalnızca toolbox’ın çalıştığı bilgisayarda kullanılabilir.'
        : 'This tool only works on the PC running toolbox.'
      : e instanceof Error
        ? e.message
        : String(e);
