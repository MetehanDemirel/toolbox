import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, cx, Input, Panel, Select, Status, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { describeCron, join, nextRuns, PRESETS, split, type CronFields } from './core';

const FIELD_META: { key: keyof CronFields; tr: string; en: string; range: string }[] = [
  { key: 'minute', tr: 'Dakika', en: 'Minute', range: '0–59' },
  { key: 'hour', tr: 'Saat', en: 'Hour', range: '0–23' },
  { key: 'dom', tr: 'Ayın günü', en: 'Day of month', range: '1–31' },
  { key: 'month', tr: 'Ay', en: 'Month', range: '1–12' },
  { key: 'dow', tr: 'Haftanın günü', en: 'Day of week', range: '0–6 (Paz=0)' },
];

const ZONES = ['Europe/Istanbul', 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo'];

function relative(d: Date, now: Date, lang: 'tr' | 'en') {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const s = (d.getTime() - now.getTime()) / 1000;
  if (s < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  return rtf.format(Math.round(s / 86400), 'day');
}

export default function CronExplainer({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [expr, setExpr] = useState('*/15 9-17 * * 1-5');
  const [tz, setTz] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul');

  useEffect(() => {
    if (input?.text) setExpr(input.text.trim());
  }, [input]);

  const now = useMemo(() => new Date(), []);
  const result = useMemo(() => {
    try {
      return { ok: true as const, text: describeCron(expr, lang), runs: nextRuns(expr, 10, now, tz) };
    } catch (e) {
      return { ok: false as const, error: String((e as Error).message ?? e) };
    }
  }, [expr, lang, tz, now]);
  const fields = split(expr);
  const fmt = new Intl.DateTimeFormat(tr ? 'tr-TR' : 'en-GB', { timeZone: tz, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <ToolBody>
      <div className="flex items-center gap-2">
        <Input
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          className={cx('h-12 flex-1 px-4 text-center font-mono text-xl tracking-[0.2em]', !result.ok && 'border-err')}
          spellCheck={false}
          autoFocus
        />
        <CopyButton text={expr} compact />
      </div>
      <p className={cx('text-center text-[15px]', result.ok ? 'text-fg' : 'text-err')}>{result.ok ? result.text : result.error}</p>
      {fields && (
        <div className="grid grid-cols-5 gap-2">
          {FIELD_META.map((f) => (
            <label key={f.key} className="flex flex-col items-center gap-1">
              <input
                value={fields[f.key]}
                onChange={(e) => setExpr(join({ ...fields, [f.key]: e.target.value.replace(/\s/g, '') || '*' }))}
                className="h-9 w-full rounded-md border border-line bg-sunken text-center font-mono text-sm outline-none focus:border-accent"
              />
              <span className="text-2xs text-muted">{tr ? f.tr : f.en}</span>
              <span className="font-mono text-[10px] text-faint">{f.range}</span>
            </label>
          ))}
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.expr}
            type="button"
            onClick={() => setExpr(p.expr)}
            className={cx('h-7 rounded-md px-2.5 text-xs transition-colors', p.expr === expr ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg')}
          >
            {tr ? p.tr : p.en}
          </button>
        ))}
      </div>
      <Panel label={tr ? 'Sonraki çalışmalar' : 'Next runs'} actions={<Select value={tz} onChange={setTz} options={[...new Set([tz, ...ZONES])].map((z) => ({ value: z, label: z }))} className="w-44" />}>
        {result.ok && (
          <ol className="divide-y divide-line">
            {result.runs.map((d, i) => (
              <li key={i} className="flex items-center gap-3 px-3 py-1.5 font-mono text-xs">
                <span className="w-5 text-right text-faint">{i + 1}</span>
                <span>{fmt.format(d)}</span>
                <span className="ml-auto text-faint">{relative(d, now, lang)}</span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <Status tone={result.ok ? 'ok' : 'err'} items={[result.ok ? '✓ cron' : '✕', tz]} />
    </ToolBody>
  );
}
