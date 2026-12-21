import { useEffect, useState } from 'react';
import { Check, PlugZap, TriangleAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { listModels, PRESETS, provider, saveProvider, testProvider, type ProviderSettings } from '@/lib/llm';
import { Button, Field, Input, Select } from '@/design/ui';

/** Settings › AI: connect your own Claude/OpenAI-compatible key or a local model server. */
export function AiSettings() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const saved = provider.use();
  const [p, setP] = useState<ProviderSettings>({ kind: '', base_url: '', api_key: '', model: '' });
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | 'busy' | null>(null);
  useEffect(() => {
    if (saved) setP(saved);
  }, [saved]);
  const preset = PRESETS.find((x) => x.id === p.preset);

  const save = async () => {
    await saveProvider(p);
    setStatus('busy');
    setStatus(await testProvider());
    setModels(await listModels());
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-2xs text-faint">
        {tr
          ? 'İsteğe bağlı. Bağlanınca AI Asistan ve “AI ile” düğmeleri çalışır. Yerel sunucular (Ollama, LM Studio) tamamen çevrimdışıdır; bulut API’leri metni sağlayıcıya gönderir. Anahtar yalnızca bu bilgisayarda saklanır.'
          : 'Optional. Once connected, AI Assistant and “with AI” buttons work. Local servers (Ollama, LM Studio) stay fully offline; cloud APIs send the text to that provider. The key is stored only on this PC.'}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label={tr ? 'Sağlayıcı' : 'Provider'}>
          <Select
            value={p.preset ?? ''}
            onChange={(id) => {
              const pr = PRESETS.find((x) => x.id === id);
              if (!pr) return setP({ kind: '', base_url: '', api_key: '', model: '' });
              setP({ kind: pr.kind, base_url: pr.base_url, model: pr.model, api_key: p.kind === pr.kind ? p.api_key : '', preset: pr.id });
            }}
            options={[{ value: '', label: tr ? 'Kapalı' : 'Off' }, ...PRESETS.map((x) => ({ value: x.id, label: x.label }))]}
          />
        </Field>
        <Field label={tr ? 'Model' : 'Model'}>
          <Input list="ai-models" value={p.model} onChange={(e) => setP({ ...p, model: e.target.value })} placeholder={preset?.model || 'model id'} disabled={!p.kind} />
          <datalist id="ai-models">
            {models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Field>
        <Field label={tr ? 'Adres' : 'Endpoint'}>
          <Input value={p.base_url} onChange={(e) => setP({ ...p, base_url: e.target.value })} disabled={!p.kind} />
        </Field>
        <Field label={tr ? 'API anahtarı' : 'API key'}>
          <Input type="password" autoComplete="off" value={p.api_key} onChange={(e) => setP({ ...p, api_key: e.target.value })} placeholder={preset && !preset.needsKey ? (tr ? 'gerekmez' : 'not needed') : 'sk-…'} disabled={!p.kind} />
        </Field>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="accent" onClick={() => void save()} disabled={status === 'busy'}>
          <PlugZap size={13} /> {p.kind ? (tr ? 'Kaydet ve dene' : 'Save & test') : tr ? 'Kaydet' : 'Save'}
        </Button>
        {status === 'busy' && <span className="text-2xs text-muted">{tr ? 'Deneniyor…' : 'Testing…'}</span>}
        {status && status !== 'busy' && (
          <span className={`flex min-w-0 items-center gap-1 text-2xs ${status.ok ? 'text-accent' : 'text-err'}`}>
            {status.ok ? <Check size={12} /> : <TriangleAlert size={12} />}
            <span className="truncate">{status.text}</span>
          </span>
        )}
      </div>
    </div>
  );
}
