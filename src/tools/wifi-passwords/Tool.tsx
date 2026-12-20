import { useEffect, useState } from 'react';
import { Eye, EyeOff, QrCode } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, Empty, IconButton, Input, Panel, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { nget } from '@/lib/native';
import { wifiPayload } from '@/tools/qr-studio/core';
import type { ToolProps } from '@/lib/types';

interface Wifi { ssid: string; key?: string; auth?: string }

export default function WifiPasswords(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data, error, loading, reload } = useNative(() => nget<Wifi[]>('wifi'), [], false);
  const [show, setShow] = useState<Set<string>>(new Set());
  const [qr, setQr] = useState<{ ssid: string; svg: string } | null>(null);
  const [q, setQ] = useState('');

  const makeQr = async (w: Wifi) => {
    const QR = await import('qrcode');
    const svg = await QR.toString(wifiPayload({ ssid: w.ssid, password: w.key ?? '', auth: w.key ? (/WEP/i.test(w.auth ?? '') ? 'WEP' : 'WPA') : 'nopass', hidden: false }), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    setQr({ ssid: w.ssid, svg });
  };
  useEffect(() => setQr(null), [data]);

  const list = (data ?? []).filter((w) => !q || w.ssid.toLowerCase().includes(q.toLowerCase()));
  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-col gap-2 p-3">
        <p className="text-xs text-muted">{tr ? 'Bu bilgisayarın daha önce bağlandığı Wi‑Fi ağlarının kayıtlı şifrelerini gösterir. Şifreler ekranda gizli başlar; yalnızca bu bilgisayardan okunur.' : 'Shows the saved passwords of Wi‑Fi networks this PC has joined. Passwords start hidden and are read from this PC only.'}</p>
        <Toolbar>
          <Button variant="accent" disabled={loading} onClick={() => void reload()}>{loading ? '…' : tr ? 'Kayıtlı ağları göster' : 'Show saved networks'}</Button>
          {data && <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Ağ ara' : 'Filter'} className="w-48" />}
          {data && <Status items={[`${data.length} ${tr ? 'ağ' : 'networks'}`]} />}
        </Toolbar>
      </Panel>
      <NativeErrorBox error={error} />
      {data && !data.length && <Empty>{tr ? 'Kayıtlı Wi‑Fi ağı yok' : 'No saved Wi‑Fi networks'}</Empty>}
      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        {list.length > 0 && (
          <Panel bodyClassName="divide-y divide-line">
            {list.map((w) => (
              <div key={w.ssid} className="flex items-center gap-2 px-3 py-2 text-xs">
                <span className="w-56 truncate font-medium">{w.ssid}</span>
                <span className="flex-1 truncate font-mono">{w.key ? (show.has(w.ssid) ? w.key : '•'.repeat(Math.min(12, w.key.length))) : <span className="text-faint">{tr ? 'şifresiz / kurumsal' : 'open / enterprise'}</span>}</span>
                {w.key && (
                  <>
                    <IconButton label={show.has(w.ssid) ? (tr ? 'Gizle' : 'Hide') : tr ? 'Göster' : 'Show'} onClick={() => setShow((s) => { const n = new Set(s); if (n.has(w.ssid)) n.delete(w.ssid); else n.add(w.ssid); return n; })}>{show.has(w.ssid) ? <EyeOff size={13} /> : <Eye size={13} />}</IconButton>
                    <CopyButton text={w.key} compact />
                  </>
                )}
                <IconButton label="QR" onClick={() => void makeQr(w)}><QrCode size={13} /></IconButton>
              </div>
            ))}
          </Panel>
        )}
        {qr && (
          <Panel label={qr.ssid} bodyClassName="flex flex-col items-center gap-2 bg-white p-4">
            <div className="w-full [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr.svg }} />
            <p className="text-center text-2xs text-black/60">{tr ? 'Telefon kamerasıyla okutup ağa bağlanın' : 'Scan with a phone camera to join'}</p>
          </Panel>
        )}
      </div>
    </ToolBody>
  );
}
