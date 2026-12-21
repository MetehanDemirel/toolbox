import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, cx, Empty, Metrics, Panel, SendTo, Toggle, ToolBody, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { inspect, sanitize, type CharInfo, type Flag } from './core';

const SAMPLE = 'Hesabınızı doğrulayın: pаypal.com​/giris — tutar ₺1.250 ‮exe.fdp‬ 👋🏽';

const flagStyle: Record<Flag, string> = {
  invisible: 'bg-err/20 text-err',
  bidi: 'bg-err/25 text-err',
  homoglyph: 'bg-warn/20 text-warn',
  space: 'bg-accent-soft text-accent',
  control: 'bg-err/20 text-err',
  combining: 'bg-surface-2 text-muted',
};

const flagName: Record<Flag, { tr: string; en: string }> = {
  invisible: { tr: 'Görünmez', en: 'Invisible' },
  bidi: { tr: 'Yön kontrolü', en: 'Bidi control' },
  homoglyph: { tr: 'Sahte harf', en: 'Look-alike' },
  space: { tr: 'Farklı boşluk', en: 'Unusual space' },
  control: { tr: 'Kontrol', en: 'Control' },
  combining: { tr: 'Birleşen işaret', en: 'Combining' },
};

/** Visible stand-in for characters that render as nothing. */
const glyph = (c: CharInfo) =>
  c.flags.includes('invisible') || c.flags.includes('bidi') || c.flags.includes('control')
    ? '⍰'
    : c.flags.includes('space')
      ? '␣'
      : c.ch === '\n'
        ? '↵'
        : c.ch === ' '
          ? '·'
          : c.ch === '\t'
            ? '→'
            : c.ch;

export default function UnicodeInspector({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, demo] = useSample(SAMPLE);
  const [sel, setSel] = useState<number | null>(null);
  const [opts, setOpts] = useState({ invisible: true, bidi: true, spaces: true, homoglyphs: true });

  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);

  const deferred = useDeferredValue(text);
  const chars = useMemo(() => inspect(deferred.slice(0, 20000)), [deferred]);
  const flagged = chars.filter((c) => c.flags.some((f) => f !== 'combining'));
  const clean = useMemo(() => sanitize(deferred, opts), [deferred, opts]);
  const selected = sel !== null ? chars[sel] : flagged[0];
  const count = (f: Flag) => chars.filter((c) => c.flags.includes(f)).length;

  return (
    <ToolBody>
      <Metrics
        items={[
          { label: tr ? 'Kod noktası' : 'Code points', value: chars.length },
          { label: tr ? 'Görünmez / yön' : 'Invisible / bidi', value: count('invisible') + count('bidi'), accent: count('invisible') + count('bidi') > 0 },
          { label: tr ? 'Sahte harf' : 'Look-alikes', value: count('homoglyph'), accent: count('homoglyph') > 0 },
          { label: tr ? 'Farklı boşluk' : 'Unusual spaces', value: count('space') },
        ]}
      />
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_320px]">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel label={t('input')} className="shrink-0">
            <CodeArea value={text} data-demo={demo || undefined} onChange={(e) => setText(e.target.value)} className="min-h-24" rows={3} />
          </Panel>
          <Panel label={tr ? 'Röntgen görünümü' : 'X-ray view'} className="min-h-40 flex-1" bodyClassName="overflow-auto p-3">
            <div className="flex flex-wrap gap-0.5 font-mono text-[13px]">
              {chars.map((c, i) => {
                const bad = c.flags.find((f) => f !== 'combining');
                return (
                  <button
                    key={i}
                    type="button"
                    title={`${c.hex} ${c.name}`}
                    onClick={() => setSel(i)}
                    className={cx(
                      'grid h-7 min-w-6 place-items-center rounded-[3px] px-1 transition-colors',
                      bad ? flagStyle[bad] : 'hover:bg-surface-2',
                      selected === c && 'ring-1 ring-accent',
                      (c.ch === ' ' || c.ch === '\n') && 'text-faint',
                    )}
                  >
                    {glyph(c)}
                  </button>
                );
              })}
            </div>
          </Panel>
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Panel label={tr ? 'Karakter' : 'Character'} bodyClassName="p-3">
            {selected ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <span className="grid size-14 place-items-center rounded-md border border-line bg-sunken text-3xl">{glyph(selected)}</span>
                  <div className="min-w-0">
                    <div className="font-mono text-sm">{selected.hex}</div>
                    <div className="truncate text-xs text-muted">{selected.name}</div>
                  </div>
                </div>
                <div className="font-mono text-2xs text-faint">UTF-8: {selected.utf8}</div>
                <div className="flex flex-wrap gap-1">
                  {selected.flags.map((f) => (
                    <span key={f} className={cx('rounded-sm px-1.5 py-0.5 text-2xs', flagStyle[f])}>
                      {flagName[f][lang]}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <Empty>{tr ? 'Bir karaktere tıklayın.' : 'Click a character.'}</Empty>
            )}
          </Panel>
          <Panel
            label={tr ? 'Temizlenmiş metin' : 'Cleaned text'}
            actions={
              <>
                <CopyButton text={clean} compact />
                <SendTo payload={() => ({ type: 'text', text: clean })} />
              </>
            }
            bodyClassName="flex flex-col gap-2 p-3"
          >
            <div className="grid grid-cols-2 gap-2">
              <Toggle checked={opts.invisible} onChange={(v) => setOpts({ ...opts, invisible: v })} label={tr ? 'Görünmezleri sil' : 'Remove invisible'} />
              <Toggle checked={opts.bidi} onChange={(v) => setOpts({ ...opts, bidi: v })} label={tr ? 'Yön kontrollerini sil' : 'Remove bidi'} />
              <Toggle checked={opts.spaces} onChange={(v) => setOpts({ ...opts, spaces: v })} label={tr ? 'Boşlukları normalleştir' : 'Normalize spaces'} />
              <Toggle checked={opts.homoglyphs} onChange={(v) => setOpts({ ...opts, homoglyphs: v })} label={tr ? 'Sahte harfleri düzelt' : 'Fix look-alikes'} />
            </div>
            <div className="max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-md bg-sunken p-2 font-mono text-xs">{clean}</div>
          </Panel>
          {flagged.length === 0 && <p className="text-xs text-ok">{tr ? 'Şüpheli karakter yok.' : 'No suspicious characters.'}</p>}
        </div>
      </div>
    </ToolBody>
  );
}
