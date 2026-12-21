import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileText, FolderOpen, ImagePlus, Laptop, LogOut, Send, Share2, ShieldAlert, Smartphone, Trash2, Upload, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, DropZone, formatBytes, IconButton, Panel, Toggle, ToolBody } from '@/design/ui';
import { fixFirewall, lanDiag, serverInfo, setLan, type LanDiag, type ServerInfo } from '@/lib/storage';
import { pickPaths, reveal } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

interface Note {
  id: number;
  text: string;
  from: string;
  at: number;
}
interface Listing {
  shared: { id: number; name: string; size: number }[];
  received: { name: string; size: number; modified?: number }[];
  inbox: string;
  notes: Note[];
  devices: { ip: string; name: string }[];
}
interface Transfer {
  name: string;
  p: number;
  done: boolean;
  error?: boolean;
}

const isThisPc = () => location.hostname === '127.0.0.1' || location.hostname === 'localhost';
const isImage = (n: string) => /\.(png|jpe?g|gif|webp|heic|avif|bmp)$/i.test(n);
const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Poll the shared state; quicker while the page is visible. */
function useListing() {
  const [list, setList] = useState<Listing | null>(null);
  const [online, setOnline] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const r = await fetch('/api/drop/files');
      if (!r.ok) throw new Error();
      setList(await r.json());
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const id = setInterval(() => document.visibilityState === 'visible' && void refresh(), 1500);
    return () => clearInterval(id);
  }, [refresh]);
  return { list, online, refresh };
}

function useUploads(refresh: () => void, to?: 'phone') {
  const [items, setItems] = useState<Transfer[]>([]);
  const send = (files: File[]) => {
    for (const f of files) {
      let idx = 0;
      setItems((u) => ((idx = u.length), [...u, { name: f.name, p: 0, done: false }]));
      // XHR reports upload progress; fetch doesn't
      const x = new XMLHttpRequest();
      x.open('POST', `/api/drop/upload?name=${encodeURIComponent(f.name)}${to ? `&to=${to}` : ''}`);
      x.upload.onprogress = (e) => e.lengthComputable && setItems((u) => u.map((it, i) => (i === idx ? { ...it, p: e.loaded / e.total } : it)));
      x.onload = () => {
        setItems((u) => u.map((it, i) => (i === idx ? { ...it, p: 1, done: true, error: x.status >= 300 } : it)));
        refresh();
      };
      x.onerror = () => setItems((u) => u.map((it, i) => (i === idx ? { ...it, done: true, error: true } : it)));
      x.send(f);
    }
  };
  return { items, send, clear: () => setItems((u) => u.filter((x) => !x.done)) };
}

export default function PhoneLink(props: ToolProps) {
  return isThisPc() ? <PcView {...props} /> : <PhoneView />;
}

/* ── this PC ─────────────────────────────────────────────── */

function PcView({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [diag, setDiag] = useState<LanDiag | null>(null);
  const [qr, setQr] = useState('');
  const [fw, setFw] = useState<'idle' | 'busy' | 'fail'>('idle');
  const [revoked, setRevoked] = useState(false);
  const { list, refresh } = useListing();
  const out = useUploads(refresh, 'phone');

  useEffect(() => {
    void serverInfo().then(setInfo);
    void lanDiag().then(setDiag);
  }, []);
  useEffect(() => {
    if (input?.files?.length) out.send(input.files);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  const pairUrl = info?.lanUrl ? info.lanUrl.replace(/\/\?t=/, '/t/lan-drop?t=') : '';
  useEffect(() => {
    if (!pairUrl) return setQr('');
    void import('qrcode').then((QR) => QR.toString(pairUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })).then(setQr);
  }, [pairUrl]);

  const offerFiles = async () => {
    const paths = await pickPaths('files', tr ? 'Telefona gönderilecek dosyalar' : 'Files to send to your phone');
    if (paths.length) await post('/api/drop/share', { paths });
    void refresh();
  };
  const devices = list?.devices ?? [];

  return (
    <ToolBody>
      <div className="grid gap-3 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Eşleştir' : 'Pair'} bodyClassName="flex flex-col items-center gap-3 p-4">
            {info?.lan && qr ? (
              <div className="size-48 rounded-xl bg-white p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
            ) : (
              <div className="grid size-48 place-items-center rounded-xl border border-dashed border-line text-center text-2xs text-faint">
                {tr ? 'QR için ağ paylaşımını açın' : 'Turn on sharing to show the QR'}
              </div>
            )}
            <Toggle checked={!!info?.lan} onChange={(on) => void setLan(on).then((i) => (i && setInfo(i), void lanDiag().then(setDiag)))} label={tr ? 'Yerel ağda paylaş' : 'Share on the local network'} />
            <p className="text-center text-2xs text-muted">
              {tr
                ? 'Telefonun kamerasıyla okutun; aynı Wi‑Fi’de olun. Telefon eşleşmiş kalır, uygulama yeniden başlasa da.'
                : 'Scan with your phone camera on the same Wi‑Fi. The phone stays paired, even after the app restarts.'}
            </p>
            {diag?.windows && info?.lan && !diag.firewall && (
              <div className="flex w-full items-center gap-2 rounded-md bg-warn/10 px-2 py-1.5 text-2xs text-warn">
                <ShieldAlert size={13} className="shrink-0" />
                <span className="flex-1">{tr ? 'Güvenlik duvarı telefonu engelliyor olabilir' : 'The firewall may be blocking phones'}</span>
                <Button
                  variant="accent"
                  disabled={fw === 'busy'}
                  onClick={async () => {
                    setFw('busy');
                    setFw((await fixFirewall()) ? 'idle' : 'fail');
                    setDiag(await lanDiag());
                  }}
                >
                  {fw === 'busy' ? '…' : tr ? 'Düzelt' : 'Fix'}
                </Button>
              </div>
            )}
          </Panel>
          <Panel label={tr ? 'Bağlı cihazlar' : 'Connected devices'} bodyClassName="flex flex-col gap-1.5 p-3">
            {devices.length ? (
              devices.map((d) => (
                <div key={d.ip} className="flex items-center gap-2 text-xs">
                  <span className="size-2 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" />
                  <Smartphone size={14} className="text-muted" />
                  <span className="flex-1">{d.name}</span>
                  <span className="font-mono text-2xs text-faint">{d.ip}</span>
                </div>
              ))
            ) : (
              <p className="text-2xs text-faint">{tr ? 'Şu an bağlı telefon yok' : 'No phone connected right now'}</p>
            )}
            <Button
              variant="ghost"
              className="mt-1 self-start"
              disabled={revoked}
              onClick={() => void fetch('/api/drop/revoke', { method: 'POST' }).then((r) => r.ok && setRevoked(true))}
            >
              <LogOut size={13} /> {revoked ? (tr ? 'Yeniden başlatınca tüm cihazlar çıkar' : 'All devices sign out on next restart') : tr ? 'Tüm cihazların oturumunu kapat' : 'Sign out all devices'}
            </Button>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Panel
            label={tr ? 'Telefona gönder' : 'Send to phone'}
            actions={
              <Button variant="ghost" onClick={() => void offerFiles()}>
                <Share2 size={13} /> {tr ? 'Dosya seç' : 'Pick files'}
              </Button>
            }
            bodyClassName="flex flex-col gap-2 p-3"
          >
            <DropZone multiple onFiles={out.send} hint={tr ? 'Dosyaları buraya bırakın; telefonda anında görünür' : 'Drop files here; they show up on the phone instantly'} className="py-6" />
            <TransferList items={out.items} />
            {list?.shared.length ? (
              <div className="divide-y divide-line rounded-md border border-line">
                {list.shared.map((f) => (
                  <div key={f.id} className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
                    <FileText size={13} className="text-muted" />
                    <span className="flex-1 truncate">{f.name}</span>
                    <span className="font-mono text-2xs text-faint">{formatBytes(f.size)}</span>
                    <IconButton label={tr ? 'Kaldır' : 'Remove'} onClick={() => void post('/api/drop/unshare', { id: f.id }).then(refresh)}>
                      <X size={12} />
                    </IconButton>
                  </div>
                ))}
              </div>
            ) : null}
          </Panel>
          <NotesPanel notes={list?.notes ?? []} refresh={refresh} mine="pc" />
          <Panel
            label={tr ? 'Telefondan gelenler' : 'From your phone'}
            actions={
              <Button variant="ghost" onClick={() => void fetch('/api/drop/open-inbox', { method: 'POST' })}>
                <FolderOpen size={13} /> {tr ? 'Klasör' : 'Folder'}
              </Button>
            }
            bodyClassName="p-3"
          >
            {list?.received.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2">
                {list.received.slice(0, 60).map((f) => (
                  <button
                    key={f.name}
                    type="button"
                    title={f.name}
                    onClick={() => void reveal(`${list.inbox}\\${f.name}`)}
                    className="group flex flex-col overflow-hidden rounded-md border border-line bg-sunken text-left hover:border-accent"
                  >
                    {isImage(f.name) ? (
                      <img src={`/api/drop/received/${encodeURIComponent(f.name)}`} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                    ) : (
                      <span className="grid aspect-square place-items-center text-faint">
                        <FileText size={26} />
                      </span>
                    )}
                    <span className="truncate px-1.5 py-1 text-2xs">{f.name}</span>
                    <span className="px-1.5 pb-1 font-mono text-2xs text-faint">{formatBytes(f.size)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-2xs text-faint">{tr ? 'Telefondan gönderilen dosyalar burada görünür.' : 'Files sent from the phone appear here.'}</p>
            )}
          </Panel>
        </div>
      </div>
    </ToolBody>
  );
}

/* ── phone ───────────────────────────────────────────────── */

function PhoneView() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, online, refresh } = useListing();
  const up = useUploads(refresh);
  const pick = useRef<HTMLInputElement>(null);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4 pb-24">
      <header className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-fg">
          <Laptop size={20} />
        </span>
        <div className="flex-1">
          <h1 className="text-base font-semibold">{tr ? 'Bilgisayarla bağlantı' : 'Linked to your PC'}</h1>
          <p className={cx('flex items-center gap-1.5 text-xs', online ? 'text-accent' : 'text-err')}>
            <span className={cx('size-2 rounded-full', online ? 'bg-accent' : 'bg-err')} />
            {online ? (tr ? 'Bağlı' : 'Connected') : tr ? 'Bağlantı yok: aynı Wi‑Fi’de misiniz?' : 'Offline: are you on the same Wi‑Fi?'}
          </p>
        </div>
      </header>

      <button
        type="button"
        onClick={() => pick.current?.click()}
        className="flex items-center justify-center gap-2 rounded-2xl bg-accent py-5 text-base font-semibold text-accent-fg active:scale-[0.98]"
      >
        <ImagePlus size={20} /> {tr ? 'Fotoğraf veya dosya gönder' : 'Send photos or files'}
      </button>
      <input ref={pick} type="file" multiple className="hidden" onChange={(e) => (e.target.files && up.send([...e.target.files]), (e.target.value = ''))} />
      <TransferList items={up.items} big />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted">{tr ? 'Bilgisayardan' : 'From the PC'}</h2>
        {list?.shared.length ? (
          list.shared.map((f) => (
            <a key={f.id} href={`/api/drop/download/${f.id}`} download={f.name} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-3 active:bg-surface-2">
              <Download size={18} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{f.name}</span>
                <span className="font-mono text-2xs text-faint">{formatBytes(f.size)}</span>
              </span>
            </a>
          ))
        ) : (
          <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-xs text-faint">
            {tr ? 'Bilgisayarda Telefon Bağlantısı’na dosya bırakın; burada belirir.' : 'Drop files into Phone Link on the PC; they appear here.'}
          </p>
        )}
      </section>

      <NotesPanel notes={list?.notes ?? []} refresh={refresh} mine="phone" big />
    </div>
  );
}

/* ── shared pieces ───────────────────────────────────────── */

function TransferList({ items, big }: { items: Transfer[]; big?: boolean }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {items.slice(-8).map((u, i) => (
        <div key={i} className={cx('flex items-center gap-2', big ? 'text-sm' : 'text-xs')}>
          {u.error ? <X size={13} className="text-err" /> : u.done ? <Check size={13} className="text-accent" /> : <Upload size={13} className="text-muted" />}
          <span className="min-w-0 flex-1 truncate">{u.name}</span>
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-2">
            <div className={cx('h-full transition-[width]', u.error ? 'bg-err' : 'bg-accent')} style={{ width: `${u.p * 100}%` }} />
          </div>
          <span className="w-9 text-right font-mono text-2xs">{u.error ? '✕' : `${Math.round(u.p * 100)}%`}</span>
        </div>
      ))}
    </div>
  );
}

/** Shared clipboard: links, codes and notes in both directions. */
function NotesPanel({ notes, refresh, mine, big }: { notes: Note[]; refresh: () => void; mine: 'pc' | 'phone'; big?: boolean }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('');
  const [copied, setCopied] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);
  // braces matter: scrollIntoView returns a Promise in new Chromium, and an effect may only return a cleanup function
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [notes.length]);
  const send = async () => {
    if (!text.trim()) return;
    await post('/api/drop/note', { text });
    setText('');
    refresh();
  };
  const copy = (n: Note) => {
    // plain-http LAN pages have no async clipboard API, so fall back to a hidden textarea
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(n.text);
    else {
      const ta = Object.assign(document.createElement('textarea'), { value: n.text });
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(n.id);
    setTimeout(() => setCopied(null), 1500);
  };
  return (
    <Panel label={tr ? 'Ortak pano' : 'Shared clipboard'} bodyClassName="flex flex-col gap-2 p-3">
      <div className="flex max-h-80 flex-col gap-1.5 overflow-auto">
        {notes.length === 0 && <p className="text-2xs text-faint">{tr ? 'Link, kod veya not gönderin; diğer cihazda tek dokunuşla kopyalanır.' : 'Send a link, code or note; copy it on the other device with one tap.'}</p>}
        {notes.map((n) => {
          const own = (n.from === 'pc') === (mine === 'pc');
          const isUrl = /^https?:\/\/\S+$/.test(n.text.trim());
          return (
            <div key={n.id} className={cx('group flex max-w-[85%] flex-col gap-1 rounded-xl px-3 py-2', own ? 'self-end bg-accent-soft' : 'self-start bg-surface-2', big ? 'text-sm' : 'text-xs')}>
              {isUrl ? (
                <a href={n.text.trim()} target="_blank" rel="noreferrer" className="break-all text-accent underline">
                  {n.text}
                </a>
              ) : (
                <span className="whitespace-pre-wrap break-words">{n.text}</span>
              )}
              <span className="flex items-center gap-2 text-2xs text-faint">
                {n.from === 'pc' ? 'PC' : n.from} · {new Date(n.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
                <button type="button" className="ml-auto hover:text-fg" onClick={() => copy(n)}>
                  {copied === n.id ? <Check size={12} /> : <Copy size={12} />}
                </button>
                <button type="button" className="hover:text-err" onClick={() => void post('/api/drop/note/delete', { id: n.id }).then(refresh)}>
                  <Trash2 size={12} />
                </button>
              </span>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="flex gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), void send())}
          rows={big ? 2 : 1}
          placeholder={tr ? 'Metin, link veya kod yazın…' : 'Type text, a link or a code…'}
          className={cx('min-w-0 flex-1 resize-none rounded-lg border border-line bg-sunken px-3 py-2 outline-none focus:border-accent', big ? 'text-base' : 'text-xs')}
        />
        <Button variant="accent" className={big ? 'h-auto px-4' : ''} onClick={() => void send()}>
          <Send size={big ? 18 : 13} />
        </Button>
      </div>
    </Panel>
  );
}
