import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { settings, updateSettings } from '@/lib/settings';
import { serverInfo, type ServerInfo } from '@/lib/storage';
import { Panel, Segmented } from '@/design/ui';
import { LanControls } from './LanPanel';

export function SettingsPage() {
  const { t, lang } = useI18n();
  const { theme } = settings.use();
  const [info, setInfo] = useState<ServerInfo | null | undefined>(undefined);
  useEffect(() => {
    void serverInfo().then(setInfo);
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
      <Panel label={t('theme')} bodyClassName="p-3">
        <Segmented
          id="theme"
          value={theme}
          onChange={(v) => updateSettings({ theme: v })}
          options={[
            { value: 'dark', label: t('dark') },
            { value: 'light', label: t('light') },
          ]}
        />
      </Panel>
      <Panel label={t('network')} bodyClassName="p-3">
        {info ? (
          <LanControls info={info} onChange={setInfo} />
        ) : info === null ? (
          <p className="text-xs text-faint">{t('browserOnly')}</p>
        ) : null}
      </Panel>
      <p className="font-mono text-2xs text-faint">toolbox {info?.version ?? 'dev'}</p>
    </div>
  );
}
