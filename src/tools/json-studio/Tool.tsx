import { memo, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  CodeArea,
  CopyButton,
  cx,
  DownloadButton,
  formatBytes,
  Input,
  Panel,
  Segmented,
  SendTo,
  Split,
  Status,
  Toggle,
  ToolBody,
  Toolbar,
  useTimed,
  useSample,
} from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { parseJson, queryPath, sortKeysDeep, stats } from './core';

const SAMPLE = '{"name":"toolbox","version":1,"tags":["offline","fast"],"author":{"tr":true,"tools":50}}';

export default function JsonStudio({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const [text, setText, demo] = useSample(SAMPLE);
  const [indent, setIndent] = useState<'2' | '4' | 'tab' | 'min'>('2');
  const [sort, setSort] = useState(false);
  const [view, setView] = useState<'text' | 'tree'>('text');
  const [path, setPath] = useState('');

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
  }, [input]);

  const { value: res, ms } = useTimed(() => parseJson(text), [text]);

  let shown: unknown = res.ok ? (sort ? sortKeysDeep(res.value) : res.value) : undefined;
  let pathError: string | null = null;
  if (res.ok && path.trim()) {
    try {
      const r = queryPath(shown, path);
      shown = r.length === 1 ? r[0] : r;
    } catch (e) {
      pathError = (e as Error).message;
    }
  }
  const out = res.ok
    ? JSON.stringify(shown, null, indent === 'min' ? undefined : indent === 'tab' ? '\t' : +indent) ?? ''
    : '';
  const st = res.ok ? stats(res.value) : null;

  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="json-indent"
          value={indent}
          onChange={setIndent}
          options={[
            { value: '2', label: '2' },
            { value: '4', label: '4' },
            { value: 'tab', label: 'Tab' },
            { value: 'min', label: lang === 'tr' ? 'Sıkıştır' : 'Minify' },
          ]}
        />
        <Toggle checked={sort} onChange={setSort} label={lang === 'tr' ? 'Anahtarları sırala' : 'Sort keys'} />
        <Input
          value={path}
          onChange={(e) => setPath(e.target.value)}
          placeholder="$.store.book[*].title"
          className={cx('ml-auto w-64 font-mono', pathError && 'border-err')}
        />
      </Toolbar>
      <Split>
        <Panel label={t('input')} actions={<CopyButton text={text} compact />}>
          <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} placeholder='{"paste": "json"}' />
        </Panel>
        <Panel
          label={
            <Segmented
              id="json-view"
              value={view}
              onChange={setView}
              options={[
                { value: 'text', label: t('output') },
                { value: 'tree', label: lang === 'tr' ? 'Ağaç' : 'Tree' },
              ]}
            />
          }
          actions={
            <>
              <CopyButton text={out} compact />
              <DownloadButton data={() => out} filename="data.json" type="application/json" />
              <SendTo payload={() => (res.ok ? { type: 'json', text: out } : null)} />
            </>
          }
        >
          {!res.ok ? (
            <div className="p-3 font-mono text-xs text-err">
              {res.line ? `${res.line}:${res.col}  ` : ''}
              {res.error}
            </div>
          ) : view === 'text' ? (
            <CodeArea readOnly value={out} />
          ) : (
            <div className="h-full overflow-auto p-3 font-mono text-[12.5px]">
              <TreeNode k={null} v={shown} depth={0} />
            </div>
          )}
        </Panel>
      </Split>
      <Status
        tone={res.ok ? (pathError ? 'warn' : 'ok') : 'err'}
        items={[
          res.ok ? `✓ ${t('valid')}` : `✕ ${t('invalid')}`,
          pathError,
          formatBytes(new Blob([text]).size),
          st && `${st.keys} keys · depth ${st.depth}`,
          `${ms.toFixed(1)} ms`,
        ]}
      />
    </ToolBody>
  );
}

const TreeNode = memo(function TreeNode({ k, v, depth }: { k: string | null; v: unknown; depth: number }) {
  const [open, setOpen] = useState(depth < 2);
  const isObj = v !== null && typeof v === 'object';
  const label = k !== null && <span className="text-muted">{k}: </span>;
  if (!isObj) {
    return (
      <div className="pl-4 leading-6">
        {label}
        <Scalar v={v} />
      </div>
    );
  }
  const entries = Object.entries(v as object);
  const arr = Array.isArray(v);
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} className="flex items-center leading-6 hover:text-fg">
        <ChevronRight size={12} className={cx('mr-1 text-faint transition-transform', open && 'rotate-90')} />
        {label}
        <span className="text-faint">
          {arr ? `[${entries.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {open && (
        <div className="ml-[5px] border-l border-line pl-2">
          {entries.map(([ck, cv]) => (
            <TreeNode key={ck} k={ck} v={cv} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
});

function Scalar({ v }: { v: unknown }) {
  if (typeof v === 'string') return <span className="text-ok">"{v}"</span>;
  if (typeof v === 'number') return <span className="text-accent">{v}</span>;
  if (typeof v === 'boolean') return <span className="text-warn">{String(v)}</span>;
  return <span className="text-faint">null</span>;
}
