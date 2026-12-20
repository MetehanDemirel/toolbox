import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CodeArea, CopyButton, Panel, SendTo, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { convertCase, type CaseKind } from './core';

const kinds: { kind: CaseKind; label: { tr: string; en: string } }[] = [
  { kind: 'lower', label: { tr: 'küçük harf', en: 'lower case' } },
  { kind: 'upper', label: { tr: 'BÜYÜK HARF', en: 'UPPER CASE' } },
  { kind: 'title', label: { tr: 'Başlık Düzeni', en: 'Title Case' } },
  { kind: 'sentence', label: { tr: 'Cümle düzeni', en: 'Sentence case' } },
  { kind: 'camel', label: { tr: 'camelCase', en: 'camelCase' } },
  { kind: 'pascal', label: { tr: 'PascalCase', en: 'PascalCase' } },
  { kind: 'snake', label: { tr: 'snake_case', en: 'snake_case' } },
  { kind: 'constant', label: { tr: 'CONSTANT_CASE', en: 'CONSTANT_CASE' } },
  { kind: 'kebab', label: { tr: 'kebab-case', en: 'kebab-case' } },
  { kind: 'dot', label: { tr: 'dot.case', en: 'dot.case' } },
  { kind: 'slug', label: { tr: 'url-slug', en: 'url-slug' } },
];

export default function CaseStudio({ input }: ToolProps) {
  const { t, lang } = useI18n();
  const [text, setText] = useState('Türkçe karakterli Başlık örneği: İzmir’de ılık bir gün');
  useEffect(() => {
    if (input?.text != null) setText(input.text);
  }, [input]);

  return (
    <ToolBody>
      <Panel label={t('input')} className="shrink-0">
        <CodeArea value={text} onChange={(e) => setText(e.target.value)} className="min-h-28 font-sans text-[13.5px]" />
      </Panel>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {kinds.map(({ kind, label }) => {
          const out = convertCase(text, kind, lang);
          return (
            <div key={kind} className="group flex min-w-0 flex-col rounded-lg border border-line bg-surface transition-colors hover:border-line-strong">
              <div className="flex h-8 items-center gap-1 pl-3 pr-1">
                <span className="font-mono text-2xs text-faint">{label[lang]}</span>
                <div className="ml-auto flex opacity-60 transition-opacity group-hover:opacity-100">
                  <CopyButton text={out} compact />
                  <SendTo payload={() => ({ type: 'text', text: out })} />
                </div>
              </div>
              <div className="max-h-32 overflow-auto whitespace-pre-wrap break-words px-3 pb-2.5 font-mono text-xs">{out || '—'}</div>
            </div>
          );
        })}
      </div>
    </ToolBody>
  );
}
