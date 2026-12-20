import { useEffect, useState } from 'react';
import { ArrowRight, Repeat } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  CodeArea,
  CopyButton,
  DownloadButton,
  IconButton,
  Panel,
  Segmented,
  SendTo,
  Split,
  Status,
  ToolBody,
  Toolbar,
  useTimed,
} from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { convert, sniff, type Format } from './core';

const formats: { value: Format | 'auto'; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'csv', label: 'CSV' },
  { value: 'tsv', label: 'TSV' },
  { value: 'json', label: 'JSON' },
  { value: 'yaml', label: 'YAML' },
  { value: 'xml', label: 'XML' },
];

const ext: Record<Format, string> = { csv: 'csv', tsv: 'tsv', json: 'json', yaml: 'yaml', xml: 'xml' };

export default function DataConverter({ input }: ToolProps) {
  const { t } = useI18n();
  const [text, setText] = useState('name,city,score\nAyşe,İzmir,92\nMehmet,Ankara,85\nZeynep,İstanbul,97');
  const [from, setFrom] = useState<Format | 'auto'>('auto');
  const [to, setTo] = useState<Format>('json');

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
    if (input?.type === 'json' || input?.type === 'table') setTo(input.type === 'json' ? 'csv' : 'json');
  }, [input]);

  const src: Format = from === 'auto' ? sniff(text) : from;
  const { value, ms } = useTimed(() => {
    try {
      return { ok: true as const, out: text.trim() ? convert(text, src, to) : '' };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [text, src, to]);

  const out = value.ok ? value.out : '';

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="dc-from" value={from} onChange={setFrom} options={formats} />
        {from === 'auto' && <span className="font-mono text-2xs text-faint">= {src.toUpperCase()}</span>}
        <ArrowRight size={14} className="text-faint" />
        <Segmented id="dc-to" value={to} onChange={setTo} options={formats.filter((f) => f.value !== 'auto') as { value: Format; label: string }[]} />
        <IconButton
          label="Swap"
          onClick={() => {
            if (!value.ok) return;
            setText(out);
            setFrom(to);
            setTo(src);
          }}
        >
          <Repeat size={14} />
        </IconButton>
      </Toolbar>
      <Split>
        <Panel label={`${t('input')} · ${src.toUpperCase()}`}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} />
        </Panel>
        <Panel
          label={`${t('output')} · ${to.toUpperCase()}`}
          actions={
            <>
              <CopyButton text={out} compact />
              <DownloadButton data={() => out} filename={`data.${ext[to]}`} />
              <SendTo
                payload={() => (value.ok ? { type: to === 'json' ? 'json' : to === 'csv' || to === 'tsv' ? 'table' : 'text', text: out } : null)}
              />
            </>
          }
        >
          {value.ok ? <CodeArea readOnly value={out} /> : <div className="p-3 font-mono text-xs text-err">{value.error}</div>}
        </Panel>
      </Split>
      <Status tone={value.ok ? 'ok' : 'err'} items={[value.ok ? `✓ ${src} → ${to}` : `✕ ${t('invalid')}`, `${ms.toFixed(1)} ms`]} />
    </ToolBody>
  );
}
