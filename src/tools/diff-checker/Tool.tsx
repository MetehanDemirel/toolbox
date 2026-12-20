import { useDeferredValue, useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, cx, Empty, IconButton, Panel, Segmented, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { computeDiff, toPatch, type DiffMode } from './core';

export default function DiffChecker({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [a, setA] = useState('Toplantı saat 14:00’te başlayacak.\nKatılımcılar: Ayşe, Mehmet\nYer: 3. kat');
  const [b, setB] = useState('Toplantı saat 15:30’da başlayacak.\nKatılımcılar: Ayşe, Mehmet, Zeynep\nYer: 3. kat');
  const [mode, setMode] = useState<DiffMode>('words');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWs, setIgnoreWs] = useState(false);

  useEffect(() => {
    // incoming data fills the empty side first, then the "changed" side
    if (input?.text != null) setB(input.text);
  }, [input]);

  const da = useDeferredValue(a);
  const db = useDeferredValue(b);
  const r = computeDiff(da, db, mode, { ignoreCase, ignoreWs });
  const unit = mode === 'lines' ? (tr ? 'satır' : 'lines') : mode === 'words' ? (tr ? 'karakter' : 'chars') : tr ? 'karakter' : 'chars';

  return (
    <ToolBody>
      <Toolbar>
        <Segmented
          id="diff-mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'lines', label: tr ? 'Satır' : 'Lines' },
            { value: 'words', label: tr ? 'Kelime' : 'Words' },
            { value: 'chars', label: tr ? 'Harf' : 'Chars' },
          ]}
        />
        <Toggle checked={ignoreCase} onChange={setIgnoreCase} label={tr ? 'Büyük/küçük harfi yok say' : 'Ignore case'} />
        {mode === 'lines' && <Toggle checked={ignoreWs} onChange={setIgnoreWs} label={tr ? 'Boşlukları yok say' : 'Ignore whitespace'} />}
      </Toolbar>
      <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr]">
        <Panel label={tr ? 'Orijinal' : 'Original'}>
          <CodeArea value={a} onChange={(e) => setA(e.target.value)} className="min-h-36" />
        </Panel>
        <div className="flex items-center justify-center">
          <IconButton
            label={tr ? 'Yer değiştir' : 'Swap'}
            onClick={() => {
              setA(b);
              setB(a);
            }}
          >
            <ArrowLeftRight size={14} />
          </IconButton>
        </div>
        <Panel label={tr ? 'Değiştirilmiş' : 'Changed'}>
          <CodeArea value={b} onChange={(e) => setB(e.target.value)} className="min-h-36" />
        </Panel>
      </div>
      <Panel label={tr ? 'Farklar' : 'Differences'} actions={<CopyButton text={() => toPatch(r.parts)} compact />} className="min-h-40 flex-1">
        {r.same ? (
          <Empty>{tr ? 'İki metin aynı.' : 'The texts are identical.'}</Empty>
        ) : (
          <pre className="h-full overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-[12.5px] leading-relaxed">
            {r.parts.map((p, i) => (
              <span
                key={i}
                className={cx(
                  p.added && 'rounded-[2px] bg-ok/15 text-ok',
                  p.removed && 'rounded-[2px] bg-err/15 text-err line-through decoration-err/50',
                )}
              >
                {p.value}
              </span>
            ))}
          </pre>
        )}
      </Panel>
      <Status
        tone={r.same ? 'ok' : undefined}
        items={[
          <span className="text-ok">+{r.added} {unit}</span>,
          <span className="text-err">−{r.removed} {unit}</span>,
        ]}
      />
    </ToolBody>
  );
}
