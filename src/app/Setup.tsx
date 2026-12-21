import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Download, ShieldCheck, Sparkles } from 'lucide-react';
import { categoryNames, categoryOrder, useI18n } from '@/lib/i18n';
import { hasServer, kvGet, kvSet } from '@/lib/storage';
import { updateSettings } from '@/lib/settings';
import { allow, loadPipeline, MODELS } from '@/lib/ai';
import { startJob } from '@/lib/jobs';
import { cx } from '@/design/ui';
import { loadPerms, PermissionsPanel, RECOMMENDED } from './Permissions';

/** What most people use day to day; the rest stays one click away (and always searchable). */
const EVERYDAY = ['craft', 'text', 'image', 'pdf', 'media', 'math', 'finance', 'daily', 'system'];

/** On-device models explained by what they do, not what they are. */
const PLAIN: Record<string, { tr: string; en: string; tip: { tr: string; en: string } }> = {
  'whisper-base': { tr: 'Konuşmayı yazıya dök', en: 'Turn speech into text', tip: { tr: 'Ses kayıtları, toplantılar, videolar', en: 'Voice notes, meetings, videos' } },
  'whisper-tiny': { tr: 'Konuşmayı yazıya dök (hızlı, küçük)', en: 'Speech to text (fast, small)', tip: { tr: 'Eski bilgisayarlar için', en: 'For older PCs' } },
  'tr-en': { tr: 'Türkçe → İngilizce çeviri', en: 'Turkish → English translation', tip: { tr: 'İnternetsiz çeviri', en: 'Translate with no internet' } },
  'en-tr': { tr: 'İngilizce → Türkçe çeviri', en: 'English → Turkish translation', tip: { tr: 'İnternetsiz çeviri', en: 'Translate with no internet' } },
  modnet: { tr: 'Fotoğraf arka planını sil', en: 'Remove photo backgrounds', tip: { tr: 'Ürün, vesikalık, profil fotoğrafı', en: 'Products, ID photos, profile pictures' } },
  'upscale-x2': { tr: 'Fotoğrafı 2 kat büyüt ve netleştir', en: 'Enlarge and sharpen photos 2×', tip: { tr: 'Küçük veya bulanık görseller', en: 'Small or blurry pictures' } },
};

export function Setup() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);
  const [cats, setCats] = useState<string[]>(EVERYDAY);
  const [models, setModels] = useState<string[]>(['modnet']);

  useEffect(() => {
    void (async () => {
      if (!(await hasServer()) || !['127.0.0.1', 'localhost'].includes(location.hostname)) return;
      if (!(await kvGet<boolean>('onboarded', false))) setShow(true);
    })();
  }, []);
  if (!show) return null;

  const finish = async (apply: boolean) => {
    if (apply) {
      updateSettings({ hiddenCategories: categoryOrder.filter((c) => !cats.includes(c)) });
      await kvSet('permissions', { ...RECOMMENDED, ...(await loadPerms()) });
      // start the chosen downloads now; progress shows in the job tray
      for (const k of models) {
        allow(k);
        const job = startJob(PLAIN[k]?.[lang] ?? k, { progress: 0 });
        void loadPipeline(k as keyof typeof MODELS, (p) => job.update(p.total ? p.loaded / p.total : null, p.file)).then(
          () => job.done({ detail: tr ? 'Hazır' : 'Ready' }),
          (e) => job.fail(e),
        );
      }
    }
    await kvSet('onboarded', true);
    setShow(false);
  };
  const totalMb = models.reduce((a, k) => a + (MODELS[k]?.mb ?? 0), 0);

  const steps = [
    {
      title: tr ? 'toolbox’a hoş geldiniz' : 'Welcome to toolbox',
      body: (
        <>
          <p className="text-xs leading-relaxed text-muted">
            {tr
              ? 'Neler için kullanacaksınız? Seçtikleriniz ana sayfada ve kenar çubuğunda görünür; diğerleri gizlenir ama aramada (Ctrl+K) her zaman bulunur. Sonra Ayarlar’dan değiştirebilirsiniz.'
              : 'What will you use it for? Your picks show on Home and in the sidebar; the rest hide but stay in search (Ctrl+K). You can change this later in Settings.'}
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {categoryOrder.map((c) => {
              const on = cats.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCats(on ? cats.filter((x) => x !== c) : [...cats, c])}
                  className={cx('flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors', on ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:border-line-strong')}
                >
                  <span className={cx('grid size-4 shrink-0 place-items-center rounded border', on ? 'border-accent bg-accent text-accent-fg' : 'border-line-strong')}>{on && <Check size={11} />}</span>
                  {categoryNames[c][lang]}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 text-2xs">
            <button type="button" className="text-accent hover:underline" onClick={() => setCats(EVERYDAY)}>
              {tr ? 'Önerilenler' : 'Recommended'}
            </button>
            <button type="button" className="text-muted hover:underline" onClick={() => setCats([...categoryOrder])}>
              {tr ? 'Hepsi' : 'Everything'}
            </button>
          </div>
        </>
      ),
    },
    {
      title: tr ? 'İzinler' : 'Permissions',
      body: (
        <>
          <p className="text-xs leading-relaxed text-muted">
            {tr
              ? 'Bazı araçlar mikrofon, kamera veya pano ister. Her şey bu bilgisayarda kalır. Önerilenler önceden işaretli; reddetmek hiçbir özelliği kilitlemez.'
              : 'Some tools need the microphone, camera or clipboard. Everything stays on this PC. The recommended set is pre-selected; saying no never locks a feature.'}
          </p>
          <PermissionsPanel compact />
        </>
      ),
    },
    {
      title: tr ? 'Yapay zekâ özellikleri' : 'AI features',
      body: (
        <>
          <p className="text-xs leading-relaxed text-muted">
            {tr
              ? 'Bu özellikler bilgisayarınızda, internetsiz çalışır. Bir kez indirilmeleri gerekir. İstediklerinizi seçin; gerisini sonra da indirebilirsiniz.'
              : 'These run on your PC with no internet. Each needs a one-time download. Pick what you want; you can get the rest later.'}
          </p>
          <div className="flex flex-col gap-1.5">
            {Object.keys(MODELS).map((k) => {
              const on = models.includes(k);
              const t = PLAIN[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setModels(on ? models.filter((x) => x !== k) : [...models, k])}
                  className={cx('flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors', on ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong')}
                >
                  <span className={cx('grid size-4 shrink-0 place-items-center rounded border', on ? 'border-accent bg-accent text-accent-fg' : 'border-line-strong')}>{on && <Check size={11} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs">{t ? t[lang] : MODELS[k].name[lang]}</span>
                    <span className="block text-2xs text-faint">{t?.tip[lang]}</span>
                  </span>
                  <span className="font-mono text-2xs text-faint">{MODELS[k].mb} MB</span>
                </button>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-2xs text-faint">
            <Download size={12} /> {totalMb ? (tr ? `Toplam ~${totalMb} MB, arka planda iner.` : `~${totalMb} MB in total, downloads in the background.`) : tr ? 'Şimdilik indirme yok.' : 'Nothing to download for now.'}
          </p>
        </>
      ),
    },
    {
      title: tr ? 'Hazırsınız' : 'You’re all set',
      body: (
        <ul className="flex flex-col gap-2 text-xs text-muted">
          <li className="flex gap-2"><Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />{tr ? 'Ctrl+K ile her aracı adıyla arayın.' : 'Press Ctrl+K to find any tool by name.'}</li>
          <li className="flex gap-2"><Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />{tr ? 'Bir şey yapıştırın veya dosya sürükleyin: uygun araç önerilir.' : 'Paste something or drop a file: the right tool is suggested.'}</li>
          <li className="flex gap-2"><Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />{tr ? 'Orta tık veya Ctrl+tık yeni sekmede açar; Ctrl+\\ ekranı ikiye böler.' : 'Middle-click or Ctrl+click opens a new tab; Ctrl+\\ splits the screen.'}</li>
          <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent" />{tr ? 'Dosyalarınız bilgisayarınızdan çıkmaz.' : 'Your files never leave your computer.'}</li>
        </ul>
      ),
    },
  ];
  const last = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
      <m.div
        key={step}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.16 }}
        role="dialog"
        aria-modal
        aria-labelledby="onb-title"
        className="flex max-h-full w-full max-w-xl flex-col gap-3 overflow-auto rounded-xl bg-surface p-5 shadow-pop"
      >
        <div className="flex items-center gap-1.5">
          {steps.map((_, i) => (
            <span key={i} className={cx('h-1 flex-1 rounded-full', i <= step ? 'bg-accent' : 'bg-line')} />
          ))}
        </div>
        <h2 id="onb-title" className="text-base font-semibold tracking-tight">
          {steps[step].title}
        </h2>
        {steps[step].body}
        <div className="flex items-center gap-2 border-t border-line pt-3">
          <button type="button" className="text-2xs text-faint hover:text-muted" onClick={() => void finish(false)}>
            {tr ? 'Atla' : 'Skip'}
          </button>
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className="ml-auto flex h-8 items-center gap-1 rounded-md px-3 text-xs text-muted hover:bg-surface-2">
              <ArrowLeft size={13} /> {tr ? 'Geri' : 'Back'}
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? void finish(true) : setStep(step + 1))}
            className={cx('flex h-8 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg', step === 0 && 'ml-auto')}
          >
            {last ? (tr ? 'Başla' : 'Start') : tr ? 'İleri' : 'Next'} {!last && <ArrowRight size={13} />}
          </button>
        </div>
      </m.div>
    </div>
  );
}

