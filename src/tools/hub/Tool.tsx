import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CornerUpLeft,
  Download,
  ExternalLink,
  File as FileIcon,
  Folder,
  FolderPlus,
  Hash,
  Headphones,
  HeadphoneOff,
  Laptop,
  LogOut,
  Maximize2,
  Mic,
  MicOff,
  MonitorUp,
  MonitorX,
  MousePointer2,
  Paperclip,
  Pencil,
  Plus,
  Radio,
  Send,
  Smartphone,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { serverInfo, setLan } from '@/lib/storage';
import { pickPaths } from '@/lib/native';
import { saveFile } from '@/lib/jobs';
import {
  COLORS,
  connect,
  disconnect,
  fileUrl,
  hub,
  hubInfo,
  hubUrl,
  loadMe,
  openChannel,
  parseInvite,
  recentHosts,
  rememberHost,
  saveMe,
  send,
  setHosting,
  uploadFile,
  type HubFile,
  type Me,
  type Msg,
  type Target,
} from '@/lib/hub';
import {
  answerControl,
  joinVoice,
  leaveVoice,
  myScreen,
  requestControl,
  rtc,
  sendControl,
  setBitrate,
  setDeafened,
  setMuted,
  setPushToTalk,
  startShare,
  stopControl,
  stopShare,
  talk,
} from '@/lib/rtc';
import { Button, cx, formatBytes, Input, Select, Toggle } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

const isLocalPage = () => ['127.0.0.1', 'localhost'].includes(location.hostname);
const REACTIONS = ['👍', '❤️', '😂', '🎉', '😮', '👀'];

export default function HubTool(_props: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const s = hub.use();
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    void loadMe().then((m) => {
      setMe(m ?? { name: '', color: COLORS[Math.floor(Math.random() * COLORS.length)] });
      // phones and browsers on the LAN already talk to the host: rejoin right away when they've been here before
      if (m?.name && !isLocalPage() && hub.get().status === 'off') void connect({ kind: 'local' }, m);
    });
  }, []);
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission().catch(() => {});
  }, []);

  if (!me) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {s.status === 'online' ? <HubMain me={me} tr={tr} /> : <Lobby me={me} setMe={setMe} tr={tr} />}
      <ControlPrompt tr={tr} />
    </div>
  );
}

/* ── lobby: who am I, host or join ─────────────────────────── */

function Lobby({ me, setMe, tr }: { me: Me; setMe: (m: Me) => void; tr: boolean }) {
  const s = hub.use();
  const [hosting, setHost] = useState<boolean | null>(null);
  const [invite, setInvite] = useState('');
  const [lanUrl, setLanUrl] = useState<string | null>(null);
  const [qr, setQr] = useState('');
  const [recent, setRecent] = useState<Target[]>([]);
  const local = isLocalPage();

  useEffect(() => {
    if (!local) return;
    void hubInfo().then((i) => setHost(!!i?.hosting));
    void serverInfo().then((i) => setLanUrl(i?.lanUrl ?? null));
    void recentHosts().then(setRecent);
  }, [local]);
  const joinUrl = lanUrl ? lanUrl.replace('/?t=', '/t/hub?t=') : '';
  useEffect(() => {
    if (!joinUrl || !hosting) return setQr('');
    void import('qrcode').then((Q) => Q.toString(joinUrl, { type: 'svg', margin: 1 })).then(setQr);
  }, [joinUrl, hosting]);

  const ready = me.name.trim().length > 0;
  const go = async (t: Target) => {
    await saveMe(me);
    if (t.kind === 'remote') await rememberHost(t);
    void connect(t, me);
  };
  const host = async () => {
    if (!lanUrl) {
      const i = await setLan(true);
      setLanUrl(i?.lanUrl ?? null);
    }
    await setHosting(true);
    setHost(true);
    await go({ kind: 'local' });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{tr ? 'Hub: yerel ağda sohbet, sesli görüşme ve ekran paylaşımı' : 'Hub: chat, voice and screen sharing on your network'}</h2>
        <p className="text-xs text-muted">
          {tr
            ? 'İnternet ve hesap yok. Bir bilgisayar Hub’ı açar, aynı Wi‑Fi’deki bilgisayarlar ve telefonlar katılır. Mesajlar ve dosyalar açan bilgisayarda saklanır.'
            : 'No internet, no accounts. One PC hosts, PCs and phones on the same Wi‑Fi join. Messages and files are kept on the host PC.'}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4">
        <label className="flex flex-col gap-1 text-2xs text-faint">
          {tr ? 'Görünen adınız' : 'Your display name'}
          <Input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value.slice(0, 40) })} placeholder={tr ? 'ör. Mete' : 'e.g. Alex'} className="w-56" autoFocus />
        </label>
        <div className="flex gap-1.5 pb-1">
          {COLORS.map((c) => (
            <button key={c} type="button" aria-label={c} onClick={() => setMe({ ...me, color: c })} className={cx('size-6 rounded-full', me.color === c && 'ring-2 ring-fg ring-offset-2 ring-offset-[var(--surface)]')} style={{ background: c }} />
          ))}
        </div>
        <Avatar name={me.name || '?'} color={me.color} size={36} className="ml-auto" />
      </div>
      {s.status === 'connecting' && <p className="text-xs text-muted">{tr ? 'Bağlanılıyor…' : 'Connecting…'}</p>}
      {s.status === 'error' && <p className="text-xs text-err">{s.error === 'unreachable' ? (tr ? 'O bilgisayara ulaşılamadı. Aynı ağda mısınız, Hub açık mı?' : 'Could not reach that PC. Same network? Is its Hub on?') : s.error === 'host-closed' ? (tr ? 'Hub kapatıldı.' : 'The hub was closed.') : s.error}</p>}
      {!local ? (
        <Button variant="accent" disabled={!ready} onClick={() => void go({ kind: 'local' })}>
          {tr ? 'Katıl' : 'Join'}
        </Button>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <Radio size={15} className="text-accent" /> {tr ? 'Bu bilgisayarda aç' : 'Host on this PC'}
            </h3>
            <p className="text-2xs text-muted">{tr ? 'Diğerleri QR’ı okutarak veya bağlantıyla katılır.' : 'Others join by scanning the QR or pasting the link.'}</p>
            {hosting && qr ? (
              <div className="flex items-center gap-3">
                <div className="size-28 shrink-0 rounded-lg bg-white p-1 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <code className="truncate font-mono text-2xs text-muted">{joinUrl.replace(/\?t=.*/, '')}</code>
                  <Button variant="ghost" onClick={() => void navigator.clipboard?.writeText(joinUrl)}>
                    {tr ? 'Davet bağlantısını kopyala' : 'Copy invite link'}
                  </Button>
                </div>
              </div>
            ) : null}
            <div className="flex gap-2">
              <Button variant="accent" disabled={!ready} onClick={() => void host()}>
                {hosting ? (tr ? 'Hub’a gir' : 'Enter the hub') : tr ? 'Hub’ı başlat' : 'Start the hub'}
              </Button>
              {hosting && (
                <Button variant="ghost" onClick={() => void setHosting(false).then(() => setHost(false))}>
                  {tr ? 'Kapat' : 'Turn off'}
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <Laptop size={15} className="text-accent" /> {tr ? 'Başka bir bilgisayara katıl' : 'Join another PC'}
            </h3>
            <p className="text-2xs text-muted">{tr ? 'Onun Hub’ındaki davet bağlantısını yapıştırın.' : 'Paste the invite link from its Hub.'}</p>
            <div className="flex gap-2">
              <Input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="http://192.168.1.5:47800/t/hub?t=…" className="min-w-0 flex-1" />
              <Button variant="accent" disabled={!ready || !parseInvite(invite)} onClick={() => void go(parseInvite(invite)!)}>
                {tr ? 'Katıl' : 'Join'}
              </Button>
            </div>
            {recent.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-2xs text-faint">{tr ? 'Son katıldıklarınız' : 'Recently joined'}</span>
                {recent.map((r) =>
                  r.kind === 'remote' ? (
                    <button key={r.host} type="button" disabled={!ready} onClick={() => void go(r)} className="flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-surface-2 disabled:opacity-40">
                      <Laptop size={13} className="text-muted" /> {r.host}
                      <ChevronRight size={13} className="ml-auto text-faint" />
                    </button>
                  ) : null,
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── main layout ───────────────────────────────────────────── */

type View = { kind: 'chat' } | { kind: 'voice' } | { kind: 'folders' };

function HubMain({ me, tr }: { me: Me; tr: boolean }) {
  const s = hub.use();
  const r = rtc.use();
  const [view, setView] = useState<View>({ kind: 'chat' });
  const text = s.channels.filter((c) => c.kind === 'text');
  const voice = s.channels.filter((c) => c.kind === 'voice');
  const online = s.members;

  // push-to-talk on the space bar outside text fields
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as HTMLElement).closest('input, textarea')) return;
      talk(e.type === 'keydown');
    };
    window.addEventListener('keydown', k);
    window.addEventListener('keyup', k);
    return () => {
      window.removeEventListener('keydown', k);
      window.removeEventListener('keyup', k);
    };
  }, []);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[220px_1fr] overflow-hidden rounded-lg border border-line max-md:grid-cols-1 lg:grid-cols-[220px_1fr_200px]">
      {/* channels */}
      <aside className="flex min-h-0 flex-col bg-sunken max-md:hidden">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <Radio size={14} className="text-accent" />
          <span className="truncate text-sm font-semibold">{s.target?.kind === 'remote' ? s.target.host : tr ? 'Hub (bu bilgisayar)' : 'Hub (this PC)'}</span>
          {isLocalPage() && (
            <button
              type="button"
              title={tr ? 'Ayrı pencerede aç' : 'Open in its own window'}
              className="ml-auto text-faint hover:text-fg"
              onClick={() => void fetch('/api/window/hub', { method: 'POST' })}
            >
              <ExternalLink size={13} />
            </button>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-2">
          <Section label={tr ? 'Yazı kanalları' : 'Text channels'} onAdd={() => { const n = prompt(tr ? 'Kanal adı' : 'Channel name'); if (n) send({ t: 'channel', name: n, kind: 'text' }); }}>
            {text.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => (openChannel(c.id), setView({ kind: 'chat' }))}
                className={cx('flex items-center gap-1.5 rounded-md px-2 py-1 text-left text-sm', view.kind === 'chat' && s.active === c.id ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg')}
              >
                <Hash size={14} className="text-faint" />
                <span className="flex-1 truncate">{c.name}</span>
                {!!s.unread[c.id] && <span className="rounded-full bg-accent px-1.5 font-mono text-2xs text-accent-fg">{s.unread[c.id]}</span>}
              </button>
            ))}
          </Section>
          <Section label={tr ? 'Ses kanalları' : 'Voice channels'} onAdd={() => { const n = prompt(tr ? 'Kanal adı' : 'Channel name'); if (n) send({ t: 'channel', name: n, kind: 'voice' }); }}>
            {voice.map((c) => {
              const inside = online.filter((m) => m.voice === c.id);
              return (
                <div key={c.id}>
                  <button
                    type="button"
                    onClick={() => (r.channel === c.id ? setView({ kind: 'voice' }) : void joinVoice(c.id).then(() => setView({ kind: 'voice' })))}
                    className={cx('flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-sm', r.channel === c.id ? 'text-accent' : 'text-muted hover:bg-surface-2/60 hover:text-fg')}
                  >
                    <Volume2 size={14} />
                    <span className="flex-1 truncate">{c.name}</span>
                  </button>
                  {inside.map((m) => (
                    <div key={m.id} className="flex items-center gap-1.5 py-0.5 pl-7 text-xs text-muted">
                      <Avatar name={m.name} color={m.color} size={18} speaking={r.speaking[m.id]} />
                      <span className="truncate">{m.name}</span>
                      {m.sharing && <MonitorUp size={11} className="text-err" />}
                    </div>
                  ))}
                </div>
              );
            })}
          </Section>
          <Section label={tr ? 'Paylaşılan klasörler' : 'Shared folders'}>
            <button type="button" onClick={() => setView({ kind: 'folders' })} className={cx('flex items-center gap-1.5 rounded-md px-2 py-1 text-left text-sm', view.kind === 'folders' ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg')}>
              <Folder size={14} className="text-faint" /> {tr ? 'Dosyalara göz at' : 'Browse files'}
            </button>
          </Section>
        </div>
        {r.channel && <VoiceBar tr={tr} onOpen={() => setView({ kind: 'voice' })} />}
        <div className="flex items-center gap-2 border-t border-line px-2 py-2">
          <Avatar name={me.name} color={me.color} size={28} speaking={r.speaking[s.you ?? '']} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">{me.name}</div>
            <div className="text-2xs text-accent">{tr ? 'çevrimiçi' : 'online'}</div>
          </div>
          <button type="button" title={tr ? 'Ayrıl' : 'Leave'} onClick={() => (void leaveVoice(), disconnect())} className="text-faint hover:text-err">
            <LogOut size={14} />
          </button>
        </div>
      </aside>
      {/* center */}
      <section className="flex min-h-0 min-w-0 flex-col">
        <div className="flex gap-1 border-b border-line p-1 md:hidden">
          {text.map((c) => (
            <button key={c.id} type="button" onClick={() => (openChannel(c.id), setView({ kind: 'chat' }))} className={cx('rounded-md px-2 py-1 text-xs', s.active === c.id && view.kind === 'chat' ? 'bg-surface-2' : 'text-muted')}>
              #{c.name}
            </button>
          ))}
          <button type="button" onClick={() => (r.channel ? setView({ kind: 'voice' }) : void joinVoice(voice[0]?.id ?? 'voice').then(() => setView({ kind: 'voice' })))} className="rounded-md px-2 py-1 text-xs text-muted">
            <Volume2 size={12} className="inline" /> {tr ? 'Ses' : 'Voice'}
          </button>
          <button type="button" onClick={() => setView({ kind: 'folders' })} className="rounded-md px-2 py-1 text-xs text-muted">
            <Folder size={12} className="inline" />
          </button>
        </div>
        {view.kind === 'chat' ? <Chat tr={tr} /> : view.kind === 'voice' ? <VoiceStage tr={tr} /> : <Folders tr={tr} />}
      </section>
      {/* members */}
      <aside className="flex min-h-0 flex-col gap-1 overflow-auto border-l border-line bg-sunken p-2 max-lg:hidden">
        <div className="flex items-center gap-1.5 px-1 pb-1 text-2xs font-medium uppercase tracking-wide text-faint">
          <Users size={12} /> {tr ? 'Çevrimiçi' : 'Online'} — {online.length}
        </div>
        {online.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded-md px-1 py-1 text-xs">
            <Avatar name={m.name} color={m.color} size={26} speaking={r.speaking[m.id]} online />
            <div className="min-w-0 flex-1">
              <div className="truncate">{m.name}{m.id === s.you && <span className="text-faint"> ({tr ? 'siz' : 'you'})</span>}</div>
              <div className="flex items-center gap-1 text-2xs text-faint">
                {m.device === 'Android' || m.device === 'iPhone' ? <Smartphone size={10} /> : <Laptop size={10} />}
                {m.device}
                {m.voice && <Volume2 size={10} className="text-accent" />}
                {m.sharing && <MonitorUp size={10} className="text-err" />}
              </div>
            </div>
          </div>
        ))}
      </aside>
    </div>
  );
}

function Section({ label, onAdd, children }: { label: string; onAdd?: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center px-2 pb-0.5 text-2xs font-medium uppercase tracking-wide text-faint">
        {label}
        {onAdd && (
          <button type="button" onClick={onAdd} className="ml-auto hover:text-fg" aria-label="add">
            <Plus size={12} />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

export function Avatar({ name, color, size = 28, speaking, online, className }: { name: string; color: string; size?: number; speaking?: boolean; online?: boolean; className?: string }) {
  return (
    <span
      className={cx('relative grid shrink-0 place-items-center rounded-full font-semibold text-black transition-shadow', speaking && 'shadow-[0_0_0_2px_var(--surface),0_0_0_4px_#22c55e]', className)}
      style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}
    >
      {name.trim().slice(0, 1).toLocaleUpperCase('tr') || '?'}
      {online && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[var(--bg-sunken)] bg-[#22c55e]" />}
    </span>
  );
}

/* ── chat ──────────────────────────────────────────────────── */

function Chat({ tr }: { tr: boolean }) {
  const s = hub.use();
  const { lang } = useI18n();
  const ch = s.channels.find((c) => c.id === s.active);
  const msgs = s.messages[s.active] ?? [];
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Msg | null>(null);
  const [editing, setEditing] = useState<Msg | null>(null);
  const [uploads, setUploads] = useState<{ name: string; p: number }[]>([]);
  const [pending, setPending] = useState<HubFile[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const lastTyping = useRef(0);

  useEffect(() => {
    const el = list.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs.length, s.active]);

  const attach = async (files: File[]) => {
    for (const f of files) {
      setUploads((u) => [...u, { name: f.name, p: 0 }]);
      try {
        const up = await uploadFile(f, (p) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, p } : x))));
        setPending((p) => [...p, up]);
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name));
      }
    }
  };
  const submit = () => {
    if (editing) {
      send({ t: 'edit', channel: s.active, id: editing.id, text });
      setEditing(null);
      setText('');
      return;
    }
    if (!text.trim() && !pending.length) return;
    send({ t: 'send', channel: s.active, text, files: pending, reply: reply ? { id: reply.id, name: reply.name, text: reply.text.slice(0, 140) } : null });
    setText('');
    setPending([]);
    setReply(null);
    atBottom.current = true;
  };
  const typing = (s.typing[s.active] ?? []).filter((x) => x.until > Date.now());

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void attach([...e.dataTransfer.files]);
      }}
    >
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <Hash size={16} className="text-faint" />
        <span className="font-semibold">{ch?.name}</span>
      </div>
      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          if (el.scrollTop < 40 && msgs.length) send({ t: 'history', channel: s.active, before: msgs[0].at });
        }}
        className="min-h-0 flex-1 overflow-auto px-4 py-3"
      >
        {msgs.length === 0 && <p className="py-10 text-center text-xs text-faint">{tr ? 'Burada henüz mesaj yok. İlk mesajı siz yazın!' : 'No messages here yet. Say hi!'}</p>}
        {msgs.map((m, i) => {
          const grouped = i > 0 && msgs[i - 1].from === m.from && m.at - msgs[i - 1].at < 5 * 60_000 && !m.reply;
          const mine = m.from === s.you;
          return (
            <div key={m.id} className={cx('group relative flex gap-3 rounded-md px-2 hover:bg-surface-2/40', grouped ? 'py-0.5' : 'mt-2 py-1')}>
              <div className="w-9 shrink-0">{!grouped && <Avatar name={m.name} color={m.color} size={36} />}</div>
              <div className="min-w-0 flex-1">
                {m.reply && (
                  <div className="mb-0.5 flex items-center gap-1 text-2xs text-faint">
                    <CornerUpLeft size={11} /> <b>{m.reply.name}</b> <span className="truncate">{m.reply.text}</span>
                  </div>
                )}
                {!grouped && (
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium" style={{ color: m.color }}>
                      {m.name}
                    </span>
                    <span className="text-2xs text-faint">{new Date(m.at).toLocaleString(lang, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</span>
                  </div>
                )}
                {m.deleted ? (
                  <p className="text-xs italic text-faint">{tr ? 'Mesaj silindi' : 'Message deleted'}</p>
                ) : (
                  <>
                    {m.text && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{linkify(m.text)}{m.edited && <span className="text-2xs text-faint"> ({tr ? 'düzenlendi' : 'edited'})</span>}</p>}
                    {m.files?.length > 0 && <Attachments files={m.files} />}
                  </>
                )}
                {m.reactions && Object.entries(m.reactions).some(([, v]) => v.length) && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {Object.entries(m.reactions)
                      .filter(([, v]) => v.length)
                      .map(([e, v]) => (
                        <button key={e} type="button" title={v.join(', ')} onClick={() => send({ t: 'react', channel: s.active, id: m.id, emoji: e })} className="flex items-center gap-1 rounded-full border border-line bg-surface px-1.5 text-xs">
                          {e} <span className="font-mono text-2xs">{v.length}</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
              {!m.deleted && (
                <div className="absolute -top-3 right-2 hidden gap-0.5 rounded-md border border-line bg-surface p-0.5 shadow-pop group-hover:flex">
                  {REACTIONS.slice(0, 4).map((e) => (
                    <button key={e} type="button" onClick={() => send({ t: 'react', channel: s.active, id: m.id, emoji: e })} className="rounded px-1 text-sm hover:bg-surface-2">
                      {e}
                    </button>
                  ))}
                  <button type="button" title={tr ? 'Yanıtla' : 'Reply'} onClick={() => setReply(m)} className="rounded px-1 text-muted hover:bg-surface-2">
                    <CornerUpLeft size={13} />
                  </button>
                  {mine && (
                    <>
                      <button type="button" title={tr ? 'Düzenle' : 'Edit'} onClick={() => (setEditing(m), setText(m.text))} className="rounded px-1 text-muted hover:bg-surface-2">
                        <Pencil size={13} />
                      </button>
                      <button type="button" title={tr ? 'Sil' : 'Delete'} onClick={() => send({ t: 'delete', channel: s.active, id: m.id })} className="rounded px-1 text-muted hover:bg-surface-2 hover:text-err">
                        <Trash2 size={13} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="px-4 pb-3">
        <div className="h-4 text-2xs text-faint">{typing.length > 0 && `${typing.map((t) => t.name).join(', ')} ${tr ? 'yazıyor…' : 'typing…'}`}</div>
        {(reply || editing) && (
          <div className="flex items-center gap-2 rounded-t-lg bg-surface-2 px-3 py-1 text-2xs text-muted">
            {reply ? <><CornerUpLeft size={11} /> {tr ? 'Yanıt:' : 'Replying to'} <b>{reply.name}</b></> : <><Pencil size={11} /> {tr ? 'Mesaj düzenleniyor' : 'Editing message'}</>}
            <button type="button" className="ml-auto" onClick={() => (setReply(null), setEditing(null), editing && setText(''))}>
              <X size={12} />
            </button>
          </div>
        )}
        {(pending.length > 0 || uploads.length > 0) && (
          <div className="flex flex-wrap gap-2 bg-surface-2 px-3 py-2">
            {pending.map((f) => (
              <span key={f.id} className="flex items-center gap-1 rounded-md bg-surface px-2 py-1 text-2xs">
                <FileIcon size={11} /> {f.name}
                <button type="button" onClick={() => setPending((p) => p.filter((x) => x.id !== f.id))}>
                  <X size={11} />
                </button>
              </span>
            ))}
            {uploads.map((u) => (
              <span key={u.name} className="flex items-center gap-1 rounded-md bg-surface px-2 py-1 text-2xs text-muted">
                <Upload size={11} /> {u.name} {Math.round(u.p * 100)}%
              </span>
            ))}
          </div>
        )}
        <div className={cx('flex items-end gap-2 rounded-lg bg-surface-2 px-2 py-1.5', (reply || editing || pending.length > 0 || uploads.length > 0) && 'rounded-t-none')}>
          <label className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-muted hover:text-fg" title={tr ? 'Dosya ekle' : 'Attach files'}>
            <Paperclip size={16} />
            <input type="file" multiple className="hidden" onChange={(e) => (e.target.files && void attach([...e.target.files]), (e.target.value = ''))} />
          </label>
          <textarea
            value={text}
            rows={1}
            onChange={(e) => {
              setText(e.target.value);
              if (Date.now() - lastTyping.current > 2500) {
                lastTyping.current = Date.now();
                send({ t: 'typing', channel: s.active });
              }
            }}
            onPaste={(e) => {
              const files = [...e.clipboardData.files];
              if (files.length) {
                e.preventDefault();
                void attach(files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
              if (e.key === 'Escape') (setReply(null), setEditing(null));
            }}
            placeholder={`#${ch?.name ?? ''} ${tr ? 'kanalına mesaj' : 'message'}`}
            className="max-h-40 min-h-8 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none"
            style={{ fieldSizing: 'content' } as React.CSSProperties}
          />
          <button type="button" onClick={submit} className="grid size-8 shrink-0 place-items-center rounded-md text-accent hover:bg-surface">
            {editing ? <Check size={16} /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}

function linkify(text: string) {
  return text.split(/(https?:\/\/\S+)/g).map((p, i) =>
    /^https?:\/\//.test(p) ? (
      <a key={i} href={p} target="_blank" rel="noreferrer" className="text-[#60a5fa] underline">
        {p}
      </a>
    ) : (
      p
    ),
  );
}

function Attachments({ files }: { files: HubFile[] }) {
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {files.map((f) => {
        const url = fileUrl(f.id);
        if (f.mime.startsWith('image/'))
          return (
            <a key={f.id} href={url} target="_blank" rel="noreferrer">
              <img src={url} alt={f.name} loading="lazy" className="max-h-72 max-w-sm rounded-lg border border-line object-contain" />
            </a>
          );
        if (f.mime.startsWith('video/')) return <video key={f.id} src={url} controls className="max-h-72 max-w-md rounded-lg border border-line" />;
        if (f.mime.startsWith('audio/')) return <audio key={f.id} src={url} controls className="w-72" />;
        return (
          <button
            key={f.id}
            type="button"
            onClick={async () => void saveFile(await (await fetch(url)).blob(), f.name)}
            className="flex w-72 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-left hover:border-accent"
          >
            <FileIcon size={22} className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs">{f.name}</span>
              <span className="font-mono text-2xs text-faint">{formatBytes(f.size)}</span>
            </span>
            <Download size={14} className="text-muted" />
          </button>
        );
      })}
    </div>
  );
}

/* ── voice ─────────────────────────────────────────────────── */

function VoiceBar({ tr, onOpen }: { tr: boolean; onOpen: () => void }) {
  const r = rtc.use();
  const s = hub.use();
  const ch = s.channels.find((c) => c.id === r.channel);
  return (
    <div className="flex flex-col gap-1 border-t border-line bg-surface/60 px-2 py-2">
      <button type="button" onClick={onOpen} className="flex items-center gap-1.5 text-left text-xs text-accent">
        <Volume2 size={13} /> {tr ? 'Sesli bağlantı' : 'Voice connected'}
        <span className="truncate text-faint">· {ch?.name}</span>
      </button>
      <div className="flex gap-1">
        <IconToggle on={!r.muted} label={r.muted ? (tr ? 'Sesi aç' : 'Unmute') : tr ? 'Sustur' : 'Mute'} onClick={() => setMuted(!r.muted)} icon={r.muted ? <MicOff size={14} /> : <Mic size={14} />} />
        <IconToggle on={!r.deafened} label={tr ? 'Hoparlör' : 'Deafen'} onClick={() => setDeafened(!r.deafened)} icon={r.deafened ? <HeadphoneOff size={14} /> : <Headphones size={14} />} />
        {isLocalPage() && <IconToggle on={r.sharing} label={r.sharing ? (tr ? 'Paylaşımı durdur' : 'Stop sharing') : tr ? 'Ekran paylaş' : 'Share screen'} onClick={() => (r.sharing ? stopShare() : void startShare())} icon={r.sharing ? <MonitorX size={14} /> : <MonitorUp size={14} />} accent={r.sharing} />}
        <button type="button" title={tr ? 'Ayrıl' : 'Disconnect'} onClick={() => void leaveVoice()} className="ml-auto grid size-8 place-items-center rounded-md bg-err/15 text-err hover:bg-err/25">
          <LogOut size={14} />
        </button>
      </div>
    </div>
  );
}

function IconToggle({ on, label, onClick, icon, accent }: { on: boolean; label: string; onClick: () => void; icon: React.ReactNode; accent?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className={cx('grid size-8 place-items-center rounded-md', accent ? 'bg-accent text-accent-fg' : on ? 'text-muted hover:bg-surface-2 hover:text-fg' : 'bg-err/15 text-err')}>
      {icon}
    </button>
  );
}

function VoiceStage({ tr }: { tr: boolean }) {
  const r = rtc.use();
  const s = hub.use();
  const inside = s.members.filter((m) => m.voice === r.channel);
  const [focus, setFocus] = useState<string | null>(null);
  const screens = [...(r.sharing && myScreen() ? [{ id: s.you ?? 'me', stream: myScreen()!, mine: true }] : []), ...Object.entries(r.peers).filter(([, p]) => p.screen).map(([id, p]) => ({ id, stream: p.screen!, mine: false }))];
  const big = screens.find((x) => x.id === focus) ?? screens[0];

  if (!r.channel)
    return (
      <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">
        <div className="flex flex-col items-center gap-3">
          <Volume2 size={28} className="text-faint" />
          {tr ? 'Bir ses kanalına katılın' : 'Join a voice channel'}
          <Button variant="accent" onClick={() => void joinVoice(s.channels.find((c) => c.kind === 'voice')?.id ?? 'voice')}>
            {tr ? 'Katıl' : 'Join'}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 bg-black/30 p-3">
      {r.micError && <p className="text-2xs text-warn">{tr ? 'Mikrofon yok veya izin verilmedi: dinleyici olarak katıldınız.' : 'No microphone or not allowed: you joined as a listener.'}</p>}
      {big ? (
        <ScreenView key={big.id} id={big.id} stream={big.stream} mine={big.mine} name={s.members.find((m) => m.id === big.id)?.name ?? ''} tr={tr} />
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fit,minmax(160px,1fr))] content-center gap-3">
          {inside.map((m) => (
            <div key={m.id} className={cx('flex aspect-video flex-col items-center justify-center gap-2 rounded-xl bg-surface transition-shadow', r.speaking[m.id] && 'shadow-[0_0_0_3px_#22c55e]')}>
              <Avatar name={m.name} color={m.color} size={56} />
              <span className="text-xs">{m.name}</span>
            </div>
          ))}
        </div>
      )}
      {screens.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {screens.map((x) => (
            <button key={x.id} type="button" onClick={() => setFocus(x.id)} className={cx('h-20 shrink-0 overflow-hidden rounded-md border-2', big?.id === x.id ? 'border-accent' : 'border-transparent')}>
              <Video stream={x.stream} muted className="h-full" />
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <IconToggle on={!r.muted} label={tr ? 'Mikrofon' : 'Microphone'} onClick={() => setMuted(!r.muted)} icon={r.muted ? <MicOff size={16} /> : <Mic size={16} />} />
        <IconToggle on={!r.deafened} label={tr ? 'Hoparlör' : 'Speaker'} onClick={() => setDeafened(!r.deafened)} icon={r.deafened ? <HeadphoneOff size={16} /> : <Headphones size={16} />} />
        <Toggle checked={r.pushToTalk} onChange={setPushToTalk} label={tr ? 'Bas-konuş (Boşluk)' : 'Push to talk (Space)'} />
        {isLocalPage() && (
          <>
            <Button variant={r.sharing ? 'accent' : 'solid'} onClick={() => (r.sharing ? stopShare() : void startShare())}>
              {r.sharing ? <MonitorX size={14} /> : <MonitorUp size={14} />} {r.sharing ? (tr ? 'Paylaşımı durdur' : 'Stop sharing') : tr ? 'Ekranı paylaş' : 'Share screen'}
            </Button>
            <Select
              className="w-36"
              value={String(r.bitrateMbps)}
              onChange={(v) => void setBitrate(+v)}
              options={[
                { value: '4', label: tr ? 'Kalite: dengeli' : 'Quality: balanced' },
                { value: '8', label: '1080p60 · 8 Mbps' },
                { value: '14', label: '1080p60 · 14 Mbps' },
                { value: '20', label: tr ? 'En yüksek · 20 Mbps' : 'Max · 20 Mbps' },
              ]}
            />
          </>
        )}
        <Button variant="ghost" onClick={() => void leaveVoice()} className="text-err">
          <LogOut size={14} /> {tr ? 'Ayrıl' : 'Leave'}
        </Button>
      </div>
    </div>
  );
}

function Video({ stream, muted, className }: { stream: MediaStream; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

/** A shared screen; when we control that PC, pointer and keys go to it. */
function ScreenView({ id, stream, mine, name, tr }: { id: string; stream: MediaStream; mine: boolean; name: string; tr: boolean }) {
  const r = rtc.use();
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const controlling = r.controlling === id;
  useEffect(() => {
    if (vid.current) vid.current.srcObject = stream;
  }, [stream]);
  // map a pointer on the letterboxed video to 0..1 of the remote screen
  const norm = (e: React.PointerEvent | React.WheelEvent) => {
    const v = vid.current!;
    const b = v.getBoundingClientRect();
    const k = Math.min(b.width / (v.videoWidth || 1), b.height / (v.videoHeight || 1));
    const w = (v.videoWidth || 1) * k;
    const h = (v.videoHeight || 1) * k;
    return { x: (e.clientX - b.left - (b.width - w) / 2) / w, y: (e.clientY - b.top - (b.height - h) / 2) / h };
  };
  useEffect(() => {
    if (!controlling) return;
    const k = (e: KeyboardEvent) => {
      if (!box.current?.contains(document.activeElement)) return;
      e.preventDefault();
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'x') return stopControl();
      sendControl({ kind: 'key', code: e.code, down: e.type === 'keydown' });
    };
    window.addEventListener('keydown', k);
    window.addEventListener('keyup', k);
    return () => {
      window.removeEventListener('keydown', k);
      window.removeEventListener('keyup', k);
    };
  }, [controlling]);

  return (
    <div ref={box} tabIndex={0} className={cx('relative min-h-0 flex-1 overflow-hidden rounded-xl bg-black outline-none', controlling && 'cursor-none ring-2 ring-accent')}>
      <video
        ref={vid}
        autoPlay
        playsInline
        muted={mine}
        className="size-full object-contain"
        onPointerMove={(e) => controlling && sendControl({ kind: 'move', ...norm(e) })}
        onPointerDown={(e) => {
          if (!controlling) return;
          box.current?.focus();
          e.preventDefault();
          sendControl({ kind: 'down', button: e.button, ...norm(e) });
        }}
        onPointerUp={(e) => controlling && sendControl({ kind: 'up', button: e.button, ...norm(e) })}
        onWheel={(e) => controlling && sendControl({ kind: 'wheel', dy: e.deltaY, dx: e.deltaX })}
        onContextMenu={(e) => controlling && e.preventDefault()}
      />
      <div className="absolute left-2 top-2 flex items-center gap-2">
        <span className="rounded-md bg-black/60 px-2 py-0.5 text-2xs text-white">
          {mine ? (tr ? 'Ekranınız' : 'Your screen') : name}
          {controlling && ` · ${tr ? 'kontrol ediyorsunuz (Ctrl+Alt+X bırak)' : 'you are in control (Ctrl+Alt+X to stop)'}`}
        </span>
      </div>
      <div className="absolute right-2 top-2 flex gap-1">
        {!mine && isLocalPage() && (
          <button
            type="button"
            onClick={() => (controlling ? stopControl() : requestControl(id))}
            className={cx('flex items-center gap-1 rounded-md px-2 py-1 text-2xs', controlling ? 'bg-accent text-accent-fg' : 'bg-black/60 text-white hover:bg-black/80')}
          >
            <MousePointer2 size={12} /> {controlling ? (tr ? 'Kontrolü bırak' : 'Release control') : tr ? 'Kontrol iste' : 'Request control'}
          </button>
        )}
        <button type="button" onClick={() => void box.current?.requestFullscreen()} className="rounded-md bg-black/60 p-1 text-white hover:bg-black/80" aria-label="fullscreen">
          <Maximize2 size={13} />
        </button>
      </div>
    </div>
  );
}

/** Consent dialog on the PC being asked, and the banner while someone controls it. */
function ControlPrompt({ tr }: { tr: boolean }) {
  const r = rtc.use();
  const controller = hub.use().members.find((m) => m.id === r.controlledBy);
  if (r.pendingRequest)
    return (
      <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4">
        <div className="flex max-w-sm flex-col gap-3 rounded-xl bg-surface p-5 shadow-pop">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <MousePointer2 size={16} className="text-warn" /> {tr ? 'Kontrol isteği' : 'Control request'}
          </h3>
          <p className="text-xs text-muted">
            <b>{r.pendingRequest.name}</b> {tr ? 'bu bilgisayarın faresini ve klavyesini kullanmak istiyor. İzin verirseniz ekranınız paylaşılır. İstediğiniz an durdurabilirsiniz.' : 'wants to use this PC’s mouse and keyboard. If you allow it, your screen is shared. You can stop it any time.'}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => answerControl(false)}>
              {tr ? 'Reddet' : 'Deny'}
            </Button>
            <Button
              variant="accent"
              onClick={async () => {
                if (!rtc.get().sharing) await startShare();
                answerControl(!!rtc.get().sharing);
              }}
            >
              {tr ? 'İzin ver' : 'Allow'}
            </Button>
          </div>
        </div>
      </div>
    );
  if (controller)
    return (
      <div className="fixed left-1/2 top-12 z-[80] flex -translate-x-1/2 items-center gap-3 rounded-full bg-warn px-4 py-1.5 text-xs font-medium text-black shadow-pop">
        <MousePointer2 size={14} /> {controller.name} {tr ? 'bu bilgisayarı kontrol ediyor' : 'is controlling this PC'}
        <button type="button" onClick={stopControl} className="rounded-full bg-black/80 px-3 py-0.5 text-white">
          {tr ? 'Durdur' : 'Stop'}
        </button>
      </div>
    );
  return null;
}

/* ── shared folders ────────────────────────────────────────── */

interface Entry {
  name: string;
  dir: boolean;
  size: number;
  modified?: number;
}

function Folders({ tr }: { tr: boolean }) {
  const s = hub.use();
  const [shares, setShares] = useState<{ id: string; name: string; write: boolean; path: string }[]>([]);
  const [at, setAt] = useState<{ id: string; path: string } | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [write, setWrite] = useState(false);
  const [preview, setPreview] = useState<{ name: string; url: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const local = isLocalPage() && s.target?.kind === 'local';
  const load = async () => {
    const r = await fetch(hubUrl('share')).catch(() => null);
    if (r?.ok) setShares(await r.json());
  };
  useEffect(() => {
    void load();
  }, [s.target]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async (id: string, path: string) => {
    const r = await fetch(hubUrl(`share/${id}/list?path=${encodeURIComponent(path)}`));
    if (!r.ok) return;
    const j = await r.json();
    setEntries(j.entries);
    setWrite(j.write);
    setAt({ id, path });
  };
  // keep the listing fresh while open (others may be uploading)
  useEffect(() => {
    if (!at) return;
    const t = setInterval(() => void open(at.id, at.path), 4000);
    return () => clearInterval(t);
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = (p: string, n: string) => (p ? `${p}/${n}` : n);
  const url = (n: string) => hubUrl(`share/${at!.id}/file?path=${encodeURIComponent(join(at!.path, n))}`);
  const upload = async (files: File[]) => {
    if (!at) return;
    for (const f of files) {
      setBusy(f.name);
      await fetch(hubUrl(`share/${at.id}/upload?path=${encodeURIComponent(at.path)}&name=${encodeURIComponent(f.name)}`), { method: 'POST', body: f });
    }
    setBusy(null);
    void open(at.id, at.path);
  };
  const op = async (body: Record<string, string>) => {
    await fetch(hubUrl(`share/${at!.id}/op`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    void open(at!.id, at!.path);
  };

  if (!at)
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
        <h3 className="text-sm font-semibold">{tr ? 'Paylaşılan klasörler' : 'Shared folders'}</h3>
        {shares.length === 0 && <p className="text-xs text-faint">{local ? (tr ? 'Henüz paylaşım yok. Bu bilgisayardan bir klasör paylaşın.' : 'Nothing shared yet. Share a folder from this PC.') : tr ? 'Host henüz klasör paylaşmadı.' : 'The host hasn’t shared any folders yet.'}</p>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
          {shares.map((sh) => (
            <div key={sh.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
              <button type="button" onClick={() => void open(sh.id, '')} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <Folder size={26} className="shrink-0 text-[#fbbf24]" />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{sh.name}</span>
                  <span className="text-2xs text-faint">{sh.write ? (tr ? 'okuma ve yazma' : 'read & write') : tr ? 'salt okunur' : 'read only'}</span>
                </span>
              </button>
              {local && (
                <div className="flex flex-col gap-1">
                  <button type="button" title={tr ? 'Yazma iznini değiştir' : 'Toggle write access'} onClick={() => void fetch('/api/share/remove', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: sh.id, write: !sh.write }) }).then(load)} className="text-2xs text-muted hover:text-fg">
                    {sh.write ? 'R/W' : 'R'}
                  </button>
                  <button type="button" title={tr ? 'Paylaşımı kaldır' : 'Stop sharing'} onClick={() => void fetch('/api/share/remove', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: sh.id }) }).then(load)} className="text-faint hover:text-err">
                    <X size={13} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {local && (
          <div className="flex gap-2">
            {[false, true].map((w) => (
              <Button
                key={String(w)}
                variant={w ? 'solid' : 'accent'}
                onClick={async () => {
                  const [p] = await pickPaths('folder', tr ? 'Paylaşılacak klasör' : 'Folder to share');
                  if (p) await fetch('/api/share/add', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: p, write: w }) });
                  void load();
                }}
              >
                <FolderPlus size={14} /> {w ? (tr ? 'Düzenlenebilir paylaş' : 'Share editable') : tr ? 'Salt okunur paylaş' : 'Share read-only'}
              </Button>
            ))}
          </div>
        )}
      </div>
    );

  const crumbs = at.path ? at.path.split('/') : [];
  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => write && e.preventDefault()}
      onDrop={(e) => {
        if (!write) return;
        e.preventDefault();
        e.stopPropagation();
        void upload([...e.dataTransfer.files]);
      }}
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2 text-sm">
        <button type="button" onClick={() => setAt(null)} className="rounded p-1 text-muted hover:bg-surface-2">
          <ArrowLeft size={14} />
        </button>
        <button type="button" onClick={() => void open(at.id, '')} className="hover:underline">
          {shares.find((x) => x.id === at.id)?.name}
        </button>
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-1">
            <ChevronRight size={12} className="text-faint" />
            <button type="button" onClick={() => void open(at.id, crumbs.slice(0, i + 1).join('/'))} className="hover:underline">
              {c}
            </button>
          </span>
        ))}
        {write && (
          <span className="ml-auto flex gap-1">
            <Button variant="ghost" onClick={() => { const n = prompt(tr ? 'Klasör adı' : 'Folder name'); if (n) void op({ op: 'mkdir', path: join(at.path, n) }); }}>
              <FolderPlus size={13} />
            </Button>
            <label className="flex h-7 cursor-pointer items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-medium text-accent-fg">
              <Upload size={13} /> {busy ? `${busy}…` : tr ? 'Yükle' : 'Upload'}
              <input type="file" multiple className="hidden" onChange={(e) => (e.target.files && void upload([...e.target.files]), (e.target.value = ''))} />
            </label>
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {entries.length === 0 && <p className="p-6 text-center text-xs text-faint">{tr ? 'Bu klasör boş' : 'This folder is empty'}</p>}
        {entries.map((e) => (
          <div key={e.name} className="group flex items-center gap-3 border-b border-line/50 px-3 py-1.5 text-sm hover:bg-surface-2/50">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              onClick={() => (e.dir ? void open(at.id, join(at.path, e.name)) : /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|mp3|wav|ogg|m4a|pdf|txt|md)$/i.test(e.name) ? setPreview({ name: e.name, url: url(e.name) }) : window.open(url(e.name), '_blank'))}
            >
              {e.dir ? <Folder size={16} className="shrink-0 text-[#fbbf24]" /> : <FileIcon size={16} className="shrink-0 text-muted" />}
              <span className="truncate">{e.name}</span>
            </button>
            <span className="w-20 text-right font-mono text-2xs text-faint">{e.dir ? '' : formatBytes(e.size)}</span>
            <span className="hidden w-32 text-right text-2xs text-faint sm:block">{e.modified ? new Date(e.modified).toLocaleDateString() : ''}</span>
            <span className="flex w-20 justify-end gap-1 opacity-0 group-hover:opacity-100">
              {!e.dir && (
                <button type="button" title={tr ? 'İndir' : 'Download'} onClick={async () => void saveFile(await (await fetch(url(e.name))).blob(), e.name)} className="text-muted hover:text-fg">
                  <Download size={13} />
                </button>
              )}
              {write && (
                <>
                  <button type="button" title={tr ? 'Yeniden adlandır' : 'Rename'} onClick={() => { const n = prompt(tr ? 'Yeni ad' : 'New name', e.name); if (n && n !== e.name) void op({ op: 'rename', path: join(at.path, e.name), to: n }); }} className="text-muted hover:text-fg">
                    <Pencil size={13} />
                  </button>
                  <button type="button" title={tr ? 'Geri dönüşüm kutusuna' : 'To the recycle bin'} onClick={() => confirm(tr ? `“${e.name}” silinsin mi?` : `Delete “${e.name}”?`) && void op({ op: 'delete', path: join(at.path, e.name) })} className="text-muted hover:text-err">
                    <Trash2 size={13} />
                  </button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      {preview && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-6" onClick={() => setPreview(null)}>
          <div className="flex max-h-full max-w-5xl flex-col gap-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 text-sm text-white">
              {preview.name}
              <button type="button" className="ml-auto" onClick={() => setPreview(null)}>
                <X size={16} />
              </button>
            </div>
            {/\.(mp4|webm|mov)$/i.test(preview.name) ? (
              <video src={preview.url} controls autoPlay className="max-h-[80vh] rounded-lg" />
            ) : /\.(mp3|wav|ogg|m4a)$/i.test(preview.name) ? (
              <audio src={preview.url} controls autoPlay />
            ) : /\.(pdf|txt|md)$/i.test(preview.name) ? (
              <iframe src={preview.url} title={preview.name} className="h-[80vh] w-[min(90vw,900px)] rounded-lg bg-white" />
            ) : (
              <img src={preview.url} alt={preview.name} className="max-h-[80vh] rounded-lg object-contain" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}


