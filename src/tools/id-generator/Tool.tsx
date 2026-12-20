import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, DownloadButton, Field, Input, KVList, NumField, Panel, Segmented, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { hexId, inspectId, NANO_ALPHABET, nanoid, ulid, uuidV4, uuidV7 } from './core';

type Kind = 'v4' | 'v7' | 'ulid' | 'nano' | 'hex';

export default function IdGenerator({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [kind, setKind] = useState<Kind>('v7');
  const [count, setCount] = useState(10);
  const [upper, setUpper] = useState(false);
  const [dashes, setDashes] = useState(true);
  const [size, setSize] = useState(21);
  const [alphabet, setAlphabet] = useState(NANO_ALPHABET);
  const [nonce, setNonce] = useState(0);
  const [probe, setProbe] = useState('');

  useEffect(() => {
    if (input?.text) setProbe(input.text.trim());
  }, [input]);

  const ids = useMemo(() => {
    const n = Math.max(1, Math.min(10000, Math.round(count) || 1));
    const gen = (): string => {
      switch (kind) {
        case 'v4':
          return uuidV4();
        case 'v7':
          return uuidV7();
        case 'ulid':
          return ulid();
        case 'nano':
          return nanoid(Math.max(2, Math.min(128, Math.round(size) || 21)), alphabet);
        case 'hex':
          return hexId(Math.max(4, Math.min(64, Math.round(size / 2) || 16)));
      }
    };
    return Array.from({ length: n }, () => {
      let id = gen();
      if ((kind === 'v4' || kind === 'v7') && !dashes) id = id.replace(/-/g, '');
      return upper ? id.toUpperCase() : id;
    });
    // nonce forces regeneration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, count, upper, dashes, size, alphabet, nonce]);
  const out = ids.join('\n');
  const info = probe ? inspectId(probe) : null;
  const fmtDate = (d: Date) => d.toLocaleString(tr ? 'tr-TR' : 'en-GB') + ` · ${d.toISOString()}`;

  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="id-kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'v7', label: 'UUID v7' },
            { value: 'v4', label: 'UUID v4' },
            { value: 'ulid', label: 'ULID' },
            { value: 'nano', label: 'NanoID' },
            { value: 'hex', label: 'Hex' },
          ]}
        />
        <NumField lang={lang} value={count} onChange={setCount} className="w-24" suffix={tr ? 'adet' : 'pcs'} />
        {(kind === 'nano' || kind === 'hex') && <NumField lang={lang} value={size} onChange={setSize} className="w-24" suffix={tr ? 'uzunluk' : 'len'} />}
        <Toggle checked={upper} onChange={setUpper} label={tr ? 'Büyük harf' : 'Uppercase'} />
        {(kind === 'v4' || kind === 'v7') && <Toggle checked={dashes} onChange={setDashes} label={tr ? 'Tireler' : 'Dashes'} />}
        <Button variant="accent" className="ml-auto" onClick={() => setNonce((n) => n + 1)}>
          <RefreshCw size={13} /> {tr ? 'Yeniden üret' : 'Regenerate'}
        </Button>
      </Toolbar>
      {kind === 'nano' && (
        <Field label={tr ? 'Alfabe' : 'Alphabet'}>
          <Input value={alphabet} onChange={(e) => setAlphabet([...new Set(e.target.value)].join(''))} className="font-mono" />
        </Field>
      )}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_360px]">
        <Panel
          label={`${ids.length} ID`}
          actions={
            <>
              <CopyButton text={out} compact />
              <DownloadButton data={() => out} filename={`ids-${kind}.txt`} />
              <SendTo payload={() => ({ type: 'text', text: out })} />
            </>
          }
        >
          <CodeArea readOnly value={out} wrap="off" />
        </Panel>
        <Panel label={tr ? 'ID çözümle' : 'Inspect an ID'} bodyClassName="flex flex-col gap-2 p-3">
          <Input value={probe} onChange={(e) => setProbe(e.target.value)} placeholder="018f… / 01J…" className="font-mono" />
          {info?.kind === 'uuid' && (
            <KVList
              className="-mx-3"
              rows={[
                [tr ? 'Tür' : 'Type', `UUID v${info.version}`],
                ['Variant', info.variant],
                ...(info.time ? [[tr ? 'Oluşturma' : 'Created', fmtDate(info.time)] as [string, string]] : []),
              ]}
            />
          )}
          {info?.kind === 'ulid' && <KVList className="-mx-3" rows={[[tr ? 'Tür' : 'Type', 'ULID'], [tr ? 'Oluşturma' : 'Created', fmtDate(info.time)]]} />}
          {probe && !info && <p className="text-xs text-faint">{tr ? 'UUID veya ULID değil.' : 'Not a UUID or ULID.'}</p>}
          <p className="mt-auto text-2xs leading-relaxed text-faint">
            {tr
              ? 'UUID v7 ve ULID içinde oluşturulma zamanı vardır; veritabanında sıralanabilir. v4 tamamen rastgeledir.'
              : 'UUID v7 and ULID embed their creation time and sort in databases. v4 is fully random.'}
          </p>
        </Panel>
      </div>
      <Status items={[tr ? 'crypto.getRandomValues ile üretilir' : 'Generated with crypto.getRandomValues']} />
    </ToolBody>
  );
}
