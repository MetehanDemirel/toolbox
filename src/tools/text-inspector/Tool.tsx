import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { m } from 'motion/react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, formatBytes, Panel, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { analyze } from './core';

export default function TextInspector({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const [text, setText] = useState('');
  useEffect(() => {
    if (input?.text != null) setText(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(setText);
  }, [input]);

  const deferred = useDeferredValue(text);
  const s = useMemo(() => analyze(deferred, lang), [deferred, lang]);
  const tr = lang === 'tr';
  const mins = (m: number) => (m < 1 ? `${Math.max(0, Math.round(m * 60))} ${tr ? 'sn' : 's'}` : `${m.toFixed(1)} ${tr ? 'dk' : 'min'}`);

  const metrics: [string, string | number][] = [
    [tr ? 'Karakter' : 'Characters', s.chars],
    [tr ? 'Boşluksuz' : 'No spaces', s.charsNoSpaces],
    [tr ? 'Kelime' : 'Words', s.words],
    [tr ? 'Cümle' : 'Sentences', s.sentences],
    [tr ? 'Paragraf' : 'Paragraphs', s.paragraphs],
    [tr ? 'Satır' : 'Lines', s.lines],
    [tr ? 'Okuma' : 'Reading', mins(s.readingMin)],
    [tr ? 'Konuşma' : 'Speaking', mins(s.speakingMin)],
    ['UTF-8', formatBytes(s.bytes)],
  ];
  const maxLetter = s.topLetters[0]?.[1] ?? 1;

  return (
    <ToolBody>
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-5 xl:grid-cols-9">
        {metrics.map(([k, v]) => (
          <div key={k} className="bg-surface px-3 py-2.5">
            <div className="text-2xs text-faint">{k}</div>
            <div className="font-mono text-lg tabular-nums tracking-tight">{typeof v === 'number' ? v.toLocaleString(lang) : v}</div>
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_280px]">
        <Panel label={t('input')} actions={<CopyButton text={text} compact />}>
          <CodeArea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tr ? 'Metni buraya yazın veya yapıştırın…' : 'Type or paste text here…'}
            className="font-sans text-[13.5px]"
          />
        </Panel>
        <div className="flex min-h-0 flex-col gap-3">
          <Panel label={tr ? 'Sık kelimeler' : 'Top words'} bodyClassName="p-2">
            {s.topWords.length === 0 && <div className="p-1 text-2xs text-faint">—</div>}
            {s.topWords.map(([w, n]) => (
              <div key={w} className="flex items-center justify-between px-1 py-0.5 font-mono text-xs">
                <span className="truncate">{w}</span>
                <span className="text-faint tabular-nums">{n}</span>
              </div>
            ))}
          </Panel>
          <Panel label={tr ? 'Harf dağılımı' : 'Letters'} bodyClassName="p-2">
            <div className="flex h-20 items-end gap-px">
              {s.topLetters.map(([l, n]) => (
                <div key={l} className="flex flex-1 flex-col items-center gap-0.5" title={`${l}: ${n}`}>
                  <m.div
                    className="w-full rounded-t-[2px] bg-accent/70"
                    animate={{ height: `${(n / maxLetter) * 56}px` }}
                    transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                  />
                  <span className="font-mono text-[9px] text-faint">{l}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </ToolBody>
  );
}
