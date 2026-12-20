import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, Field, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { fromMorse, looksLikeMorse, morseTimeline, NATO, spell, toMorse, TURKISH } from './core';

export default function MorseNato({ input, section }: ToolProps) {
  return section === 'spelling' ? <Spelling input={input} /> : <Morse input={input} />;
}

function Morse({ input }: Pick<ToolProps, 'input'>) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('SOS Çağrı');
  const [wpm, setWpm] = useState(18);
  const [freq, setFreq] = useState(620);
  const [lit, setLit] = useState(false);
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);
  useEffect(() => () => stopRef.current(), []);

  const isCode = looksLikeMorse(text);
  const { code, unknown } = isCode ? { code: text.trim(), unknown: [] as string[] } : toMorse(text);
  const decoded = isCode ? fromMorse(text) : text.toLocaleUpperCase('tr');

  const play = () => {
    stopRef.current();
    const ctx = new AudioContext();
    const unit = 1.2 / wpm;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);
    let at = ctx.currentTime + 0.05;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const [on, units] of morseTimeline(code)) {
      if (on) {
        // short ramps avoid clicks
        gain.gain.setTargetAtTime(0.25, at, 0.004);
        gain.gain.setTargetAtTime(0, at + units * unit, 0.004);
        const startMs = (at - ctx.currentTime) * 1000;
        timers.push(setTimeout(() => setLit(true), startMs), setTimeout(() => setLit(false), startMs + units * unit * 1000));
      }
      at += units * unit;
    }
    osc.start();
    setPlaying(true);
    const end = setTimeout(() => stop(), (at - ctx.currentTime) * 1000 + 100);
    const stop = () => {
      timers.forEach(clearTimeout);
      clearTimeout(end);
      osc.stop();
      void ctx.close();
      setLit(false);
      setPlaying(false);
      stopRef.current = () => {};
    };
    stopRef.current = stop;
  };

  return (
    <ToolBody>
      <Toolbar>
        <Button variant="accent" onClick={playing ? () => stopRef.current() : play} disabled={!code}>
          {playing ? <Square size={13} /> : <Play size={13} />}
          {playing ? (tr ? 'Durdur' : 'Stop') : tr ? 'Çal' : 'Play'}
        </Button>
        <span
          aria-hidden
          className={cx(
            'size-5 rounded-full border border-line transition-[background,box-shadow] duration-75',
            lit ? 'bg-accent shadow-[0_0_16px_var(--accent)]' : 'bg-sunken',
          )}
        />
        <Field label={`${wpm} WPM`} className="w-36">
          <input type="range" min={5} max={40} value={wpm} onChange={(e) => setWpm(+e.target.value)} className="accent-[var(--accent)]" />
        </Field>
        <Field label={`${freq} Hz`} className="w-36">
          <input type="range" min={300} max={1000} step={10} value={freq} onChange={(e) => setFreq(+e.target.value)} className="accent-[var(--accent)]" />
        </Field>
      </Toolbar>
      <Split>
        <Panel label={isCode ? (tr ? 'Mors kodu' : 'Morse code') : tr ? 'Metin' : 'Text'}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} placeholder={tr ? 'Metin veya mors kodu yazın' : 'Type text or Morse code'} />
        </Panel>
        <Panel
          label={isCode ? (tr ? 'Çözülen metin' : 'Decoded text') : tr ? 'Mors kodu' : 'Morse code'}
          actions={
            <>
              <CopyButton text={isCode ? decoded : code} compact />
              <SendTo payload={() => ({ type: 'text', text: isCode ? decoded : code })} />
            </>
          }
        >
          <div className="h-full min-h-40 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-[15px] leading-relaxed tracking-wider">
            {isCode ? decoded : code}
          </div>
        </Panel>
      </Split>
      <Status
        tone={unknown.length ? 'warn' : undefined}
        items={[
          isCode ? (tr ? 'Mors kodu algılandı, çözülüyor' : 'Morse detected, decoding') : tr ? 'Metin → mors' : 'Text → Morse',
          unknown.length > 0 && `${tr ? 'Karşılığı yok' : 'No code for'}: ${unknown.join(' ')}`,
          `${t('output')}: ${(isCode ? decoded : code).length}`,
        ]}
      />
    </ToolBody>
  );
}

function Spelling({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('TR33 Çağrı');
  const [table, setTable] = useState<'tr' | 'nato'>(tr ? 'tr' : 'nato');
  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);

  const items = spell(text, table === 'tr' ? TURKISH : NATO);
  const asText = items
    .map((i) => i.word ?? '/')
    .join(' ')
    .replace(/ \/ /g, ' / ');

  return (
    <ToolBody>
      <Toolbar>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
          className="h-11 w-80 rounded-md border border-line bg-sunken px-3 font-mono text-lg outline-none focus:border-accent"
        />
        <Segmented
          id="spell-table"
          value={table}
          onChange={setTable}
          options={[
            { value: 'tr', label: tr ? 'Türkçe (Adana, Bolu…)' : 'Turkish (Adana, Bolu…)' },
            { value: 'nato', label: 'NATO (Alfa, Bravo…)' },
          ]}
        />
        <div className="ml-auto flex">
          <CopyButton text={asText} />
        </div>
      </Toolbar>
      <div className="flex flex-wrap gap-2">
        {items.map((i, idx) =>
          i.word === null ? (
            <span key={idx} className="w-4" />
          ) : (
            <div key={idx} className="flex min-w-20 flex-col items-center rounded-lg border border-line bg-surface px-3 py-2">
              <span className="font-mono text-xl text-accent">{i.ch}</span>
              <span className="text-xs text-muted">{i.word}</span>
            </div>
          ),
        )}
      </div>
    </ToolBody>
  );
}
