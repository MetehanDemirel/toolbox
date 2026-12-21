import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, DownloadButton, Input, Panel, Segmented, Split, Status, ToolBody, Toolbar, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { generate, typeName, type Target } from './core';

const SAMPLE = `{
  "id": 1042,
  "name": "Ayşe Yılmaz",
  "email": "ayse@ornek.com",
  "createdAt": "2026-12-20T09:30:00Z",
  "premium": true,
  "address": { "city": "İzmir", "zip": "35000" },
  "orders": [
    { "id": "a1", "total": 249.9, "items": 3 },
    { "id": "a2", "total": 80, "items": 1, "coupon": "YENIYIL" }
  ]
}`;

const targets: { value: Target; label: string; ext: string }[] = [
  { value: 'ts', label: 'TypeScript', ext: 'ts' },
  { value: 'zod', label: 'Zod', ext: 'ts' },
  { value: 'go', label: 'Go', ext: 'go' },
  { value: 'rust', label: 'Rust', ext: 'rs' },
  { value: 'csharp', label: 'C#', ext: 'cs' },
  { value: 'python', label: 'Python', ext: 'py' },
  { value: 'schema', label: 'JSON Schema', ext: 'schema.json' },
];

export default function JsonTypes({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const [text, setText, demo] = useSample(SAMPLE);
  const [target, setTarget] = useState<Target>('ts');
  const [root, setRoot] = useState('User');

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
  }, [input]);

  const deferred = useDeferredValue(text);
  const res = useMemo(() => {
    try {
      return { ok: true as const, out: generate(JSON.parse(deferred), target, typeName(root || 'Root')) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [deferred, target, root]);
  const ext = targets.find((x) => x.value === target)!.ext;

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="jt-target" value={target} onChange={setTarget} options={targets} />
        <Input value={root} onChange={(e) => setRoot(e.target.value)} className="w-36 font-mono" placeholder="Root" aria-label={lang === 'tr' ? 'Kök tip adı' : 'Root type name'} />
      </Toolbar>
      <Split>
        <Panel label={`${t('input')} · JSON`}>
          <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} />
        </Panel>
        <Panel
          label={targets.find((x) => x.value === target)!.label}
          actions={
            res.ok && (
              <>
                <CopyButton text={res.out} compact />
                <DownloadButton data={() => res.out} filename={`${typeName(root || 'Root').toLowerCase()}.${ext}`} />
              </>
            )
          }
        >
          {res.ok ? <CodeArea readOnly value={res.out} wrap="off" /> : <div className="p-3 font-mono text-xs text-err">{res.error}</div>}
        </Panel>
      </Split>
      <Status
        tone={res.ok ? 'ok' : 'err'}
        items={[
          res.ok ? `✓ ${(res.out.match(/\n/g)?.length ?? 0) + 1} ${lang === 'tr' ? 'satır' : 'lines'}` : `✕ ${t('invalid')} JSON`,
          lang === 'tr' ? 'Bazı nesnelerde olmayan alanlar isteğe bağlı (optional) işaretlenir' : 'Fields missing from some objects are marked optional',
        ]}
      />
    </ToolBody>
  );
}
