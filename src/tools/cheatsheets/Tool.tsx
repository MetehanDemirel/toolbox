import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';
import { fold } from '@/lib/fuzzy';
import { CopyButton, cx, Input, KVList, Panel, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { ENTITIES, HTTP, MIME, PORTS } from './data';

export default function Cheatsheets({ input, section = 'http' }: ToolProps) {
  return section === 'keys' ? <KeyCodes /> : <Table key={section} input={input} section={section} />;
}

function Table({ input, section }: { input: ToolProps['input']; section: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [q, setQ] = useState('');
  useEffect(() => setQ(input?.text?.trim() ?? ''), [input]);

  const rows: { key: string; cells: ReactNode[]; copy: string; tone?: string }[] = useMemo(() => {
    if (section === 'mime') return MIME.map(([ext, m]) => ({ key: ext, cells: [ext, m], copy: m }));
    if (section === 'ports') return PORTS.map(([p, name, proto]) => ({ key: String(p), cells: [p, name, proto], copy: String(p) }));
    if (section === 'entities')
      return ENTITIES.map(([ch, named, num]) => ({ key: num, cells: [ch === ' ' ? '␣' : ch, named, num], copy: named !== '—' ? named : num }));
    return HTTP.map(([code, name, t, e]) => ({
      key: String(code),
      cells: [code, name, tr ? t : e],
      copy: String(code),
      tone: code >= 500 ? 'text-err' : code >= 400 ? 'text-warn' : code >= 300 ? 'text-accent' : code >= 200 ? 'text-ok' : 'text-muted',
    }));
  }, [section, tr]);

  const f = fold(q);
  const shown = f ? rows.filter((r) => fold(r.cells.join(' ')).includes(f)) : rows;

  return (
    <ToolBody>
      <Input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder={tr ? 'Ara…' : 'Search…'} className="h-10 max-w-md" />
      <Panel className="min-h-0 flex-1" bodyClassName="overflow-auto">
        <table className="w-full text-xs">
          <tbody>
            {shown.map((r) => (
              <tr key={r.key} className="group border-b border-line/60 hover:bg-surface-2/40">
                {r.cells.map((c, i) => (
                  <td key={i} className={cx('px-3 py-1.5', i === 0 && cx('w-28 font-mono text-sm', r.tone), i === 1 && 'font-mono', i === 2 && 'text-muted')}>
                    {c}
                  </td>
                ))}
                <td className="w-10 opacity-0 group-hover:opacity-100">
                  <CopyButton text={r.copy} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </ToolBody>
  );
}

function KeyCodes() {
  const { lang } = useI18n();
  const [ev, setEv] = useState<KeyboardEvent | null>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      e.preventDefault();
      setEv(e);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const mods = ev ? [ev.ctrlKey && 'Ctrl', ev.altKey && 'Alt', ev.shiftKey && 'Shift', ev.metaKey && 'Meta'].filter(Boolean).join(' + ') : '';
  return (
    <ToolBody>
      <div className="grid place-items-center rounded-lg border border-dashed border-line-strong py-10">
        {ev ? (
          <div className="flex flex-col items-center gap-2">
            <span className="font-mono text-6xl text-accent">{ev.key === ' ' ? '␣' : ev.key}</span>
            <span className="font-mono text-xs text-muted">{mods || '—'}</span>
          </div>
        ) : (
          <span className="text-sm text-muted">{lang === 'tr' ? 'Herhangi bir tuşa basın' : 'Press any key'}</span>
        )}
      </div>
      {ev && (
        <Panel>
          <KVList
            rows={[
              ['event.key', JSON.stringify(ev.key), ev.key],
              ['event.code', ev.code, ev.code],
              ['event.keyCode', ev.keyCode, String(ev.keyCode)],
              ['event.location', ['standard', 'left', 'right', 'numpad'][ev.location] ?? ev.location],
              ['modifiers', mods || '—'],
              ['repeat', String(ev.repeat)],
            ]}
          />
        </Panel>
      )}
    </ToolBody>
  );
}
