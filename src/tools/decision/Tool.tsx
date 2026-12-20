import { useEffect, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, cx, NumField, Panel, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { randInt } from '@/tools/password-gen/core';

const shuffle = <T,>(a: T[]) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};

function useNames(input: ToolProps['input'], initial: string) {
  const [text, setText] = useState(initial);
  useEffect(() => {
    if (input?.text) setText(input.text);
  }, [input]);
  return [text, setText, text.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean)] as const;
}

export default function Decision({ input, section = 'wheel' }: ToolProps) {
  if (section === 'teams') return <Teams input={input} />;
  if (section === 'bracket') return <Bracket input={input} />;
  return <Wheel input={input} />;
}

const COLORS = ['var(--accent)', 'oklch(0.72 0.12 250)', 'oklch(0.75 0.14 30)', 'oklch(0.78 0.12 160)', 'oklch(0.7 0.14 300)', 'oklch(0.82 0.12 85)'];

function Wheel({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, items] = useNames(input, 'Pizza\nLahmacun\nDöner\nMantı\nSushi\nKöfte');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const n = Math.max(items.length, 1);
  const seg = 360 / n;

  const spin = () => {
    const idx = randInt(n);
    // land the pointer (top) in the middle of segment idx, after 5–7 full turns
    const target = 360 * (5 + randInt(3)) + (360 - (idx * seg + seg / 2));
    setWinner(null);
    setSpinning(true);
    setAngle((a) => a - (a % 360) + target);
    setTimeout(() => {
      setSpinning(false);
      setWinner(items[idx]);
    }, 4200);
  };

  const arc = (i: number) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
    const r = 150;
    return `M150,150 L${150 + r * Math.cos(a0)},${150 + r * Math.sin(a0)} A${r},${r} 0 ${seg > 180 ? 1 : 0} 1 ${150 + r * Math.cos(a1)},${150 + r * Math.sin(a1)} Z`;
  };

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[260px_1fr]">
        <Panel label={`${tr ? 'Seçenekler' : 'Options'} · ${items.length}`}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="font-sans text-[13.5px]" />
        </Panel>
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="absolute left-1/2 top-[-6px] z-10 size-0 -translate-x-1/2 border-x-[10px] border-t-[18px] border-x-transparent border-t-fg" />
            <svg viewBox="0 0 300 300" className="size-[min(70vw,360px)]" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 4.2s cubic-bezier(0.15, 0.8, 0.2, 1)' : 'none' }}>
              {items.map((it, i) => (
                <g key={i}>
                  <path d={arc(i)} fill={COLORS[i % COLORS.length]} opacity={0.85} stroke="var(--bg)" strokeWidth="2" />
                  <text x="150" y="150" transform={`rotate(${i * seg + seg / 2 - 90} 150 150) translate(70 4)`} fontSize={Math.max(9, 15 - n / 3)} fill="var(--accent-fg)" fontWeight="600">
                    {it.slice(0, 16)}
                  </text>
                </g>
              ))}
              <circle cx="150" cy="150" r="16" fill="var(--bg)" stroke="var(--line-strong)" />
            </svg>
          </div>
          <div className="h-10 text-center text-2xl">{winner && <span className="text-accent">{winner}</span>}</div>
          <Button variant="accent" className="h-10 px-8" disabled={spinning || items.length < 2} onClick={spin}>
            {tr ? 'Çevir' : 'Spin'}
          </Button>
        </div>
      </div>
    </ToolBody>
  );
}

function Teams({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, names] = useNames(input, 'Ali\nAyşe\nBurak\nCan\nDeniz\nEce\nFatma\nGökhan\nHale\nİlker');
  const [count, setCount] = useState(2);
  const [teams, setTeams] = useState<string[][]>([]);
  const k = Math.max(2, Math.min(names.length || 2, Math.round(count) || 2));
  const make = () => {
    const s = shuffle(names);
    setTeams(Array.from({ length: k }, (_, i) => s.filter((_, j) => j % k === i)));
  };
  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[260px_1fr]">
        <Panel label={`${tr ? 'Kişiler' : 'People'} · ${names.length}`}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="font-sans text-[13.5px]" />
        </Panel>
        <div className="flex flex-col gap-3">
          <Toolbar>
            <NumField lang={lang} label={tr ? 'Takım sayısı' : 'Teams'} value={count} onChange={setCount} className="w-24" />
            <Button variant="accent" onClick={make} disabled={names.length < 2}>
              <Shuffle size={13} /> {tr ? 'Dağıt' : 'Split'}
            </Button>
            {teams.length > 0 && <CopyButton text={teams.map((t, i) => `${tr ? 'Takım' : 'Team'} ${i + 1}: ${t.join(', ')}`).join('\n')} />}
          </Toolbar>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {teams.map((t, i) => (
              <Panel key={i} label={`${tr ? 'Takım' : 'Team'} ${i + 1} · ${t.length}`} bodyClassName="p-3">
                {t.map((p) => (
                  <div key={p} className="py-0.5 text-sm">
                    {p}
                  </div>
                ))}
              </Panel>
            ))}
          </div>
        </div>
      </div>
    </ToolBody>
  );
}

function Bracket({ input }: Pick<ToolProps, 'input'>) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, names] = useNames(input, 'Galatasaray\nFenerbahçe\nBeşiktaş\nTrabzonspor\nBaşakşehir\nSamsunspor\nGöztepe');
  const [rounds, setRounds] = useState<(string | null)[][]>([]);

  const build = () => {
    const size = 2 ** Math.ceil(Math.log2(Math.max(2, names.length)));
    const seeded = shuffle(names);
    const first: (string | null)[] = Array.from({ length: size }, (_, i) => seeded[i] ?? null);
    const rs: (string | null)[][] = [first];
    for (let s = size / 2; s >= 1; s /= 2) rs.push(Array(s).fill(null));
    // byes advance automatically
    for (let i = 0; i < size; i += 2) if (!first[i + 1]) rs[1][i / 2] = first[i];
    setRounds(rs);
  };

  const pick = (r: number, i: number) => {
    const v = rounds[r][i];
    if (!v || r === rounds.length - 1) return;
    const next = rounds.map((x) => [...x]);
    next[r + 1][Math.floor(i / 2)] = v;
    // clear later rounds that depended on the old result
    for (let rr = r + 2, idx = Math.floor(i / 4); rr < next.length; rr++, idx = Math.floor(idx / 2)) next[rr][idx] = null;
    setRounds(next);
  };

  const label = (r: number) => {
    const left = rounds.length - 1 - r;
    if (left === 0) return tr ? 'Şampiyon' : 'Champion';
    if (left === 1) return tr ? 'Final' : 'Final';
    if (left === 2) return tr ? 'Yarı final' : 'Semi-final';
    if (left === 3) return tr ? 'Çeyrek final' : 'Quarter-final';
    return `${tr ? 'Tur' : 'Round'} ${r + 1}`;
  };

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[220px_1fr]">
        <div className="flex flex-col gap-2">
          <Panel label={`${tr ? 'Katılımcılar' : 'Entrants'} · ${names.length}`} className="flex-1">
            <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="font-sans text-[13.5px]" />
          </Panel>
          <Button variant="accent" onClick={build} disabled={names.length < 2}>
            <Shuffle size={13} /> {tr ? 'Kura çek' : 'Draw bracket'}
          </Button>
        </div>
        <Panel className="min-h-0" bodyClassName="flex gap-4 overflow-auto p-4">
          {rounds.map((round, r) => (
            <div key={r} className="flex min-w-40 flex-col justify-around gap-2">
              <div className="text-center text-2xs text-faint">{label(r)}</div>
              {round.map((t, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => pick(r, i)}
                  className={cx(
                    'h-8 truncate rounded-md border px-2 text-left text-xs transition-colors',
                    !t ? 'border-dashed border-line text-faint' : r === rounds.length - 1 ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface hover:border-accent',
                    i % 2 === 1 && r < rounds.length - 1 && 'mb-2',
                  )}
                >
                  {t ?? (r === 0 ? (tr ? 'bay' : 'bye') : '—')}
                </button>
              ))}
            </div>
          ))}
          {!rounds.length && <p className="m-auto text-xs text-faint">{tr ? 'Kura çekin, sonra kazananlara tıklayarak ilerletin.' : 'Draw the bracket, then click winners to advance them.'}</p>}
        </Panel>
      </div>
    </ToolBody>
  );
}
