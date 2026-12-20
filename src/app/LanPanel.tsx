import { useEffect, useRef, useState } from 'react';
import { m } from 'motion/react';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { openInBrowser, setLan, type ServerInfo } from '@/lib/storage';
import { Button, CopyButton, Toggle } from '@/design/ui';

export function LanControls({ info, onChange }: { info: ServerInfo; onChange: (i: ServerInfo) => void }) {
  const { t } = useI18n();
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
            const next = await setLan(on);
            setBusy(false);
            if (next) onChange(next);
          }}
        />
        {busy && <span className="font-mono text-2xs text-faint">…</span>}
      </div>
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
