import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, cx, Empty, Input, Panel, SendTo, Status, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { explain, PRESETS, runRegex } from './core';

const FLAGS: { f: string; tr: string; en: string }[] = [
  { f: 'g', tr: 'tümü', en: 'global' },
  { f: 'i', tr: 'harf duyarsız', en: 'ignore case' },
  { f: 'm', tr: 'çok satır', en: 'multiline' },
  { f: 's', tr: '. satır sonunu da kapsar', en: 'dotall' },
  { f: 'u', tr: 'unicode', en: 'unicode' },
];

const GROUP_COLORS = ['bg-accent/25', 'bg-ok/25', 'bg-warn/25', 'bg-err/20'];

export default function RegexLab({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [pattern, setPattern] = useState(PRESETS[5].pattern);
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState(PRESETS[5].sample + '\nGeçersiz: 45.13.2026');
  const [replace, setReplace] = useState('$<yil>-$<ay>-$<gun>');
  const [sel, setSel] = useState(0);
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = input?.text?.trim();
    if (!t) return;
    const lit = /^\/(.+)\/([dgimsuyv]*)$/.exec(t);
    if (lit) {
      setPattern(lit[1]);
      setFlags(lit[2] || 'g');
    } else if (t.length < 200 && !t.includes('\n')) setPattern(t);
    else setText(input!.text!);
  }, [input]);

  const dText = useDeferredValue(text);
  const { matches, error } = useMemo(() => runRegex(pattern, flags, dText), [pattern, flags, dText]);
  const tokens = useMemo(() => (error ? [] : explain(pattern)), [pattern, error]);
  const replaced = useMemo(() => {
    if (error || !pattern) return '';
    try {
      return dText.replace(new RegExp(pattern, flags), replace);
    } catch {
      return '';
    }
  }, [dText, pattern, flags, replace, error]);

  // build highlighted segments
  const segments: { s: string; m?: number }[] = [];
  let last = 0;
  matches.forEach((m, i) => {
    if (m.index > last) segments.push({ s: dText.slice(last, m.index) });
    segments.push({ s: m.text || '∅', m: i });
    last = m.end;
  });
  segments.push({ s: dText.slice(last) });
  const current = matches[Math.min(sel, matches.length - 1)];

  return (
    <ToolBody>
      <div className="flex flex-wrap items-center gap-2">
        <div className={cx('flex h-10 min-w-80 flex-1 items-center rounded-md border bg-sunken font-mono text-sm', error ? 'border-err' : 'border-line focus-within:border-accent')}>
          <span className="pl-3 text-faint">/</span>
          <input
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            spellCheck={false}
            className="h-full flex-1 bg-transparent px-1 outline-none"
            aria-label="pattern"
          />
          <span className="pr-3 text-faint">/{flags}</span>
        </div>
        <div className="flex gap-1">
          {FLAGS.map(({ f, tr: t, en }) => (
            <button
              key={f}
              type="button"
              title={tr ? t : en}
              aria-pressed={flags.includes(f)}
              onClick={() => setFlags((s) => (s.includes(f) ? s.replace(f, '') : s + f))}
              className={cx(
                'size-8 rounded-md border font-mono text-xs transition-colors',
                flags.includes(f) ? 'border-accent/50 bg-accent-soft text-accent' : 'border-line text-faint hover:text-fg',
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPattern(p.pattern);
              setFlags(p.flags);
              setText(p.sample);
              setReplace('');
            }}
            className="h-6 rounded-sm px-2 text-2xs text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            {p.name[lang]}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_340px]">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel label={tr ? 'Test metni' : 'Test string'} className="min-h-40 flex-1">
            <div className="relative h-full">
              {/* highlight layer under a transparent textarea keeps editing native */}
              <div ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words p-3 font-mono text-[12.5px] leading-relaxed text-transparent">
                {segments.map((seg, i) =>
                  seg.m === undefined ? (
                    <span key={i}>{seg.s}</span>
                  ) : (
                    <mark key={i} className={cx('rounded-[2px] text-transparent', seg.m === sel ? 'bg-accent/45' : 'bg-accent/20')}>
                      {seg.s}
                    </mark>
                  ),
                )}
              </div>
              <CodeArea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onScroll={(e) => overlay.current && (overlay.current.scrollTop = e.currentTarget.scrollTop)}
                className="relative"
              />
            </div>
          </Panel>
          <Panel
            label={tr ? 'Değiştir' : 'Replace'}
            actions={
              <>
                <CopyButton text={replaced} compact />
                <SendTo payload={() => ({ type: 'text', text: replaced })} />
              </>
            }
            className="shrink-0"
            bodyClassName="flex flex-col gap-2 p-3"
          >
            <Input value={replace} onChange={(e) => setReplace(e.target.value)} placeholder="$1, $<ad>, $&" className="font-mono" />
            <div className="max-h-28 overflow-auto whitespace-pre-wrap break-words rounded-md bg-sunken p-2 font-mono text-xs">{replaced || '—'}</div>
          </Panel>
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Panel label={`${tr ? 'Eşleşmeler' : 'Matches'} · ${matches.length}`} className="min-h-0 flex-1" bodyClassName="overflow-auto">
            {matches.length === 0 ? (
              <Empty>{error ? error : tr ? 'Eşleşme yok' : 'No matches'}</Empty>
            ) : (
              matches.map((m, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSel(i)}
                  className={cx('block w-full border-b border-line px-3 py-2 text-left font-mono text-xs', i === sel ? 'bg-surface-2' : 'hover:bg-surface-2/50')}
                >
                  <div className="flex justify-between">
                    <span className="truncate text-fg">{m.text || '∅'}</span>
                    <span className="text-faint">
                      {m.index}–{m.end}
                    </span>
                  </div>
                  {i === sel && current && current.groups.length > 0 && (
                    <div className="mt-1.5 flex flex-col gap-0.5">
                      {current.groups.map((g, gi) => {
                        const name = Object.entries(current.named).find(([, v]) => v === g)?.[0];
                        return (
                          <div key={gi} className="flex gap-2">
                            <span className={cx('rounded-sm px-1 text-2xs', GROUP_COLORS[gi % GROUP_COLORS.length])}>{name ?? gi + 1}</span>
                            <span className="text-muted">{g ?? 'undefined'}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </button>
              ))
            )}
          </Panel>
          <Panel label={tr ? 'Açıklama' : 'Explanation'} className="max-h-72" bodyClassName="overflow-auto p-2">
            {tokens.map((tk, i) => (
              <div key={i} className="flex gap-2 px-1 py-0.5 text-xs">
                <code className="shrink-0 rounded-sm bg-sunken px-1.5 font-mono text-accent">{tk.src}</code>
                <span className="text-muted">{tr ? tk.tr : tk.en}</span>
              </div>
            ))}
          </Panel>
        </div>
      </div>
      <Status tone={error ? 'err' : matches.length ? 'ok' : undefined} items={[error ?? `${matches.length} ${tr ? 'eşleşme' : 'matches'}`, `/${pattern}/${flags}`]} />
    </ToolBody>
  );
}
