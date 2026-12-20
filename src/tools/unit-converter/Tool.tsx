import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, cx, IconButton, NumField, Panel, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { convert, nice, QUANTITIES } from './core';

const DEFAULTS: Record<string, [string, string]> = {
  length: ['km', 'mi'], mass: ['kg', 'lb'], volume: ['l', 'cup'], temp: ['c', 'f'], speed: ['kmh', 'mph'], area: ['m2', 'donum'],
  data: ['GB', 'GiB'], time: ['h', 'min'], pressure: ['bar', 'psi'], energy: ['kcal', 'kj'], power: ['hp', 'kw'], fuel: ['l100', 'mpg'],
};

export default function UnitConverter(_: ToolProps) {
  const { lang } = useI18n();
  const [qid, setQid] = useState('length');
  const [from, setFrom] = useState('km');
  const [to, setTo] = useState('mi');
  const [v, setV] = useState(10);
  const q = QUANTITIES.find((x) => x.id === qid)!;
  const name = (id: string) => q.units.find((x) => x.id === id)![lang];
  const result = Number.isFinite(v) ? convert(q, from, to, v) : NaN;

  const pick = (id: string) => {
    setQid(id);
    setFrom(DEFAULTS[id][0]);
    setTo(DEFAULTS[id][1]);
  };

  return (
    <ToolBody>
      <div className="flex flex-wrap gap-1">
        {QUANTITIES.map((x) => (
          <button key={x.id} type="button" onClick={() => pick(x.id)} className={cx('h-7 rounded-md px-2.5 text-xs transition-colors', x.id === qid ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
            {x[lang]}
          </button>
        ))}
      </div>
      <div className="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr]">
        <div className="flex flex-col gap-2">
          <Select value={from} onChange={setFrom} options={q.units.map((x) => ({ value: x.id, label: x[lang] }))} />
          <NumField lang={lang} value={v} onChange={setV} className="h-14 text-2xl" />
        </div>
        <IconButton label="swap" className="mb-3" onClick={() => (setFrom(to), setTo(from), setV(result))}>
          <ArrowLeftRight size={16} />
        </IconButton>
        <div className="flex flex-col gap-2">
          <Select value={to} onChange={setTo} options={q.units.map((x) => ({ value: x.id, label: x[lang] }))} />
          <div className="flex h-14 items-center justify-between rounded-md border border-accent/40 bg-accent-soft px-3">
            <span className="font-mono text-2xl tabular-nums text-accent">{nice(result, lang)}</span>
            <CopyButton text={String(result)} compact />
          </div>
        </div>
      </div>
      <p className="text-center text-xs text-muted">
        {nice(v, lang)} {name(from)} = {nice(result, lang)} {name(to)}
      </p>
      <Panel label={lang === 'tr' ? 'Tüm birimler' : 'All units'}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3">
          {q.units.map((x) => (
            <button key={x.id} type="button" onClick={() => setTo(x.id)} className={cx('flex justify-between border-b border-line px-3 py-2 text-left text-xs hover:bg-surface-2/50', x.id === to && 'text-accent')}>
              <span className="text-muted">{x[lang]}</span>
              <span className="font-mono tabular-nums">{Number.isFinite(v) ? nice(convert(q, from, x.id, v), lang) : '—'}</span>
            </button>
          ))}
        </div>
      </Panel>
    </ToolBody>
  );
}
