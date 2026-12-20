import { useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { fold } from '@/lib/fuzzy';
import { CodeArea, CopyButton, cx, DownloadButton, Input, Panel, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { buildGitignore, GITIGNORE, GROUPS, RECIPES } from './data';

export default function GitWizard({ section }: ToolProps) {
  return section === 'gitignore' ? <Gitignore /> : <Commands />;
}

function Commands() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(RECIPES.find((r) => r.id === 'undo-commit-keep')!.id);
  const list = useMemo(() => {
    const f = fold(q);
    return f ? RECIPES.filter((r) => fold(`${r.tr} ${r.en} ${r.cmd}`).includes(f)) : RECIPES;
  }, [q]);
  const current = RECIPES.find((r) => r.id === sel) ?? list[0];

  return (
    <ToolBody>
      <Input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder={tr ? 'Ne yapmak istiyorsun? (ör. geri al, dal sil)' : 'What do you want to do? (e.g. undo, delete branch)'} className="h-10" />
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Panel className="min-h-0" bodyClassName="overflow-auto p-1.5">
          {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => {
            const items = list.filter((r) => r.group === g);
            if (!items.length) return null;
            return (
              <div key={g} className="mb-2">
                <div className="px-2 pb-1 pt-1.5 text-2xs text-faint">{GROUPS[g][lang]}</div>
                {items.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSel(r.id)}
                    className={cx(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px]',
                      current?.id === r.id ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg',
                    )}
                  >
                    {r.danger && <TriangleAlert size={12} className="shrink-0 text-warn" />}
                    {tr ? r.tr : r.en}
                  </button>
                ))}
              </div>
            );
          })}
        </Panel>
        {current && (
          <div className="flex flex-col gap-3">
            <h2 className="text-[15px] font-medium">{tr ? current.tr : current.en}</h2>
            <div className="relative rounded-lg border border-line bg-sunken">
              <pre className="overflow-auto p-4 pr-12 font-mono text-[13px] leading-relaxed text-accent">{current.cmd}</pre>
              <div className="absolute right-2 top-2">
                <CopyButton text={current.cmd.replace(/\s+#.*$/gm, '')} compact />
              </div>
            </div>
            {(current.noteTr || current.danger) && (
              <p className={cx('flex items-start gap-2 text-xs', current.danger ? 'text-warn' : 'text-muted')}>
                {current.danger && <TriangleAlert size={14} className="mt-px shrink-0" />}
                {(tr ? current.noteTr : current.noteEn) ?? (tr ? 'Dikkat: veri kaybına yol açabilir.' : 'Careful: this can lose data.')}
              </p>
            )}
            <p className="text-2xs text-faint">{tr ? '<köşeli> kısımları kendi değerlerinle değiştir.' : 'Replace the <angle-bracket> parts with your own values.'}</p>
          </div>
        )}
      </div>
    </ToolBody>
  );
}

function Gitignore() {
  const { lang } = useI18n();
  const [sel, setSel] = useState<string[]>(['Node', 'Vite / Next.js', 'VS Code', 'Windows', 'macOS']);
  const out = buildGitignore(sel);
  return (
    <ToolBody>
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(GITIGNORE).map((k) => {
          const on = sel.includes(k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => setSel((s) => (on ? s.filter((x) => x !== k) : [...s, k]))}
              className={cx('h-7 rounded-md border px-2.5 text-xs transition-colors', on ? 'border-accent/40 bg-accent-soft text-fg' : 'border-line text-faint hover:text-muted')}
            >
              {k}
            </button>
          );
        })}
      </div>
      <Panel
        label=".gitignore"
        className="flex-1"
        actions={
          <>
            <CopyButton text={out} compact />
            <DownloadButton data={() => out} filename=".gitignore" />
          </>
        }
      >
        <CodeArea readOnly value={out || (lang === 'tr' ? '# Şablon seç' : '# Pick templates')} />
      </Panel>
    </ToolBody>
  );
}
