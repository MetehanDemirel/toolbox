import { Fragment } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Link } from 'wouter';
import { ChevronRight, Workflow } from 'lucide-react';
import { pending } from '@/lib/pipes';
import { toolById } from '@/tools/registry';
import { useI18n } from '@/lib/i18n';

/** Shows the chain of tools the current data travelled through (CSV → JSON → Format …). */
export function PipeTray() {
  const { trail } = pending.use();
  const { t, L } = useI18n();
  const show = trail.length > 1;
  return (
    <AnimatePresence>
      {show && (
        <m.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 32, opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="flex shrink-0 items-center gap-1.5 overflow-hidden border-t border-line bg-sunken px-3 font-mono text-2xs"
        >
          <Workflow size={12} className="text-accent" />
          <span className="text-faint">{t('pipe')}</span>
          {trail.map((id, i) => {
            const tool = toolById.get(id);
            if (!tool) return null;
            return (
              <Fragment key={`${id}-${i}`}>
                {i > 0 && <ChevronRight size={11} className="text-faint" />}
                <Link
                  href={`/t/${id}`}
                  className={i === trail.length - 1 ? 'text-fg' : 'text-muted hover:text-fg'}
                >
                  {L(tool.name)}
                </Link>
              </Fragment>
            );
          })}
        </m.div>
      )}
    </AnimatePresence>
  );
}
