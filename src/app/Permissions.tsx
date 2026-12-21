import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { Bell, Camera, ClipboardPaste, Download, FolderOpen, MapPin, Mic, ShieldCheck, Type } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { hasServer, kvGet, kvSet } from '@/lib/storage';
import { Button, Segmented } from '@/design/ui';

/**
 * Web permissions for the app window. The desktop side answers every request from this policy and
 * never lets WebView2 remember a refusal, so nothing can get stuck on "blocked" again.
 */
export type PermKind = 'camera' | 'microphone' | 'clipboard' | 'notifications' | 'location' | 'fonts' | 'files' | 'downloads';
export type PermState = 'allow' | 'ask' | 'deny';

export const PERMS: { kind: PermKind; icon: typeof Mic; query?: string; tr: [string, string]; en: [string, string] }[] = [
  { kind: 'clipboard', icon: ClipboardPaste, query: 'clipboard-read', tr: ['Pano okuma', 'Akıllı yapıştır, pano geçmişi, kopyala-yapıştır araçları'], en: ['Clipboard read', 'Smart paste, clipboard history, paste buttons'] },
  { kind: 'microphone', icon: Mic, query: 'microphone', tr: ['Mikrofon', 'Ses kaydedici, akort aleti, konuşmadan yazıya'], en: ['Microphone', 'Recorder, tuner, speech to text'] },
  { kind: 'camera', icon: Camera, query: 'camera', tr: ['Kamera', 'QR/barkod okuma, cihaz testi'], en: ['Camera', 'QR/barcode scanning, device check'] },
  { kind: 'notifications', icon: Bell, query: 'notifications', tr: ['Bildirimler', 'Zamanlayıcı, pomodoro, uzun işler bitince'], en: ['Notifications', 'Timers, pomodoro, long jobs finishing'] },
  { kind: 'location', icon: MapPin, query: 'geolocation', tr: ['Konum', 'Harita ve namaz vakitleri için “konumum”'], en: ['Location', '“My location” in maps and prayer times'] },
  { kind: 'files', icon: FolderOpen, tr: ['Dosya düzenleme', 'Dosyayı yerinde kaydetme (editörler)'], en: ['File editing', 'Save files in place (editors)'] },
  { kind: 'fonts', icon: Type, query: 'local-fonts', tr: ['Yüklü yazı tipleri', 'Font önizleme, belge araçları'], en: ['Installed fonts', 'Font previewer, document tools'] },
  { kind: 'downloads', icon: Download, tr: ['Çoklu indirme', 'Toplu dışa aktarmada birden çok dosya'], en: ['Multiple downloads', 'Batch exports saving several files'] },
];

const RECOMMENDED: Record<PermKind, PermState> = {
  clipboard: 'allow', microphone: 'allow', camera: 'allow', notifications: 'allow', location: 'ask', files: 'allow', fonts: 'allow', downloads: 'allow',
};

export const loadPerms = () => kvGet<Partial<Record<PermKind, PermState>>>('permissions', {});

export function PermissionsPanel({ compact }: { compact?: boolean }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [policy, setPolicy] = useState<Partial<Record<PermKind, PermState>>>({});
  const [desktop, setDesktop] = useState<boolean | null>(null);
  const [live, setLive] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    void loadPerms().then(setPolicy);
    void hasServer().then((s) => setDesktop(s && ['127.0.0.1', 'localhost'].includes(location.hostname)));
    void Promise.all(
      PERMS.filter((p) => p.query).map(async (p) => {
        try {
          const st = await navigator.permissions.query({ name: p.query as PermissionName });
          return [p.kind, st.state] as const;
        } catch {
          return [p.kind, ''] as const;
        }
      }),
    ).then((r) => setLive(Object.fromEntries(r)));
  }, []);

  const set = (next: Partial<Record<PermKind, PermState>>) => {
    setPolicy(next);
    void kvSet('permissions', next);
    setDirty(true);
  };

  if (desktop === false)
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted">
          {tr
            ? 'Tarayıcıda açıksınız: izinleri adres çubuğundaki kilit simgesinden değiştirin. Durumlar:'
            : 'You are in a browser tab: change permissions from the lock icon in the address bar. Current state:'}
        </p>
        <ul className="grid grid-cols-2 gap-1 font-mono text-2xs text-faint">
          {PERMS.filter((p) => p.query).map((p) => (
            <li key={p.kind}>
              {(tr ? p.tr : p.en)[0]}: <span className={live[p.kind] === 'denied' ? 'text-err' : live[p.kind] === 'granted' ? 'text-accent' : ''}>{live[p.kind] || '—'}</span>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="flex flex-col gap-2">
      {!compact && (
        <p className="text-2xs text-faint">
          {tr
            ? '“Sor” seçeneği her seferinde sorar ve verilen cevap kalıcı olmaz; reddetmek artık hiçbir özelliği kilitlemez.'
            : '“Ask” prompts each time and the answer is never stored, so saying no can no longer lock a feature for good.'}
        </p>
      )}
      {PERMS.map((p) => {
        const Icon = p.icon;
        const [name, why] = tr ? p.tr : p.en;
        return (
          <div key={p.kind} className="flex items-center gap-3">
            <Icon size={14} className="shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <div className="text-xs">{name}</div>
              <div className="truncate text-2xs text-faint">{why}</div>
            </div>
            <Segmented
              id={`perm-${p.kind}`}
              value={policy[p.kind] ?? 'ask'}
              onChange={(v) => set({ ...policy, [p.kind]: v })}
              options={[
                { value: 'allow', label: tr ? 'İzin ver' : 'Allow' },
                { value: 'ask', label: tr ? 'Sor' : 'Ask' },
                { value: 'deny', label: tr ? 'Engelle' : 'Block' },
              ]}
            />
          </div>
        );
      })}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Button variant="accent" onClick={() => set({ ...RECOMMENDED })}>
          <ShieldCheck size={13} /> {tr ? 'Önerilenleri uygula' : 'Use recommended'}
        </Button>
        <Button onClick={() => set({})}>{tr ? 'Hepsini “Sor” yap' : 'Reset all to “Ask”'}</Button>
        {dirty && (
          <Button variant="ghost" onClick={() => location.reload()}>
            {tr ? 'Hemen uygula (yenile)' : 'Apply now (reload)'}
          </Button>
        )}
      </div>
    </div>
  );
}

/** First launch: explain what toolbox may ask for and suggest allowing it once, up front. */
export function Onboarding() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [show, setShow] = useState(false);
  useEffect(() => {
    void (async () => {
      if (!(await hasServer()) || !['127.0.0.1', 'localhost'].includes(location.hostname)) return;
      if (!(await kvGet<boolean>('onboarded', false))) setShow(true);
    })();
  }, []);
  if (!show) return null;
  const finish = async (apply: boolean) => {
    if (apply) await kvSet('permissions', { ...RECOMMENDED, ...(await loadPerms()) });
    await kvSet('onboarded', true);
    setShow(false);
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
      <m.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.16 }}
        role="dialog"
        aria-modal
        aria-labelledby="onb-title"
        className="flex max-h-full w-full max-w-xl flex-col gap-3 overflow-auto rounded-xl bg-surface p-5 shadow-pop"
      >
        <h2 id="onb-title" className="text-base font-semibold tracking-tight">
          {tr ? 'toolbox’a hoş geldiniz' : 'Welcome to toolbox'}
        </h2>
        <p className="text-xs leading-relaxed text-muted">
          {tr
            ? 'Bazı araçlar mikrofon, kamera veya pano gibi izinlere ihtiyaç duyar. Her şey bu bilgisayarda kalır, hiçbir veri dışarı gönderilmez. Önerilen izinleri şimdi verirseniz araçlar ilk kullanımda takılmaz. Bunları istediğiniz zaman Ayarlar › İzinler’den değiştirebilirsiniz.'
            : 'Some tools need the microphone, camera or clipboard. Everything stays on this PC and nothing is uploaded. Allowing the recommended set now means tools just work the first time. You can change any of it later in Settings › Permissions.'}
        </p>
        <PermissionsPanel compact />
        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button variant="ghost" onClick={() => void finish(false)}>
            {tr ? 'Sonra karar ver' : 'Decide later'}
          </Button>
          <Button variant="accent" onClick={() => void finish(true)}>
            <ShieldCheck size={13} /> {tr ? 'Önerilenlere izin ver ve başla' : 'Allow recommended & start'}
          </Button>
        </div>
      </m.div>
    </div>
  );
}
