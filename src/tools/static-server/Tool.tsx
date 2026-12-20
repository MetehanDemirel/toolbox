import { useState } from 'react';
import { ExternalLink, FolderOpen, Square } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, Empty, NumField, Panel, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { nget, npost, pickPaths } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

export default function StaticServer(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const list = useNative(() => nget<{ port: number; path: string }[]>('static'), []);
  const [port, setPort] = useState(8080);
  const [lan, setLan] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [urls, setUrls] = useState<Record<number, string>>({});

  const start = async () => {
    setError(null);
    try {
      const [path] = await pickPaths('folder', tr ? 'Yayınlanacak klasör' : 'Folder to serve');
      if (!path) return;
      const r = await npost<{ url: string; port: number }>('static', { path, port, lan });
      setUrls((u) => ({ ...u, [r.port]: r.url }));
      void list.reload();
    } catch (e) {
      setError(e);
    }
  };

  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-col gap-3 p-3">
        <p className="text-xs text-muted">{tr ? 'Bir klasörü web sitesi gibi yayınla (HTML, derlenmiş uygulama, dosya paylaşımı). index.html varsa otomatik açılır.' : 'Serve a folder like a website (HTML, built apps, file sharing). index.html opens automatically.'}</p>
        <Toolbar>
          <NumField lang={lang} label="Port" value={port} onChange={(n) => setPort(Math.max(1024, Math.min(65535, Math.round(n))))} className="w-20" />
          <Toggle checked={lan} onChange={setLan} label={tr ? 'Ağdaki cihazlar da erişsin' : 'Reachable from the network'} />
          <Button variant="accent" onClick={() => void start()}><FolderOpen size={13} /> {tr ? 'Klasör seç ve başlat' : 'Choose folder & start'}</Button>
        </Toolbar>
        {lan && <Status tone="warn" items={[tr ? 'Ağdaki herkes bu klasördeki dosyaları görebilir (parola yok).' : 'Anyone on the network can read the files in this folder (no password).']} />}
      </Panel>
      <NativeErrorBox error={error ?? list.error} />
      <Panel label={tr ? 'Çalışan sunucular' : 'Running servers'} bodyClassName="divide-y divide-line">
        {list.data?.length ? list.data.map((s) => {
          const url = urls[s.port] ?? `http://127.0.0.1:${s.port}/`;
          return (
            <div key={s.port} className="flex items-center gap-2 px-3 py-2 text-xs">
              <span className="font-mono text-accent">{url}</span>
              <CopyButton text={url} compact />
              <a href={url} target="_blank" rel="noreferrer" className="text-muted hover:text-fg"><ExternalLink size={13} /></a>
              <span className="flex-1 truncate font-mono text-2xs text-faint">{s.path}</span>
              <Button variant="ghost" onClick={() => void npost('static/stop', { port: s.port }).then(() => list.reload())}><Square size={12} /> {tr ? 'Durdur' : 'Stop'}</Button>
            </div>
          );
        }) : <Empty>{tr ? 'Çalışan sunucu yok' : 'No servers running'}</Empty>}
      </Panel>
    </ToolBody>
  );
}
