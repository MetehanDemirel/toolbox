import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { kvGet, kvSet } from '@/lib/storage';
import { Button, cx, Metrics, Segmented, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { EN_WORDS, randomWords, TR_WORDS, typingStats } from './core';

export default function TypingTest({ section = 'typing' }: ToolProps) {
  return section === 'reading' ? <Reading /> : <Typing />;
}

function Typing() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [wl, setWl] = useState<'tr' | 'en'>(lang);
  const [dur, setDur] = useState<'30' | '60' | '120'>('60');
  const [seed, setSeed] = useState(0);
  const target = useMemo(() => randomWords(wl === 'tr' ? TR_WORDS : EN_WORDS, 200), [wl, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [typed, setTyped] = useState('');
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [best, setBest] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const limit = Number(dur) * 1000;
  const elapsed = start ? Math.min(now - start, limit) : 0;
  const finished = start !== null && elapsed >= limit;

  useEffect(() => {
    void kvGet<number>('typing.best', 0).then(setBest);
  }, []);
  useEffect(() => {
    if (!start || finished) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [start, finished]);

  const stats = typingStats(target, typed, elapsed || 1);
  useEffect(() => {
    if (finished && stats.wpm > best) {
      setBest(stats.wpm);
      void kvSet('typing.best', stats.wpm);
    }
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    setTyped('');
    setStart(null);
    setSeed((s) => s + 1);
    ref.current?.focus();
  };

  // show a window of text around the cursor
  const from = Math.max(0, target.lastIndexOf(' ', Math.max(0, typed.length - 60)));
  const view = target.slice(from, from + 260);

  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="tt-lang" value={wl} onChange={(v) => (setWl(v), reset())} options={[{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }]} />
        <Segmented id="tt-dur" value={dur} onChange={(v) => (setDur(v), reset())} options={[{ value: '30', label: '30 sn' }, { value: '60', label: '60 sn' }, { value: '120', label: '120 sn' }]} />
        <Button className="ml-auto" onClick={reset}>
          <RotateCcw size={13} /> {tr ? 'Yeniden' : 'Restart'}
        </Button>
      </Toolbar>
      <Metrics
        items={[
          { label: 'WPM', value: Math.round(stats.wpm), accent: true },
          { label: tr ? 'Doğruluk' : 'Accuracy', value: `%${Math.round(stats.accuracy * 100)}` },
          { label: tr ? 'Kalan süre' : 'Time left', value: `${Math.ceil((limit - elapsed) / 1000)} sn` },
          { label: tr ? 'En iyi' : 'Best', value: Math.round(best) },
        ]}
      />
      <div className="relative cursor-text rounded-lg border border-line bg-surface p-6 font-mono text-xl leading-relaxed" onClick={() => ref.current?.focus()}>
        {[...view].map((ch, i) => {
          const gi = from + i;
          const t = typed[gi];
          return (
            <span key={gi} className={cx(t === undefined ? 'text-faint' : t === ch ? 'text-fg' : 'rounded-sm bg-err/20 text-err', gi === typed.length && 'border-l-2 border-accent')}>
              {ch}
            </span>
          );
        })}
        <textarea
          ref={ref}
          autoFocus
          value={typed}
          disabled={finished}
          onChange={(e) => {
            if (!start) setStart(Date.now());
            setTyped(e.target.value.slice(0, target.length));
          }}
          className="absolute inset-0 resize-none opacity-0"
          aria-label="typing input"
        />
      </div>
      {finished && (
        <p className="text-center text-sm">
          {tr ? 'Süre doldu!' : 'Time’s up!'} <span className="text-accent">{Math.round(stats.wpm)} WPM</span> · {stats.errors} {tr ? 'hata' : 'errors'}
        </p>
      )}
      {!start && <p className="text-center text-xs text-faint">{tr ? 'Yazmaya başlayınca süre başlar.' : 'The timer starts when you type.'}</p>}
    </ToolBody>
  );
}

const PASSAGE_TR =
  'Kahve, on altıncı yüzyılda İstanbul’a geldiğinde kısa sürede şehrin sosyal hayatının merkezine yerleşti. Kahvehaneler yalnızca içecek sunulan yerler değil, haberlerin konuşulduğu, şiirlerin okunduğu ve oyunların oynandığı buluşma noktalarıydı. Türk kahvesinin pişirilme biçimi de zamanla bir kültüre dönüştü: ince çekilmiş kahve, soğuk su ve isteğe göre şeker cezvede yavaşça ısıtılır, köpüğü taşırılmadan fincana aktarılır. Yanında verilen bir bardak su, ağızdaki tadı temizlemek ve kahvenin aromasını daha iyi hissetmek içindir. Bugün hâlâ pek çok evde misafire ilk ikram edilen şey bir fincan kahvedir; çünkü kırk yıllık hatırın başladığı yer odur.';
const PASSAGE_EN =
  'When coffee reached Istanbul in the sixteenth century, it quickly settled at the centre of the city’s social life. Coffeehouses were not just places that served a drink; they were meeting points where news was discussed, poems were read and games were played. The way Turkish coffee is brewed became a culture of its own: finely ground coffee, cold water and sugar to taste are heated slowly in a small pot and poured into the cup without letting the foam boil over. The glass of water served alongside is meant to cleanse the palate so the aroma can be enjoyed fully. Even today, the first thing offered to a guest in many homes is a cup of coffee.';

function Reading() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const text = tr ? PASSAGE_TR : PASSAGE_EN;
  const words = text.split(/\s+/).length;
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const wpm = start && end ? Math.round(words / ((end - start) / 60000)) : null;
  const level = wpm === null ? '' : wpm < 150 ? (tr ? 'Yavaş' : 'Slow') : wpm < 250 ? (tr ? 'Ortalama' : 'Average') : wpm < 400 ? (tr ? 'Hızlı' : 'Fast') : tr ? 'Çok hızlı (göz gezdirme?)' : 'Very fast (skimming?)';
  return (
    <ToolBody>
      {!start ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <p className="text-sm text-muted">{tr ? `${words} kelimelik bir metni normal hızınızda okuyun.` : `Read a ${words}-word passage at your normal pace.`}</p>
          <Button variant="accent" className="h-10 px-6" onClick={() => (setStart(Date.now()), setEnd(null))}>
            {tr ? 'Başla' : 'Start'}
          </Button>
        </div>
      ) : !end ? (
        <>
          <article className="md-prose mx-auto max-w-[68ch] text-[16px] leading-[1.75]">{text}</article>
          <div className="flex justify-center">
            <Button variant="accent" className="h-10 px-6" onClick={() => setEnd(Date.now())}>
              {tr ? 'Bitirdim' : 'Done'}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Metrics
            items={[
              { label: tr ? 'Okuma hızı' : 'Reading speed', value: `${wpm} WPM`, accent: true },
              { label: tr ? 'Süre' : 'Time', value: `${Math.round((end - start) / 1000)} sn` },
              { label: tr ? 'Seviye' : 'Level', value: level },
            ]}
          />
          <div className="flex justify-center">
            <Button onClick={() => (setStart(null), setEnd(null))}>
              <RotateCcw size={13} /> {tr ? 'Tekrar' : 'Again'}
            </Button>
          </div>
        </>
      )}
    </ToolBody>
  );
}
