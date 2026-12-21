import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, DropZone, Empty, Input, Panel, Status, ToolBody, Toolbar, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { countLevels, parseLogs, type Entry, type Level } from './core';

const LEVELS: { level: Level; label: string; color: string; bar: string }[] = [
  { level: 'fatal', label: 'FATAL', color: 'text-err', bar: 'bg-err' },
  { level: 'error', label: 'ERROR', color: 'text-err', bar: 'bg-err' },
  { level: 'warn', label: 'WARN', color: 'text-warn', bar: 'bg-warn' },
  { level: 'info', label: 'INFO', color: 'text-ok', bar: 'bg-ok/60' },
  { level: 'debug', label: 'DEBUG', color: 'text-muted', bar: 'bg-line-strong' },
  { level: 'trace', label: 'TRACE', color: 'text-faint', bar: 'bg-line' },
  { level: 'none', label: '—', color: 'text-faint', bar: 'bg-transparent' },
];
const META = Object.fromEntries(LEVELS.map((l) => [l.level, l])) as Record<Level, (typeof LEVELS)[number]>;
const MAX_ROWS = 3000;

const SAMPLE = `2026-12-20 10:00:01.123 INFO  Sunucu :8080 portunda başladı
2026-12-20 10:00:02.481 DEBUG Önbellek ısıtılıyor (1240 kayıt)
2026-12-20 10:00:05.004 WARN  Yavaş sorgu: 1203 ms, SELECT * FROM siparisler
2026-12-20 10:00:07.910 ERROR İstek işlenemedi: /api/kullanici/42
java.lang.NullPointerException: user was null
    at com.app.UserService.load(UserService.java:42)
    at com.app.Api.handle(Api.java:17)
{"level":"info","time":1798761600,"msg":"ödeme tamamlandı","tutar":249.9,"kullanici":42}
{"level":50,"msg":"kuyruk bağlantısı koptu","retry":3}`;

export default function LogViewer({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, demo] = useSample(SAMPLE);
  const [editing, setEditing] = useState(false);
  const [off, setOff] = useState<Set<Level>>(new Set());
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
  }, [input]);

  const deferred = useDeferredValue(text);
  const entries = useMemo(() => parseLogs(deferred), [deferred]);
  const counts = useMemo(() => countLevels(entries), [entries]);
  const filtered = useMemo(() => {
    let re: RegExp | null = null;
    try {
      re = q ? new RegExp(q, 'i') : null;
    } catch {
      re = null;
    }
    const needle = q.toLowerCase();
    return entries.filter(
      (e) => !off.has(e.level) && (!q || (re ? re.test(e.text) || e.extra.some((x) => re!.test(x)) : e.text.toLowerCase().includes(needle))),
    );
  }, [entries, off, q]);

  const toggleLevel = (l: Level) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      return n;
    });
  const toggleOpen = (n: number) =>
    setOpen((s) => {
      const x = new Set(s);
      if (x.has(n)) x.delete(n);
      else x.add(n);
      return x;
    });
  const filteredText = () => filtered.map((e) => [e.json ? JSON.stringify(e.json) : e.text, ...e.extra].join('\n')).join('\n');

  return (
    <ToolBody>
      <Toolbar>
        {LEVELS.filter((l) => counts[l.level] > 0).map((l) => (
          <button
            key={l.level}
            type="button"
            aria-pressed={!off.has(l.level)}
            onClick={() => toggleLevel(l.level)}
            className={cx(
              'flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-2xs transition-opacity',
              off.has(l.level) ? 'border-line opacity-40' : 'border-line-strong',
            )}
          >
            <span className={cx('size-1.5 rounded-full', l.bar)} />
            <span className={l.color}>{l.label}</span>
            <span className="text-faint">{counts[l.level]}</span>
          </button>
        ))}
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr ? 'Ara (regex olur)' : 'Search (regex ok)'} className="ml-auto w-64 font-mono" />
        <Button variant="ghost" onClick={() => setEditing((x) => !x)}>
          {editing ? (tr ? 'Görüntüle' : 'View') : tr ? 'Düzenle / yapıştır' : 'Edit / paste'}
        </Button>
      </Toolbar>
      {editing ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <Panel label="Log" className="flex-1">
            <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} wrap="off" />
          </Panel>
          <DropZone accept=".log,.txt,.jsonl,.ndjson,.json" onFiles={(f) => void f[0].text().then((t) => (setText(t), setEditing(false)))} className="py-4" hint={tr ? '.log dosyası bırak' : 'Drop a .log file'} />
        </div>
      ) : (
        <Panel className="min-h-0 flex-1" bodyClassName="overflow-auto" actions={<CopyButton text={filteredText} compact />} label={`${filtered.length} / ${entries.length}`}>
          {filtered.length === 0 ? (
            <Empty>{tr ? 'Eşleşen satır yok' : 'No matching lines'}</Empty>
          ) : (
            <div className="font-mono text-xs">
              {filtered.slice(0, MAX_ROWS).map((e) => (
                <Row key={e.n} e={e} open={open.has(e.n)} onToggle={() => toggleOpen(e.n)} />
              ))}
            </div>
          )}
        </Panel>
      )}
      <Status items={[`${entries.length} ${tr ? 'kayıt' : 'entries'}`, filtered.length > MAX_ROWS && `${tr ? 'İlk' : 'First'} ${MAX_ROWS}`, counts.error + counts.fatal > 0 && <span className="text-err">{counts.error + counts.fatal} {tr ? 'hata' : 'errors'}</span>]} />
    </ToolBody>
  );
}

function Row({ e, open, onToggle }: { e: Entry; open: boolean; onToggle: () => void }) {
  const m = META[e.level];
  const expandable = e.extra.length > 0 || !!e.json;
  return (
    <div className="group border-b border-line/60">
      <div className={cx('flex items-start gap-2 py-1 pr-3', expandable && 'cursor-pointer hover:bg-surface-2/50')} onClick={expandable ? onToggle : undefined}>
        <span className={cx('w-0.5 self-stretch', m.bar)} />
        <span className="w-9 shrink-0 text-right text-faint">{e.n}</span>
        {expandable ? <ChevronRight size={12} className={cx('mt-0.5 shrink-0 text-faint transition-transform', open && 'rotate-90')} /> : <span className="w-3 shrink-0" />}
        {e.time && <span className="shrink-0 text-faint">{e.time}</span>}
        <span className={cx('w-11 shrink-0', m.color)}>{m.label}</span>
        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
          {e.json ? e.text : e.text.replace(e.time ?? '', '').replace(/\b(FATAL|ERROR|WARN(ING)?|INFO|DEBUG|TRACE)\b\s*/, '').trim()}
          {e.extra.length > 0 && !open && <span className="ml-2 text-faint">+{e.extra.length}</span>}
        </span>
      </div>
      {open && (
        <div className="mb-1 ml-[4.25rem] mr-3 rounded-md bg-sunken p-2">
          {e.json && <pre className="whitespace-pre-wrap break-words text-muted">{JSON.stringify(e.json, null, 2)}</pre>}
          {e.extra.map((x, i) => (
            <div key={i} className={cx('whitespace-pre-wrap', /Caused by|Exception|Error/.test(x) ? 'text-err' : 'text-muted')}>
              {x}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
