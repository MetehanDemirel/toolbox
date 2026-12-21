import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'wouter';
import { useI18n } from '@/lib/i18n';
import { categoryNames, categoryOrder } from '@/lib/i18n';
import { settings, toggleCategory, updateSettings } from '@/lib/settings';
import { kvGet, kvSet, serverInfo, type ServerInfo } from '@/lib/storage';
import { Button, Kbd, Panel, Segmented, Toggle } from '@/design/ui';
import { LanControls } from './LanPanel';
import { PermissionsPanel } from './Permissions';

// Pulls in the AI runtime glue, so it only loads when Settings opens.
const DownloadsManager = lazy(() => import('@/design/DownloadsManager').then((m) => ({ default: m.DownloadsManager })));
const tr2 = (l: string, a: string, b: string) => (l === 'tr' ? a : b);
const scales = ['90', '100', '110', '120', '130'] as const;
const codeSizes = ['11', '12.5', '14', '16'] as const;

export function SettingsPage() {
  const { t, L, lang } = useI18n();
  const s = settings.use();
  const [info, setInfo] = useState<ServerInfo | null | undefined>(undefined);
  const [tray, setTray] = useState(false);
  const [keys, setKeys] = useState({ palette: 'Alt+Space', screenshot: 'Ctrl+Shift+S', clipboard: 'Alt+Shift+V' });
  const [keysSaved, setKeysSaved] = useState(false);
  useEffect(() => {
    void kvGet<Partial<typeof keys>>('hotkeys', {}).then((k) => setKeys((x) => ({ ...x, ...k })));
  }, []);
  /** Record a combination from a keydown, in the format the desktop shortcut parser accepts. */
  const capture = (field: keyof typeof keys) => (e: React.KeyboardEvent) => {
    e.preventDefault();
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
    const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
    if (!mods.length) return;
    const k = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : e.code;
    const next = { ...keys, [field]: [...mods, k].join('+') };
    setKeys(next);
    void kvSet('hotkeys', next);
    setKeysSaved(true);
  };
  useEffect(() => {
    void serverInfo().then(setInfo);
    void kvGet<boolean>('close-to-tray', false).then(setTray);
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-8">
      <h1 className="text-lg font-semibold tracking-tight">{t('settings')}</h1>
      <Panel label={t('language')} bodyClassName="p-3">
        <Segmented
          id="lang"
          value={lang}
          onChange={(v) => updateSettings({ lang: v })}
          options={[
            { value: 'tr', label: 'Türkçe' },
            { value: 'en', label: 'English' },
          ]}
        />
      </Panel>

      <Panel label={t('appearance')} bodyClassName="flex flex-col gap-3 p-3">
        <Row label={t('theme')}>
          <Segmented
            id="theme"
            value={s.theme}
            onChange={(v) => updateSettings({ theme: v })}
            options={[
              { value: 'dark', label: t('dark') },
              { value: 'light', label: t('light') },
              { value: 'contrast', label: t('contrast') },
            ]}
          />
        </Row>
        <Row label={t('uiScale')}>
          <Segmented
            id="scale"
            value={String(s.uiScale) as (typeof scales)[number]}
            onChange={(v) => updateSettings({ uiScale: Number(v) })}
            options={scales.map((v) => ({ value: v, label: `${v}%` }))}
          />
        </Row>
        <Row label={t('codeSize')}>
          <Segmented
            id="code"
            value={String(s.codeSize) as (typeof codeSizes)[number]}
            onChange={(v) => updateSettings({ codeSize: Number(v) })}
            options={codeSizes.map((v) => ({ value: v, label: `${v}px` }))}
          />
        </Row>
        <Row label={t('density')}>
          <Segmented
            id="density"
            value={s.density}
            onChange={(v) => updateSettings({ density: v })}
            options={[
              { value: 'compact', label: t('compact') },
              { value: 'comfortable', label: t('comfortable') },
            ]}
          />
        </Row>
      </Panel>

      <Panel label={t('accessibility')} bodyClassName="flex flex-col gap-3 p-3">
        <Row label={t('motion')}>
          <Segmented
            id="motion"
            value={s.motion}
            onChange={(v) => updateSettings({ motion: v })}
            options={[
              { value: 'system', label: t('motionSystem') },
              { value: 'reduced', label: t('motionReduced') },
              { value: 'full', label: t('motionFull') },
            ]}
          />
        </Row>
        <Row label={t('focusRing')}>
          <Segmented
            id="focus"
            value={s.focusRing}
            onChange={(v) => updateSettings({ focusRing: v })}
            options={[
              { value: 'subtle', label: t('subtle') },
              { value: 'bold', label: t('bold') },
            ]}
          />
        </Row>
      </Panel>

      <Panel label={t('categories')} bodyClassName="flex flex-col gap-3 p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categoryOrder.map((c) => (
            <Toggle
              key={c}
              checked={!s.hiddenCategories.includes(c)}
              onChange={() => toggleCategory(c)}
              label={L(categoryNames[c])}
            />
          ))}
        </div>
        <p className="text-2xs text-faint">{t('categoriesHint')}</p>
        <Toggle checked={s.expandAll} onChange={(v) => updateSettings({ expandAll: v })} label={t('expandAll')} />
      </Panel>

      <Panel label={t('shortcuts')} bodyClassName="p-3">
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-xs">
          <Shortcut keys={['Ctrl', 'K']} label={t('scOpenPalette')} />
          <Shortcut keys={['Esc']} label={t('scClose')} />
          <Shortcut keys={['Ctrl', 'V']} label={t('scPaste')} />
          <Shortcut keys={['Tab']} label={t('scTab')} />
        </dl>
        {info && (
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
            <p className="text-2xs text-faint">{tr2(lang, 'Genel kısayollar (uygulama açıkken her yerde çalışır). Değiştirmek için kutuya tıklayıp yeni tuşlara basın.', 'Global hotkeys (work anywhere while the app runs). Click a box and press the new keys.')}</p>
            {([['palette', tr2(lang, 'Komut paleti', 'Command palette')], ['screenshot', tr2(lang, 'Ekran görüntüsü', 'Screenshot')], ['clipboard', tr2(lang, 'Pano geçmişi', 'Clipboard history')]] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-3 text-xs">
                <span className="w-40 text-muted">{label}</span>
                <input readOnly value={keys[k]} onKeyDown={capture(k)} className="h-7 w-44 rounded-md border border-line bg-sunken px-2 font-mono text-xs outline-none focus:border-accent" />
              </label>
            ))}
            {keysSaved && <p className="text-2xs text-warn">{tr2(lang, 'Yeni kısayollar uygulama yeniden başlatılınca geçerli olur.', 'New hotkeys apply after restarting the app.')}</p>}
          </div>
        )}
      </Panel>

      <Panel label={tr2(lang, 'İzinler', 'Permissions')} bodyClassName="p-3">
        <PermissionsPanel />
      </Panel>

      <Panel label={t('privacy')} bodyClassName="flex flex-col items-start gap-3 p-3">
        <p className="text-xs text-muted">{t('privacyHint')}</p>
        <Button onClick={() => updateSettings({ usage: {}, recents: [] })}>{t('resetUsage')}</Button>
      </Panel>

      {info && (
        <Panel label={tr2(lang, 'Uygulama', 'App')} bodyClassName="flex flex-col gap-2 p-3">
          <Toggle checked={tray} onChange={(v) => { setTray(v); void kvSet('close-to-tray', v); }} label={tr2(lang, 'Pencere kapatılınca sistem tepsisinde çalışmaya devam et', 'Keep running in the tray when the window is closed')} />
          <p className="text-2xs text-faint">{tr2(lang, 'Kapalıyken (varsayılan) pencereyi kapatmak uygulamayı tamamen sonlandırır: yerel sunucu, ağ paylaşımı ve kısayollar durur. Açıkken kısayollar ve ağ paylaşımı tepside çalışmaya devam eder.', 'Off (default): closing the window quits completely — the local server, network sharing and hotkeys stop. On: hotkeys and sharing keep working from the tray.')}</p>
        </Panel>
      )}
      <Panel label={tr2(lang, 'İndirilebilir içerik', 'Downloads')} bodyClassName="p-3">
        <Suspense fallback={null}>
          <DownloadsManager />
        </Suspense>
      </Panel>
      <Panel label={t('network')} bodyClassName="p-3">
        {info ? (
          <LanControls info={info} onChange={setInfo} />
        ) : info === null ? (
          <p className="text-xs text-faint">{t('browserOnly')}</p>
        ) : null}
      </Panel>
      <p className="flex gap-3 font-mono text-2xs text-faint">
        toolbox {info?.version ?? 'dev'} · GPL-3.0
        <Link href="/licenses" className="hover:text-accent">{tr2(lang, 'Lisanslar & atıflar', 'Licences & attribution')}</Link>
      </p>
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-2">
    <span className="text-xs text-muted">{label}</span>
    {children}
  </div>
);

const Shortcut = ({ keys, label }: { keys: string[]; label: string }) => (
  <>
    <dt className="flex gap-0.5">
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
    </dt>
    <dd className="text-muted">{label}</dd>
  </>
);
