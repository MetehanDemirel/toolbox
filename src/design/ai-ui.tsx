import { Download, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { useModel } from '@/lib/ai';
import { Button, Status } from './ui';

/** Consent + download state for a model. Renders nothing once the model is ready. */
export function ModelGate({ m }: { m: ReturnType<typeof useModel> }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  if (m.pipe) return null;
  if (!m.agreed)
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
        <p className="text-sm font-medium">{m.info.name[lang]}</p>
        <p className="text-xs text-muted">
          {tr
            ? `Bu araç bir yapay zekâ modeli kullanır (~${m.info.mb} MB, ${m.info.license} lisanslı). Model bir kez Hugging Face’ten indirilip bu bilgisayara kaydedilir; sonra tamamen çevrimdışı çalışır ve dosyalarınız hiçbir yere gönderilmez.`
            : `This tool uses an AI model (~${m.info.mb} MB, ${m.info.license}). It is downloaded once from Hugging Face and stored on this PC; after that it runs fully offline and your files never leave the device.`}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="accent" onClick={m.allow}><Download size={13} /> {tr ? `İndir ve kullan (~${m.info.mb} MB)` : `Download & use (~${m.info.mb} MB)`}</Button>
          <span className="flex items-center gap-1 text-2xs text-faint"><ShieldCheck size={12} className="text-ok" /> {tr ? 'Yönetim: Yapay Zekâ Modelleri aracı' : 'Manage in the AI Models tool'}</span>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
      <p className="text-xs text-muted">{m.error ? (tr ? 'Model yüklenemedi' : 'Model failed to load') : tr ? 'Model hazırlanıyor…' : 'Preparing the model…'}</p>
      {!m.error && (
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.max(3, m.fraction * 100)}%` }} />
        </div>
      )}
      {m.error && (
        <>
          <Status tone="err" items={[m.error.includes('not downloaded on the host') ? (tr ? 'Model bu bilgisayarda henüz indirilmemiş; önce toolbox’ın çalıştığı PC’de açın.' : 'Not downloaded yet; open it once on the PC running toolbox.') : m.error]} />
          <Button className="self-start" onClick={() => void m.load()}>{tr ? 'Tekrar dene' : 'Retry'}</Button>
        </>
      )}
    </div>
  );
}
