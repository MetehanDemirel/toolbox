import { useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleX, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, DropZone, formatBytes, Input, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { ALGOS, compare, hashBytes, hashFile, type Algo } from './core';

export default function HashChecksum({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [text, setText] = useState('Merhaba dünya');
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<Partial<Record<Algo, string>>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [ms, setMs] = useState(0);
  const [expected, setExpected] = useState('');
  const [upper, setUpper] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (input?.files?.[0]) {
      setMode('file');
      setFile(input.files[0]);
    } else if (input?.text) {
      const t = input.text.trim();
      if (/^[0-9a-f]{32,128}$/i.test(t)) setExpected(t);
      else {
        setMode('text');
        setText(input.text);
      }
    }
  }, [input]);

  useEffect(() => {
    if (mode !== 'text') return;
    let alive = true;
    const t0 = performance.now();
    void hashBytes(new TextEncoder().encode(text), ALGOS.map((a) => a.id)).then((r) => {
      if (!alive) return;
      setResults(r);
      setMs(performance.now() - t0);
    });
    return () => {
      alive = false;
    };
  }, [text, mode]);

  useEffect(() => {
    if (mode !== 'file' || !file) return;
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setResults({});
    setProgress(0);
    const t0 = performance.now();
    hashFile(file, ALGOS.map((a) => a.id), setProgress, ctl.signal)
      .then((r) => {
        setResults(r);
        setMs(performance.now() - t0);
        setProgress(null);
      })
      .catch(() => setProgress(null));
    return () => ctl.abort();
  }, [file, mode]);

  const match = expected ? compare(expected, results) : null;
  const shown = (h?: string) => (h ? (upper ? h.toUpperCase() : h) : '…');

  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="hash-mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setResults({});
          }}
          options={[
            { value: 'text', label: tr ? 'Metin' : 'Text' },
            { value: 'file', label: tr ? 'Dosya' : 'File' },
          ]}
        />
        <Button variant="ghost" onClick={() => setUpper((u) => !u)}>
          {upper ? 'ABC' : 'abc'}
        </Button>
      </Toolbar>
      {mode === 'text' ? (
        <Panel label={tr ? 'Metin (UTF-8)' : 'Text (UTF-8)'} className="shrink-0">
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="min-h-24" rows={4} />
        </Panel>
      ) : file ? (
        <div className="flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{file.name}</div>
            <div className="font-mono text-2xs text-faint">{formatBytes(file.size)}</div>
          </div>
          {progress !== null && (
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-[width]" style={{ width: `${progress * 100}%` }} />
            </div>
          )}
          <Button variant="ghost" onClick={() => setFile(null)}>
            <X size={13} />
          </Button>
        </div>
      ) : (
        <DropZone onFiles={(f) => setFile(f[0])} className="py-10" hint={tr ? 'Özetini almak istediğin dosyayı bırak (boyut sınırı yok)' : 'Drop a file to hash (any size)'} />
      )}
      <Panel label={tr ? 'Özetler' : 'Digests'}>
        <div className="divide-y divide-line">
          {ALGOS.map((a) => (
            <div key={a.id} className={cx('group flex items-center gap-3 px-3 py-1.5', match === a.id && 'bg-ok/10')}>
              <span className="w-24 shrink-0 text-xs text-muted">
                {a.label}
                {a.weak && <span className="ml-1 text-2xs text-faint">{tr ? '(zayıf)' : '(weak)'}</span>}
              </span>
              <code className="min-w-0 flex-1 break-all font-mono text-xs">{shown(results[a.id])}</code>
              {match === a.id && <CircleCheck size={15} className="shrink-0 text-ok" />}
              <span className="opacity-0 group-hover:opacity-100">
                <CopyButton text={shown(results[a.id])} compact />
              </span>
            </div>
          ))}
        </div>
      </Panel>
      <div className="flex items-center gap-2">
        <Input
          value={expected}
          onChange={(e) => setExpected(e.target.value)}
          placeholder={tr ? 'Beklenen özeti yapıştır (sitede yazan SHA-256 vb.)' : 'Paste the expected digest (e.g. the SHA-256 from the website)'}
          className={cx('flex-1 font-mono', expected && (match ? 'border-ok' : 'border-err'))}
        />
        {expected &&
          (match ? (
            <span className="flex items-center gap-1 text-xs text-ok">
              <CircleCheck size={14} /> {tr ? 'Eşleşti' : 'Match'} · {ALGOS.find((a) => a.id === match)!.label}
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xs text-err">
              <CircleX size={14} /> {tr ? 'Eşleşmedi' : 'No match'}
            </span>
          ))}
      </div>
      <Status items={[`${ms.toFixed(0)} ms`, file && mode === 'file' && `${(file.size / 1024 / 1024 / Math.max(ms / 1000, 0.001)).toFixed(0)} MB/s`]} />
    </ToolBody>
  );
}
