import { useEffect, useRef, useState } from 'react';
import { m } from 'motion/react';
import { ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { fixFirewall, lanDiag, openInBrowser, setLan, type LanDiag, type ServerInfo } from '@/lib/storage';
import { Button, CopyButton, Select, Toggle } from '@/design/ui';

export function LanControls({ info, onChange }: { info: ServerInfo; onChange: (i: ServerInfo) => void }) {
  const { t } = useI18n();
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<LanDiag | null>(null);
  const [fw, setFw] = useState<'idle' | 'busy' | 'fail'>('idle');
  const [err, setErr] = useState('');
  const { lang } = useI18n();
  const tr = lang === 'tr';
  useEffect(() => {
    void lanDiag().then(setDiag);
  }, [info.lan, info.lanUrl]);

  useEffect(() => {
    if (!info.lanUrl) return setQr(null);
    void import('qrcode').then((QR) => QR.toString(info.lanUrl!, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })).then(setQr);
  }, [info.lanUrl]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Toggle
          checked={info.lan}
          label={t('toggleLan')}
          onChange={async (on) => {
            setBusy(true);
            setErr('');
            const next = await setLan(on);
            setBusy(false);
            if (next) onChange(next);
            else if (on) setErr(tr ? 'Ağ paylaşımı başlatılamadı: Wi‑Fi veya Ethernet’e bağlı olduğunuzdan emin olun.' : 'Could not start sharing: make sure this PC is on Wi‑Fi or Ethernet.');
          }}
        />
        {busy && <span className="font-mono text-2xs text-faint">…</span>}
      </div>
      {err && <p className="text-2xs text-err">{err}</p>}
      {diag && diag.adapters.length > 1 && (
        <label className="flex items-center gap-2 text-2xs text-muted">
          <span className="text-faint">{tr ? 'Ağ bağdaştırıcısı' : 'Network adapter'}</span>
          <Select
            className="ml-auto max-w-60"
            value={diag.current ?? diag.adapters[0].ip}
            onChange={async (ip) => {
              setBusy(true);
              const next = await setLan(true, ip);
              setBusy(false);
              if (next) onChange(next);
            }}
            options={diag.adapters.map((a) => ({ value: a.ip, label: `${a.name} · ${a.ip}` }))}
          />
        </label>
      )}
      {diag?.windows && info.lan && (
        <div className="flex items-center gap-2 text-2xs">
          {diag.firewall ? (
            <span className="flex items-center gap-1.5 text-accent">
              <ShieldCheck size={13} /> {tr ? 'Güvenlik duvarı izin veriyor' : 'Firewall allows phones'}
            </span>
          ) : (
            <>
              <span className="flex items-center gap-1.5 text-warn">
                <ShieldAlert size={13} /> {tr ? 'Güvenlik duvarı telefonları engelliyor olabilir' : 'The firewall may be blocking phones'}
              </span>
              <Button
                className="ml-auto"
                variant="accent"
                disabled={fw === 'busy'}
                onClick={async () => {
                  setFw('busy');
                  const ok = await fixFirewall();
                  setFw(ok ? 'idle' : 'fail');
                  setDiag(await lanDiag());
                }}
              >
                {fw === 'busy' ? '…' : tr ? 'Düzelt (yönetici)' : 'Fix (admin)'}
              </Button>
            </>
          )}
        </div>
      )}
      {fw === 'fail' && <p className="text-2xs text-err">{tr ? 'İzin verilmedi veya kural eklenemedi.' : 'Not approved, or the rule could not be added.'}</p>}
      {info.lan && (
        <details className="text-2xs text-faint">
          <summary className="cursor-pointer hover:text-muted">{tr ? 'Telefon bağlanamıyor mu?' : 'Phone can’t connect?'}</summary>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>{tr ? 'Telefon ve bilgisayar aynı Wi‑Fi ağında olmalı (misafir ağı değil; misafir ağları cihazları birbirinden ayırır).' : 'Phone and PC must be on the same Wi‑Fi (not a guest network; those isolate devices).'}</li>
            <li>{tr ? 'Telefonda mobil veri/VPN açıksa kapatın.' : 'Turn off mobile data or VPN on the phone.'}</li>
            <li>{tr ? 'Birden fazla bağdaştırıcı varsa yukarıdan Wi‑Fi/Ethernet olanı seçin.' : 'With several adapters, pick the Wi‑Fi/Ethernet one above.'}</li>
            <li>{tr ? 'Windows ağ profili “Ortak” ise “Düzelt” bu profile de izin ekler.' : 'If Windows marks the network “Public”, Fix adds the rule for that profile too.'}</li>
          </ul>
        </details>
      )}
      <div className="flex items-center gap-2 font-mono text-2xs text-muted">
        <span className="text-faint">{t('localAddr')}</span>
        <span className="truncate">{info.localUrl}</span>
        <Button variant="ghost" className="ml-auto" onClick={() => void openInBrowser()}>
          <ExternalLink size={12} /> {t('openBrowser')}
        </Button>
      </div>
      {info.lan && info.lanUrl && (
        <div className="flex gap-3 rounded-md border border-line bg-sunken p-3">
          {qr && (
            <div
              className="size-28 shrink-0 rounded-md bg-white p-1 [&_svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
          )}
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-xs text-accent">{t('lanOn')}</span>
            <p className="text-2xs leading-relaxed text-muted">{t('lanHint')}</p>
            <div className="flex items-center gap-1">
              <code className="truncate font-mono text-2xs text-fg">{info.lanUrl.replace(/\?t=.*/, '')}</code>
              <CopyButton text={info.lanUrl} compact />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function LanPopover({
  info,
  onChange,
  onClose,
}: {
  info: ServerInfo;
  onChange: (i: ServerInfo) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.parentElement?.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [onClose]);
  return (
    <m.div
      ref={ref}
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.14, ease: [0.2, 0.9, 0.3, 1] }}
      className="absolute right-0 z-40 mt-1.5 w-96 rounded-lg bg-surface p-3 shadow-pop"
    >
      <LanControls info={info} onChange={onChange} />
    </m.div>
  );
}
