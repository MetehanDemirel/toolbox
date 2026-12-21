/**
 * Hub client: one WebSocket to the host's hub (this PC, or another PC through the local relay),
 * plus helpers for attachments and remote files. UI state lives in the `hub` store.
 */
import { createStore } from './store';
import { kvGet, kvSet } from './storage';

export interface Member {
  id: string;
  name: string;
  color: string;
  device: string;
  voice: string | null;
  sharing: boolean;
}
export interface Channel {
  id: string;
  name: string;
  kind: 'text' | 'voice';
}
export interface HubFile {
  id: string;
  name: string;
  size: number;
  mime: string;
}
export interface Msg {
  id: string;
  channel: string;
  from: string;
  name: string;
  color: string;
  text: string;
  files: HubFile[];
  reply?: { id: string; name: string; text: string } | null;
  at: number;
  edited?: boolean;
  deleted?: boolean;
  reactions?: Record<string, string[]>;
}
/** Where the hub lives: this PC, or another one reached through our relay. */
export type Target = { kind: 'local' } | { kind: 'remote'; host: string; token: string; label?: string };

export interface HubState {
  status: 'off' | 'connecting' | 'online' | 'error';
  error?: string;
  target: Target | null;
  you: string | null;
  isHost: boolean;
  members: Member[];
  channels: Channel[];
  messages: Record<string, Msg[]>;
  unread: Record<string, number>;
  typing: Record<string, { name: string; until: number }[]>;
  active: string;
}

export const hub = createStore<HubState>({ status: 'off', target: null, you: null, isHost: false, members: [], channels: [], messages: {}, unread: {}, typing: {}, active: 'general' });

export interface Me {
  name: string;
  color: string;
}
export const COLORS = ['#a3e635', '#38bdf8', '#f472b6', '#fbbf24', '#a78bfa', '#34d399', '#fb7185', '#f97316'];
// Phones and browsers reach the host's own settings store, so their identity stays on the device.
const onThisPc = () => typeof location !== 'undefined' && ['127.0.0.1', 'localhost'].includes(location.hostname);
export async function loadMe(): Promise<Me | null> {
  if (onThisPc()) return kvGet<Me | null>('hub-me', null);
  try {
    return JSON.parse(localStorage.getItem('toolbox:hub-me') ?? 'null');
  } catch {
    return null;
  }
}
export async function saveMe(m: Me) {
  if (onThisPc()) return kvSet('hub-me', m);
  try {
    localStorage.setItem('toolbox:hub-me', JSON.stringify(m));
  } catch {
    /* private mode: ask again next time */
  }
}

const isLocalPage = () => ['127.0.0.1', 'localhost'].includes(location.hostname);

/** Parse a pairing link like http://192.168.1.5:47800/?t=abc… into a remote target. */
export function parseInvite(s: string): Target | null {
  try {
    const u = new URL(s.trim().includes('://') ? s.trim() : `http://${s.trim()}`);
    const token = u.searchParams.get('t');
    if (!token || !/^[0-9a-f]{16,96}$/i.test(token)) return null;
    return { kind: 'remote', host: u.host, token };
  } catch {
    return null;
  }
}

/** API path on the hub host (this PC, or relayed to another PC). */
export function hubUrl(path: string, t: Target | null = hub.get().target): string {
  if (t?.kind === 'remote') {
    const sep = path.includes('?') ? '&' : '?';
    return `/api/hub/remote/http/${path.replace(/^\//, '')}${sep}host=${encodeURIComponent(t.host)}&token=${t.token}`;
  }
  return `/api/${path.replace(/^\//, '')}`;
}
export const fileUrl = (id: string) => hubUrl(`hub/file/${id}`);

let ws: WebSocket | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
let pinger: ReturnType<typeof setInterval> | undefined;
let wanted = false;
type SignalHandler = (from: string, data: Record<string, unknown>, name: string) => void;
const signalHandlers = new Set<SignalHandler>();
export const onSignal = (fn: SignalHandler) => (signalHandlers.add(fn), () => void signalHandlers.delete(fn));

export function send(m: Record<string, unknown>) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}
export const signal = (to: string, data: Record<string, unknown>) => send({ t: 'signal', to, data });

export async function connect(target: Target, me: Me) {
  wanted = true;
  disconnect(false);
  wanted = true;
  hub.set((s) => ({ ...s, status: 'connecting', target, error: undefined }));
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const url =
    target.kind === 'remote' && isLocalPage()
      ? `${proto}://${location.host}/api/hub/remote/ws?host=${encodeURIComponent(target.host)}&token=${target.token}`
      : `${proto}://${location.host}/api/hub/ws`;
  const sock = new WebSocket(url);
  ws = sock;
  sock.onopen = () => {
    const ua = navigator.userAgent;
    const device = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : isLocalPage() ? 'PC' : 'Browser';
    sock.send(JSON.stringify({ t: 'hello', name: me.name, color: me.color, device }));
    clearInterval(pinger);
    pinger = setInterval(() => send({ t: 'ping' }), 20000);
  };
  sock.onmessage = (e) => handle(JSON.parse(String(e.data)));
  sock.onclose = () => {
    if (ws !== sock) return;
    ws = null;
    clearInterval(pinger);
    if (!wanted) return hub.set((s) => ({ ...s, status: 'off' }));
    hub.set((s) => ({ ...s, status: 'connecting', error: s.status === 'online' ? undefined : s.error }));
    retry = setTimeout(() => void connect(target, me), 2500);
  };
}

export function disconnect(forget = true) {
  wanted = false;
  clearTimeout(retry);
  clearInterval(pinger);
  const s = ws;
  ws = null;
  s?.close();
  if (forget) hub.set((x) => ({ ...x, status: 'off', you: null, members: [], messages: {} }));
}

function handle(m: Record<string, unknown>) {
  const t = m.t as string;
  if (t === 'welcome') {
    const channels = m.channels as Channel[];
    hub.set((s) => ({ ...s, status: 'online', you: m.you as string, isHost: !!m.host && s.target?.kind === 'local', members: m.members as Member[], channels, active: channels.some((c) => c.id === s.active) ? s.active : 'general' }));
    send({ t: 'history', channel: hub.get().active });
  } else if (t === 'members') hub.set((s) => ({ ...s, members: m.members as Member[] }));
  else if (t === 'channels') hub.set((s) => ({ ...s, channels: m.channels as Channel[] }));
  else if (t === 'history') {
    const ch = m.channel as string;
    const older = m.messages as Msg[];
    hub.set((s) => {
      const have = s.messages[ch] ?? [];
      const ids = new Set(have.map((x) => x.id));
      return { ...s, messages: { ...s.messages, [ch]: [...older.filter((x) => !ids.has(x.id)), ...have].sort((a, b) => a.at - b.at) } };
    });
  } else if (t === 'message') {
    const msg = m.message as Msg;
    hub.set((s) => ({
      ...s,
      messages: { ...s.messages, [msg.channel]: [...(s.messages[msg.channel] ?? []), msg] },
      unread: msg.channel === s.active && document.visibilityState === 'visible' ? s.unread : { ...s.unread, [msg.channel]: (s.unread[msg.channel] ?? 0) + 1 },
      typing: { ...s.typing, [msg.channel]: (s.typing[msg.channel] ?? []).filter((x) => x.name !== msg.name) },
    }));
    if (msg.from !== hub.get().you && document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(msg.name, { body: msg.text || msg.files.map((f) => f.name).join(', '), silent: false });
    }
  } else if (t === 'edit' || t === 'delete' || t === 'react') {
    const ch = m.channel as string;
    hub.set((s) => ({
      ...s,
      messages: {
        ...s.messages,
        [ch]: (s.messages[ch] ?? []).map((x) => {
          if (x.id !== m.id) return x;
          if (t === 'edit') return { ...x, text: m.text as string, edited: true };
          if (t === 'delete') return { ...x, deleted: true, text: '', files: [] };
          const r = { ...(x.reactions ?? {}) };
          const who = m.by as string;
          const list = r[m.emoji as string] ?? [];
          r[m.emoji as string] = list.includes(who) ? list.filter((n) => n !== who) : [...list, who];
          return { ...x, reactions: r };
        }),
      },
    }));
  } else if (t === 'typing') {
    const ch = m.channel as string;
    hub.set((s) => ({ ...s, typing: { ...s.typing, [ch]: [...(s.typing[ch] ?? []).filter((x) => x.name !== m.name), { name: m.name as string, until: Date.now() + 4000 }] } }));
  } else if (t === 'signal') {
    for (const h of signalHandlers) h(m.from as string, m.data as Record<string, unknown>, m.name as string);
  } else if (t === 'closed') {
    hub.set((s) => ({ ...s, status: 'error', error: 'host-closed' }));
  } else if (t === 'error') {
    hub.set((s) => ({ ...s, status: 'error', error: m.error as string }));
  }
}

export function openChannel(id: string) {
  hub.set((s) => ({ ...s, active: id, unread: { ...s.unread, [id]: 0 } }));
  if (!hub.get().messages[id]) send({ t: 'history', channel: id });
}

export async function uploadFile(f: File, onProgress?: (p: number) => void): Promise<HubFile> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', hubUrl(`hub/upload?name=${encodeURIComponent(f.name)}`));
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve(JSON.parse(x.responseText)) : reject(new Error(x.responseText || String(x.status))));
    x.onerror = () => reject(new Error('network'));
    x.send(f);
  });
}

/** Host the hub on this PC. */
export async function setHosting(on: boolean) {
  await fetch('/api/hub/host', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }) });
}
export async function hubInfo(): Promise<{ hosting: boolean; members: Member[] } | null> {
  const r = await fetch('/api/hub/info').catch(() => null);
  return r?.ok ? r.json() : null;
}

export const recentHosts = () => kvGet<Target[]>('hub-hosts', []);
export async function rememberHost(t: Target) {
  if (t.kind !== 'remote') return;
  const list = (await recentHosts()).filter((x) => x.kind === 'remote' && x.host !== t.host);
  await kvSet('hub-hosts', [t, ...list].slice(0, 8));
}
