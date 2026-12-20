import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { CopyButton, Input, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { styles } from './core';

export default function FancyText({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('Toolbox Studio 2027');
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 1100);
    return () => clearTimeout(id);
  }, [copied]);
  useEffect(() => {
    if (input?.text != null) setText(input.text.slice(0, 500));
  }, [input]);

  return (
    <ToolBody>
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus
        placeholder={tr ? 'Yazınızı girin…' : 'Type your text…'}
        className="h-11 px-3 text-[15px]"
      />
      <p className="text-2xs text-faint">
        {tr
          ? 'Yalnızca A–Z ve 0–9 süslenebilir; ç, ğ, ı, ö, ş, ü olduğu gibi kalır. Bir satıra tıklayınca kopyalanır.'
          : 'Only A–Z and 0–9 have styled forms; other letters stay as they are. Click a row to copy it.'}
      </p>
      <div className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {styles.map((s) => {
          const out = s.convert(text);
          return (
            <div
              key={s.id}
              className="group flex min-h-11 items-center gap-3 px-3 hover:bg-surface-2/50"
            >
              <span className={copied === s.id ? 'w-32 shrink-0 text-xs text-ok' : 'w-32 shrink-0 text-xs text-faint'}>
                {copied === s.id ? (tr ? 'Kopyalandı' : 'Copied') : tr ? s.name.tr : s.name.en}
              </span>
              <button
                type="button"
                className="min-w-0 flex-1 truncate py-2 text-left text-[16px]"
                onClick={() => void navigator.clipboard.writeText(out).then(() => setCopied(s.id))}
                title={tr ? 'Kopyala' : 'Copy'}
              >
                {out || '—'}
              </button>
              <span className="opacity-50 transition-opacity group-hover:opacity-100">
                <CopyButton text={out} compact />
              </span>
            </div>
          );
        })}
      </div>
    </ToolBody>
  );
}
