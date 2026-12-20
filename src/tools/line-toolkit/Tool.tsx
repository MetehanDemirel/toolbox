import { useEffect, useState } from 'react';
import { Redo2, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  Button,
  CodeArea,
  CopyButton,
  cx,
  DownloadButton,
  IconButton,
  Input,
  Panel,
  SendTo,
  Status,
  Toggle,
  ToolBody,
} from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { applyOp, findReplace, wrapLines, type LineOp } from './core';

const ops: { op: LineOp; tr: string; en: string }[] = [
  { op: 'sortAsc', tr: 'A → Z', en: 'A → Z' },
  { op: 'sortDesc', tr: 'Z → A', en: 'Z → A' },
  { op: 'sortNatural', tr: 'Doğal sıra', en: 'Natural' },
  { op: 'sortLength', tr: 'Uzunluğa göre', en: 'By length' },
  { op: 'reverse', tr: 'Ters çevir', en: 'Reverse' },
  { op: 'shuffle', tr: 'Karıştır', en: 'Shuffle' },
  { op: 'unique', tr: 'Tekrarları sil', en: 'Remove duplicates' },
  { op: 'uniqueCi', tr: 'Tekrarlar (harf duyarsız)', en: 'Duplicates (ignore case)' },
  { op: 'trim', tr: 'Kenar boşlukları', en: 'Trim' },
  { op: 'removeEmpty', tr: 'Boş satırları sil', en: 'Remove empty' },
  { op: 'number', tr: 'Numarala', en: 'Number' },
  { op: 'clean', tr: 'Gizli karakterleri temizle', en: 'Clean hidden chars' },
  { op: 'joinComma', tr: 'Virgülle birleştir', en: 'Join with commas' },
  { op: 'splitComma', tr: 'Virgülden böl', en: 'Split on commas' },
];

export default function LineToolkit({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const tr = lang === 'tr';
  const [hist, setHist] = useState<{ stack: string[]; i: number }>({
    stack: ['elma\nArmut\nçilek\nelma\n  muz  \n\nKiraz\narmut'],
    i: 0,
  });
  const text = hist.stack[hist.i];
  const [find, setFind] = useState('');
  const [rep, setRep] = useState('');
  const [regex, setRegex] = useState(false);
  const [cs, setCs] = useState(false);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');

  const commit = (next: string) =>
    setHist((h) => (next === h.stack[h.i] ? h : { stack: [...h.stack.slice(0, h.i + 1), next].slice(-100), i: Math.min(h.i + 1, 99) }));

  useEffect(() => {
    if (input?.text != null) commit(input.text);
    else if (input?.files?.[0]) void input.files[0].text().then(commit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  // undo/redo shortcuts while focus is outside the textarea's own undo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'z')
        setHist((h) => ({ ...h, i: Math.min(h.stack.length - 1, Math.max(0, h.i + (e.shiftKey ? 1 : -1))) }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const preview = findReplace(text, find, rep, { regex, caseSensitive: cs });
  const lineCount = text ? text.split('\n').length : 0;
  const uniqueCount = new Set(text.split('\n')).size;

  return (
    <ToolBody>
      <div className="flex flex-wrap gap-1.5">
        {ops.map((o) => (
          <Button key={o.op} onClick={() => commit(applyOp(text, o.op))}>
            {tr ? o.tr : o.en}
          </Button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_300px]">
        <Panel
          label={t('input')}
          actions={
            <>
              <IconButton label="Undo" disabled={hist.i === 0} onClick={() => setHist((h) => ({ ...h, i: h.i - 1 }))}>
                <Undo2 size={14} />
              </IconButton>
              <IconButton
                label="Redo"
                disabled={hist.i === hist.stack.length - 1}
                onClick={() => setHist((h) => ({ ...h, i: h.i + 1 }))}
              >
                <Redo2 size={14} />
              </IconButton>
              <CopyButton text={text} compact />
              <DownloadButton data={() => text} filename="lines.txt" />
              <SendTo payload={() => ({ type: 'text', text })} />
            </>
          }
        >
          <CodeArea
            value={text}
            onChange={(e) => setHist((h) => ({ stack: [...h.stack.slice(0, h.i), e.target.value], i: h.i }))}
            onBlur={(e) => commit(e.target.value)}
          />
        </Panel>
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Bul ve değiştir' : 'Find & replace'} bodyClassName="flex flex-col gap-2 p-3">
            <Input
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder={tr ? 'Bul' : 'Find'}
              className={cx('font-mono', preview.error && 'border-err')}
            />
            <Input value={rep} onChange={(e) => setRep(e.target.value)} placeholder={tr ? 'Yerine' : 'Replace with'} className="font-mono" />
            <div className="flex flex-wrap gap-3">
              <Toggle checked={regex} onChange={setRegex} label="Regex" />
              <Toggle checked={cs} onChange={setCs} label={tr ? 'Harf duyarlı' : 'Match case'} />
            </div>
            <div className="flex items-center justify-between">
              <span className={cx('font-mono text-2xs', preview.error ? 'text-err' : 'text-faint')}>
                {preview.error ?? (find ? `${preview.count} ${tr ? 'eşleşme' : 'matches'}` : '')}
              </span>
              <Button variant="accent" disabled={!preview.count} onClick={() => commit(preview.text)}>
                {tr ? 'Tümünü değiştir' : 'Replace all'}
              </Button>
            </div>
          </Panel>
          <Panel label={tr ? 'Satırları sar' : 'Wrap lines'} bodyClassName="flex flex-col gap-2 p-3">
            <div className="grid grid-cols-2 gap-2">
              <Input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder={tr ? 'Önek' : 'Prefix'} className="font-mono" />
              <Input value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder={tr ? 'Sonek' : 'Suffix'} className="font-mono" />
            </div>
            <Button disabled={!prefix && !suffix} onClick={() => commit(wrapLines(text, prefix, suffix))}>
              {tr ? 'Uygula' : 'Apply'}
            </Button>
          </Panel>
        </div>
      </div>
      <Status
        items={[
          `${lineCount} ${tr ? 'satır' : 'lines'}`,
          `${uniqueCount} ${tr ? 'benzersiz' : 'unique'}`,
          `${hist.i + 1}/${hist.stack.length} ${tr ? 'adım' : 'steps'}`,
        ]}
      />
    </ToolBody>
  );
}
