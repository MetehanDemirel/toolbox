import { useMemo, useState } from 'react';
import { Dices } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, DownloadButton, Field, IconButton, Input, NumField, Panel, Segmented, SendTo, Status, ToolBody, Toolbar, useTimed } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { FIELDS, generateRows, placeholder, serialize, type FieldId, type OutFormat } from './core';

const newSeed = () => Math.floor(Math.random() * 1e9);

export default function FakeData({ section }: ToolProps) {
  return section === 'lorem' ? <Lorem /> : <Records />;
}

function Records() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [fields, setFields] = useState<FieldId[]>(['id', 'fullName', 'email', 'phone', 'tckn', 'city', 'iban']);
  const [count, setCount] = useState(25);
  const [fmt, setFmt] = useState<OutFormat>('json');
  const [locale, setLocale] = useState<'tr' | 'en'>('tr');
  const [seed, setSeed] = useState(2027);
  const [table, setTable] = useState('kisiler');

  const n = Number.isFinite(count) ? Math.max(1, Math.min(10000, Math.round(count))) : 1;
  const { value: out, ms } = useTimed(() => serialize(generateRows(fields, n, { seed, locale }), fmt, table || 't'), [fields, n, seed, locale, fmt, table]);

  const toggle = (id: FieldId) => setFields((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const ext = fmt === 'ndjson' ? 'ndjson' : fmt;

  return (
    <ToolBody>
      <div className="flex flex-wrap gap-1.5">
        {FIELDS.map((d) => {
          const on = fields.includes(d.id);
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(d.id)}
              className={cx(
                'h-7 rounded-md border px-2.5 text-xs transition-colors',
                on ? 'border-accent/40 bg-accent-soft text-fg' : 'border-line text-faint hover:text-muted',
              )}
            >
              {on && <span className="mr-1 font-mono text-2xs text-accent">{fields.indexOf(d.id) + 1}</span>}
              {d.name[lang]}
            </button>
          );
        })}
      </div>
      <Toolbar>
        <NumField lang={lang} value={count} onChange={setCount} className="w-24" suffix={tr ? 'satır' : 'rows'} />
        <Segmented
          id="fd-fmt"
          value={fmt}
          onChange={setFmt}
          options={[
            { value: 'json', label: 'JSON' },
            { value: 'csv', label: 'CSV' },
            { value: 'sql', label: 'SQL' },
            { value: 'ndjson', label: 'NDJSON' },
          ]}
        />
        {fmt === 'sql' && <Input value={table} onChange={(e) => setTable(e.target.value)} className="w-32 font-mono" aria-label="table" />}
        <Segmented
          id="fd-locale"
          value={locale}
          onChange={setLocale}
          options={[
            { value: 'tr', label: tr ? 'Türkçe isimler' : 'Turkish names' },
            { value: 'en', label: tr ? 'İngilizce isimler' : 'English names' },
          ]}
        />
        <div className="ml-auto flex items-center gap-1">
          <Field label="seed">
            <Input value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} className="w-28 font-mono" />
          </Field>
          <IconButton label={tr ? 'Yeni veri' : 'New data'} onClick={() => setSeed(newSeed())} className="mt-4">
            <Dices size={15} />
          </IconButton>
        </div>
      </Toolbar>
      <Panel
        label={tr ? 'Çıktı' : 'Output'}
        className="min-h-0 flex-1"
        actions={
          <>
            <CopyButton text={out} compact />
            <DownloadButton data={() => out} filename={`${table || 'data'}.${ext}`} />
            <SendTo payload={() => ({ type: fmt === 'json' ? 'json' : fmt === 'csv' ? 'table' : 'text', text: out })} />
          </>
        }
      >
        <CodeArea readOnly value={out.length > 400_000 ? `${out.slice(0, 400_000)}\n…` : out} wrap="off" />
      </Panel>
      <Status
        items={[
          `${n.toLocaleString(lang)} ${tr ? 'kayıt' : 'records'}`,
          `${fields.length} ${tr ? 'alan' : 'fields'}`,
          `${ms.toFixed(0)} ms`,
          tr ? 'TCKN, IBAN ve kart numaraları sağlamayı geçer ama gerçek değildir' : 'IDs, IBANs and cards pass checksums but are not real',
        ]}
      />
    </ToolBody>
  );
}

function Lorem() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [kind, setKind] = useState<'tr' | 'lorem'>('tr');
  const [paras, setParas] = useState(3);
  const [seed, setSeed] = useState(1);
  const text = useMemo(() => placeholder(kind, Math.max(1, Math.min(50, paras || 1)), seed), [kind, paras, seed]);
  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="lorem-kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'tr', label: tr ? 'Türkçe dolgu' : 'Turkish filler' },
            { value: 'lorem', label: 'Lorem ipsum' },
          ]}
        />
        <NumField lang={lang} value={paras} onChange={setParas} className="w-24" suffix={tr ? 'paragraf' : 'paras'} />
        <Button onClick={() => setSeed(newSeed())}>
          <Dices size={13} /> {tr ? 'Yenile' : 'Regenerate'}
        </Button>
        <div className="ml-auto flex">
          <CopyButton text={text} />
          <SendTo payload={() => ({ type: 'text', text })} />
        </div>
      </Toolbar>
      <Panel className="flex-1" bodyClassName="overflow-auto p-4">
        <div className="md-prose whitespace-pre-wrap">{text}</div>
      </Panel>
      <Status items={[`${text.split(/\s+/).length} ${tr ? 'kelime' : 'words'}`, `${text.length} ${tr ? 'karakter' : 'chars'}`]} />
    </ToolBody>
  );
}
