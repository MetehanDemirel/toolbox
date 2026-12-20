import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Square } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, Empty, Field, Panel, Select, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { chunkText, estimateSeconds } from './core';

const SAMPLE =
  'Merhaba! Bu metin bilgisayarınızdaki ses motoruyla okunuyor. İnternet bağlantısı gerekmez; hiçbir şey dışarı gönderilmez.';

function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => speechSynthesis.getVoices());
  useEffect(() => {
    const update = () => setVoices(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
  return voices;
}

export default function TextToSpeech({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const voices = useVoices();
  const [text, setText] = useState(SAMPLE);
  const [voiceUri, setVoiceUri] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [state, setState] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [range, setRange] = useState<[number, number] | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);
  useEffect(() => () => speechSynthesis.cancel(), []);

  // prefer TR/EN voices, Turkish first for Turkish UI
  const sorted = useMemo(() => {
    const rank = (v: SpeechSynthesisVoice) => (v.lang.startsWith(tr ? 'tr' : 'en') ? 0 : v.lang.startsWith(tr ? 'en' : 'tr') ? 1 : 2);
    return [...voices].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [voices, tr]);
  const voice = sorted.find((v) => v.voiceURI === voiceUri) ?? sorted[0];

  const speak = () => {
    speechSynthesis.cancel();
    cancelled.current = false;
    const chunks = chunkText(text);
    let i = 0;
    const next = () => {
      if (cancelled.current || i >= chunks.length) {
        setState('idle');
        setRange(null);
        return;
      }
      const c = chunks[i++];
      const u = new SpeechSynthesisUtterance(c.text);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      u.rate = rate;
      u.pitch = pitch;
      u.onboundary = (e) => {
        if (e.name !== 'word') return;
        const s = c.start + e.charIndex;
        const len = e.charLength || /^\S+/.exec(text.slice(s))?.[0].length || 1;
        setRange([s, s + len]);
      };
      u.onend = next;
      u.onerror = () => {
        setState('idle');
        setRange(null);
      };
      speechSynthesis.speak(u);
    };
    setState('speaking');
    next();
  };

  const stop = () => {
    cancelled.current = true;
    speechSynthesis.cancel();
    setState('idle');
    setRange(null);
  };

  return (
    <ToolBody>
      <Toolbar>
        {state === 'idle' ? (
          <Button variant="accent" onClick={speak} disabled={!text.trim() || !voices.length}>
            <Play size={13} /> {tr ? 'Oku' : 'Speak'}
          </Button>
        ) : (
          <>
            <Button
              variant="accent"
              onClick={() => {
                if (state === 'paused') {
                  speechSynthesis.resume();
                  setState('speaking');
                } else {
                  speechSynthesis.pause();
                  setState('paused');
                }
              }}
            >
              {state === 'paused' ? <Play size={13} /> : <Pause size={13} />}
              {state === 'paused' ? (tr ? 'Devam' : 'Resume') : tr ? 'Duraklat' : 'Pause'}
            </Button>
            <Button onClick={stop}>
              <Square size={13} /> {tr ? 'Durdur' : 'Stop'}
            </Button>
          </>
        )}
        <Select
          value={voice?.voiceURI ?? ''}
          onChange={setVoiceUri}
          className="w-64"
          options={sorted.map((v) => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }))}
        />
        <Field label={`${tr ? 'Hız' : 'Rate'} ${rate.toFixed(1)}×`} className="w-32">
          <input type="range" min={0.5} max={2} step={0.1} value={rate} onChange={(e) => setRate(+e.target.value)} className="accent-[var(--accent)]" />
        </Field>
        <Field label={`${tr ? 'Ton' : 'Pitch'} ${pitch.toFixed(1)}`} className="w-32">
          <input type="range" min={0.5} max={1.5} step={0.1} value={pitch} onChange={(e) => setPitch(+e.target.value)} className="accent-[var(--accent)]" />
        </Field>
      </Toolbar>
      {!voices.length ? (
        <Panel>
          <Empty>{tr ? 'Bu sistemde konuşma sesi bulunamadı.' : 'No speech voices found on this system.'}</Empty>
        </Panel>
      ) : state === 'idle' ? (
        <Panel label={tr ? 'Metin' : 'Text'} className="flex-1">
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="font-sans text-[15px] leading-relaxed" />
        </Panel>
      ) : (
        <Panel label={tr ? 'Okunuyor' : 'Reading'} className="flex-1">
          <div className="h-full overflow-auto whitespace-pre-wrap p-3 text-[15px] leading-relaxed">
            {range ? (
              <>
                <span className="text-muted">{text.slice(0, range[0])}</span>
                <mark className="rounded-[3px] bg-accent px-0.5 text-accent-fg">{text.slice(range[0], range[1])}</mark>
                {text.slice(range[1])}
              </>
            ) : (
              text
            )}
          </div>
        </Panel>
      )}
      <Status
        items={[
          `≈ ${Math.ceil(estimateSeconds(text, rate))} ${tr ? 'sn' : 's'}`,
          `${voices.filter((v) => v.lang.startsWith('tr')).length} ${tr ? 'Türkçe ses' : 'Turkish voices'}`,
          tr ? 'Ses dosyası olarak kaydetme yerel uygulama özellikleriyle gelecek' : 'Saving as an audio file arrives with the native tools',
        ]}
      />
    </ToolBody>
  );
}
