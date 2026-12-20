import { useEffect, useState } from 'react';
import { Download, FolderOpen, Share2, Upload } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, DropZone, Empty, formatBytes, Panel, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { serverInfo, setLan, type ServerInfo } from '@/lib/storage';
import { pickPaths } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

interface Listing { shared: { id: number; name: string; size: number }[]; received: { name: string; size: number; modified?: number }[]; inbox: string }

const isThisPc = () => location.hostname === '127.0.0.1' || location.hostname === 'localhost';

export default function LanDrop({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const pc = isThisPc();
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [qr, setQr] = useState('');
  const [list, setList] = useState<Listing | null>(null);
  const [uploads, setUploads] = useState<{ name: string; p: number; done: boolean; error?: boolean }[]>([]);

  const refresh = () => void fetch('/api/drop/files').then((r) => (r.ok ? r.json() : null)).then(setList).catch(() => setList(null));
  useEffect(() => {
    refresh();
    if (pc) void serverInfo().then(setInfo);
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, [pc]);

  // QR opens this tool directly on the phone.
  const dropUrl = info?.lanUrl ? info.lanUrl.replace(/\/\?t=/, '/t/lan-drop?t=') : '';
  useEffect(() => {
    if (!dropUrl) return setQr('');
    void import('qrcode').then((QR) => QR.toString(dropUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })).then(setQr);
  }, [dropUrl]);

  const upload = (files: File[]) => {
    for (const f of files) {
      const idx = uploads.length;
      setUploads((u) => [...u, { name: f.name, p: 0, done: false }]);
      // XHR gives upload progress; fetch doesn't.
      const x = new XMLHttpRequest();
      x.open('POST', `/api/drop/upload?name=${encodeURIComponent(f.name)}`);
      x.upload.onprogress = (e) => e.lengthComputable && setUploads((u) => u.map((it, i) => (i === idx ? { ...it, p: e.loaded / e.total } : it)));
      x.onload = () => {
        setUploads((u) => u.map((it, i) => (i === idx ? { ...it, p: 1, done: true, error: x.status >= 300 } : it)));
        refresh();
      };
      x.onerror = () => setUploads((u) => u.map((it, i) => (i === idx ? { ...it, done: true, error: true } : it)));
      x.send(f);
    }
  };
  useEffect(() => {
    if (input?.files?.length) upload(input.files);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  const share = async () => {
    const paths = await pickPaths('files', tr ? 'Telefona gönderilecek dosyalar' : 'Files to offer to your phone');
    if (paths.length) await fetch('/api/drop/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ paths }) });
    refresh();
  };

  return (
    <ToolBody>
      {pc && info && (
        <Panel bodyClassName="flex flex-wrap items-center gap-4 p-3">
          {info.lan && qr ? <div className="size-36 shrink-0 rounded-md bg-white p-1.5 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Toggle checked={info.lan} onChange={(on) => void setLan(on).then((i) => i && setInfo(i))} label={tr ? 'Yerel ağda paylaş' : 'Share on the local network'} />
            <p className="text-xs text-muted">{info.lan ? (tr ? 'Telefonun kamerasıyla QR’ı okut. Aynı Wi‑Fi’de olmalısınız. Bağlantı bu oturuma özel bir anahtar içerir.' : 'Scan the QR with your phone camera. You must be on the same Wi‑Fi. The link carries a key unique to this session.') : tr ? 'Telefondan dosya almak/göndermek için ağ paylaşımını açın.' : 'Turn on network sharing to move files to and from your phone.'}</p>
            <Toolbar>
              <Button onClick={() => void share()}><Share2 size={13} /> {tr ? 'Telefona dosya gönder' : 'Offer files to phone'}</Button>
              <Button variant="ghost" onClick={() => void fetch('/api/drop/open-inbox', { method: 'POST' })}><FolderOpen size={13} /> {tr ? 'Gelen klasörünü aç' : 'Open inbox folder'}</Button>
            </Toolbar>
          </div>
        </Panel>
      )}
      <Panel label={pc ? (tr ? 'Bu bilgisayardan yükle' : 'Upload from this PC') : tr ? 'Bilgisayara gönder' : 'Send to the PC'} bodyClassName="flex flex-col gap-3 p-3">
        <DropZone multiple onFiles={upload} hint={tr ? 'Dosya seç veya bırak (fotoğraf, video, belge…)' : 'Choose or drop files (photos, videos, documents…)'} className="py-10" />
        {uploads.map((u, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <Upload size={12} className={u.error ? 'text-err' : u.done ? 'text-ok' : 'text-muted'} />
            <span className="w-48 truncate">{u.name}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><div className={`h-full ${u.error ? 'bg-err' : 'bg-accent'}`} style={{ width: `${u.p * 100}%` }} /></div>
            <span className="w-10 text-right font-mono text-2xs">{u.error ? '✕' : `${Math.round(u.p * 100)}%`}</span>
          </div>
        ))}
      </Panel>
      {list && (
        <div className="grid gap-3 md:grid-cols-2">
          <Panel label={tr ? 'İndirilebilir (bilgisayardan)' : 'Available to download (from the PC)'} bodyClassName="divide-y divide-line">
            {list.shared.length ? list.shared.map((f) => (
              <a key={f.id} href={`/api/drop/download/${f.id}`} download={f.name} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-surface-2">
                <Download size={13} className="text-accent" />
                <span className="flex-1 truncate">{f.name}</span>
                <span className="font-mono text-2xs text-faint">{formatBytes(f.size)}</span>
              </a>
            )) : <Empty>{tr ? 'Henüz paylaşılan dosya yok' : 'Nothing offered yet'}</Empty>}
          </Panel>
          <Panel label={tr ? 'Gelenler' : 'Received'} bodyClassName="divide-y divide-line">
            {list.received.length ? list.received.slice(0, 50).map((f) => (
              <div key={f.name} className="flex items-center gap-2 px-3 py-2 text-xs">
                <span className="flex-1 truncate">{f.name}</span>
                <span className="font-mono text-2xs text-faint">{formatBytes(f.size)}</span>
              </div>
            )) : <Empty>{tr ? 'Henüz dosya gelmedi' : 'Nothing received yet'}</Empty>}
            {pc && <Status items={[list.inbox]} />}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}
