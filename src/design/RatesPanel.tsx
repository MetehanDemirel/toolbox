import { useState } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { TrRates } from '@/data/tr/rates';
import { Button, cx, NumField } from './ui';

/** Collapsible "Parameters" block: shows which year's figures are used and lets users edit them. */
export function RatesPanel({
  rates,
  update,
  reset,
  fields,
}: {
  rates: TrRates;
  update: (p: Partial<TrRates>) => void;
  reset: () => void;
  fields: { key: keyof TrRates; tr: string; en: string; pct?: boolean }[];
}) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-line">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-2 text-xs text-muted hover:text-fg">
        <ChevronRight size={13} className={cx('transition-transform', open && 'rotate-90')} />
        {tr ? `Parametreler (${rates.year} değerleri, düzenlenebilir)` : `Parameters (${rates.year} values, editable)`}
      </button>
      {open && (
        <div className="flex flex-wrap items-end gap-3 border-t border-line p-3">
          {fields.map((f) => {
            const v = rates[f.key] as number;
            return (
              <NumField
                key={f.key}
                lang={lang}
                label={tr ? f.tr : f.en}
                value={f.pct ? v * 100 : v}
                onChange={(n) => Number.isFinite(n) && update({ [f.key]: f.pct ? n / 100 : n } as Partial<TrRates>)}
                suffix={f.pct ? '%' : undefined}
                className="w-32"
              />
            );
          })}
          <Button variant="ghost" onClick={reset}>
            <RotateCcw size={12} /> {tr ? 'Varsayılan' : 'Defaults'}
          </Button>
          <p className="w-full text-2xs text-faint">{tr ? 'Resmi değerler her yıl değişir; güncel rakamları Resmî Gazete / GİB / SGK’dan kontrol edin.' : 'Official values change yearly; check the current figures with GİB / SGK.'}</p>
        </div>
      )}
    </div>
  );
}
