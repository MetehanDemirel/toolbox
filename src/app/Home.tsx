import { useMemo } from 'react';
import { Link } from 'wouter';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { toolById, toolsIn } from '@/tools/registry';
import { categoryNames, categoryOrder, useI18n } from '@/lib/i18n';
import { settings } from '@/lib/settings';
import { DropZone, Kbd } from '@/design/ui';
import type { ToolManifest } from '@/lib/types';
import { paletteOpen, smartInput } from './uiState';

export function Home() {
  const { t, L, lang } = useI18n();
  const { favorites, recents } = settings.use();
  const quick = useMemo(() => {
    const ids = [...new Set([...favorites, ...recents])];
    return ids.map((id) => toolById.get(id)).filter((x): x is ToolManifest => !!x).slice(0, 8);
  }, [favorites, recents]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-10">
      <section className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('greeting')}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck size={13} className="text-ok" /> {t('homeSub')}
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <DropZone multiple onFiles={(files) => smartInput.set({ files })} className="py-6" />
          <button
            type="button"
            onClick={() => paletteOpen.set(true)}
            className="flex flex-col items-start justify-center gap-2 rounded-lg border border-line bg-surface px-5 text-left text-xs text-muted transition-colors hover:border-line-strong hover:text-fg"
          >
            <span className="flex gap-0.5">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
            {t('search')}
          </button>
        </div>
      </section>

      {quick.length > 0 && (
        <section>
          <SectionLabel>{t('recents')}</SectionLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {quick.map((tool) => (
              <div key={tool.id}>
                <Link
                  href={`/t/${tool.id}`}
                  className="group flex h-full items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 transition-colors hover:border-line-strong"
                >
                  <tool.icon size={15} className="text-accent" />
                  <span className="truncate text-xs">{L(tool.name)}</span>
                  <ArrowUpRight size={12} className="ml-auto text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="columns-1 gap-6 sm:columns-2 lg:columns-3">
        {categoryOrder.map((c) => {
          const list = toolsIn(c, lang);
          if (!list.length) return null;
          return (
            <div key={c} className="mb-6 break-inside-avoid">
              <SectionLabel>
                {L(categoryNames[c])} <span className="text-faint/70">{list.length}</span>
              </SectionLabel>
              <ul className="flex flex-col">
                {list.map((tool) => (
                  <li key={tool.id}>
                    <Link
                      href={`/t/${tool.id}`}
                      className="group flex items-baseline gap-2 rounded-md px-2 py-1 -mx-2 hover:bg-surface"
                    >
                      <span className="shrink-0 whitespace-nowrap text-[12.5px] text-fg/90 group-hover:text-fg">{L(tool.name)}</span>
                      <span className="truncate text-2xs text-faint">{L(tool.desc)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
  );
}

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-faint">{children}</h2>
);
