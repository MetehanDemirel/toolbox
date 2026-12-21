import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, Field, Input, NumField, Panel, Toggle, ToolBody, useSample } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { draw, eligible, parseEntries } from './core';

const SAMPLE = `@ayse_k: Harika kampanya! @mehmet @zeynep
@mehmet.y: Katıldım @ali_veli @selin
@zeynep_a: Çok isterim @ayse_k
@can.d: @burak @deniz
@ayse_k: Bir daha deniyorum @x
@elif: @mert @ece`;

export default function Giveaway({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [raw, setRaw, demo] = useSample(SAMPLE);
  const [winners, setWinners] = useState(1);
  const [backups, setBackups] = useState(2);
  const [unique, setUnique] = useState(true);
  const [minMentions, setMinMentions] = useState(1);
  const [must, setMust] = useState('');
  const [exclude, setExclude] = useState('');
  const [result, setResult] = useState<{ win: string[]; backup: string[]; at: Date } | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    if (input?.text) setRaw(input.text);
  }, [input]);
  useEffect(() => () => clearInterval(timer.current), []);

  const entries = useMemo(() => parseEntries(raw), [raw]);
  const pool = useMemo(() => eligible(entries, { unique, minMentions: minMentions || 0, mustContain: must, exclude: exclude.split(/[\s,]+/) }), [entries, unique, minMentions, must, exclude]);

  const run = () => {
    const picked = draw(pool, (winners || 1) + (backups || 0));
    let i = 0;
    setResult(null);
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      setRolling(pool[Math.floor(Math.random() * pool.length)]);
      if (++i > 28) {
        clearInterval(timer.current);
        setRolling(null);
        setResult({ win: picked.slice(0, winners || 1), backup: picked.slice(winners || 1), at: new Date() });
      }
    }, 70);
  };

  const report = result ? [`${tr ? 'Çekiliş' : 'Draw'}: ${result.at.toLocaleString(lang)}`, `${tr ? 'Katılımcı' : 'Entrants'}: ${pool.length}`, ...result.win.map((w, i) => `${tr ? 'Kazanan' : 'Winner'} ${i + 1}: @${w}`), ...result.backup.map((w, i) => `${tr ? 'Yedek' : 'Backup'} ${i + 1}: @${w}`)].join('\n') : '';

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel label={`${tr ? 'Yorumlar' : 'Comments'} · ${entries.length}`} className="min-h-40 flex-1">
            <CodeArea value={raw} data-demo={demo || undefined} onChange={(e) => setRaw(e.target.value)} placeholder={tr ? 'Yorumları yapıştırın (her satır bir yorum)' : 'Paste comments (one per line)'} />
          </Panel>
          <Panel label={tr ? 'Kurallar' : 'Rules'} bodyClassName="flex flex-wrap items-end gap-3 p-3">
            <NumField lang={lang} label={tr ? 'Kazanan' : 'Winners'} value={winners} onChange={setWinners} className="w-20" />
            <NumField lang={lang} label={tr ? 'Yedek' : 'Backups'} value={backups} onChange={setBackups} className="w-20" />
            <NumField lang={lang} label={tr ? 'En az etiket' : 'Min. tags'} value={minMentions} onChange={setMinMentions} className="w-24" />
            <Toggle checked={unique} onChange={setUnique} label={tr ? 'Kişi başı tek hak' : 'One entry per person'} />
            <Field label={tr ? 'Yorumda geçmeli' : 'Comment must contain'} className="w-40">
              <Input value={must} onChange={(e) => setMust(e.target.value)} />
            </Field>
            <Field label={tr ? 'Hariç tut (hesaplar)' : 'Exclude (accounts)'} className="flex-1">
              <Input value={exclude} onChange={(e) => setExclude(e.target.value)} placeholder="@marka, @calisan" />
            </Field>
          </Panel>
        </div>
        <Panel className="min-h-0" bodyClassName="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="text-xs text-muted">
            {pool.length} {tr ? 'geçerli katılımcı' : 'eligible entrants'}
          </div>
          {rolling ? (
            <div className="font-mono text-3xl text-muted">@{rolling}</div>
          ) : result ? (
            <div className="flex flex-col gap-3">
              {result.win.map((w, i) => (
                <div key={w}>
                  <div className="text-2xs text-faint">{tr ? `${i + 1}. kazanan` : `Winner ${i + 1}`}</div>
                  <div className="font-mono text-4xl text-accent">@{w}</div>
                </div>
              ))}
              {result.backup.length > 0 && (
                <div className="mt-2 text-xs text-muted">
                  {tr ? 'Yedekler' : 'Backups'}: {result.backup.map((b) => `@${b}`).join(', ')}
                </div>
              )}
              <div className="flex justify-center">
                <CopyButton text={report} />
              </div>
            </div>
          ) : (
            <Dices size={40} className="text-faint" />
          )}
          <Button variant="accent" className="h-10 px-6" disabled={!pool.length || !!rolling} onClick={run}>
            <Dices size={15} /> {tr ? 'Çekilişi yap' : 'Draw'}
          </Button>
          <p className="text-2xs text-faint">{tr ? 'Kazananlar kriptografik rastgele sayı üreteciyle seçilir.' : 'Winners are chosen with a cryptographic random number generator.'}</p>
        </Panel>
      </div>
    </ToolBody>
  );
}
