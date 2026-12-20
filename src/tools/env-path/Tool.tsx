import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { cx, Input, KVList, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { nget } from '@/lib/native';
import type { ToolProps } from '@/lib/types';

interface Env { vars: { key: string; value: string }[]; path: { path: string; exists: boolean; duplicate: boolean }[] }

export default function EnvPath(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { data, error } = useNative(() => nget<Env>('env'), []);
  const [tab, setTab] = useState<'path' | 'vars'>('path');
  const [q, setQ] = useState('');
  const bad = data?.path.filter((p) => !p.exists || p.duplicate).length ?? 0;
  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="etab" value={tab} onChange={setTab} options={[{ value: 'path', label: `PATH (${data?.path.length ?? 0})` }, { value: 'vars', label: tr ? `Değişkenler (${data?.vars.length ?? 0})` : `Variables (${data?.vars.length ?? 0})` }]} />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Ara' : 'Filter'} className="w-56" />
        {tab === 'path' && data && <Status tone={bad ? 'warn' : 'ok'} items={[bad ? (tr ? `${bad} sorunlu giriş (yok / tekrar)` : `${bad} problem entries (missing / duplicate)`) : tr ? 'PATH temiz' : 'PATH looks clean']} />}
      </Toolbar>
      <NativeErrorBox error={error} />
      <p className="text-2xs text-faint">{tr ? 'Salt okunur görünüm: toolbox’ın gördüğü ortam. Düzenlemek için Windows “Ortam Değişkenleri” penceresini kullanın.' : 'Read-only view of the environment toolbox sees. Edit through Windows “Environment Variables”.'}</p>
      {data && tab === 'path' && (
        <Panel bodyClassName="divide-y divide-line overflow-auto">
          {data.path.filter((p) => !q || p.path.toLowerCase().includes(q.toLowerCase())).map((p, i) => (
            <div key={i} className={cx('flex items-center gap-2 px-3 py-1.5 font-mono text-xs', !p.exists && 'text-err', p.duplicate && 'text-warn')}>
              <span className="w-6 text-2xs text-faint">{i + 1}</span>
              <span className="flex-1 truncate">{p.path}</span>
              {!p.exists && <span className="text-2xs">{tr ? 'klasör yok' : 'missing'}</span>}
              {p.duplicate && <span className="text-2xs">{tr ? 'tekrar' : 'duplicate'}</span>}
            </div>
          ))}
        </Panel>
      )}
      {data && tab === 'vars' && (
        <Panel bodyClassName="overflow-auto">
          <KVList rows={data.vars.filter((v) => !q || (v.key + v.value).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.key.localeCompare(b.key)).map((v) => [v.key, v.value, v.value])} />
        </Panel>
      )}
    </ToolBody>
  );
}
