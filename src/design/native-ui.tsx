import { useCallback, useEffect, useState } from 'react';
import { Monitor } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { nativeErrorText } from '@/lib/native';

/** Load native data with loading/error state; `reload` re-runs it. */
export function useNative<T>(fn: () => Promise<T>, deps: unknown[], auto = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(auto);
  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await fn();
      setData(d);
      return d;
    } catch (e) {
      setError(e);
      return null;
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    if (auto) void reload();
  }, [reload, auto]);
  return { data, setData, error, loading, reload };
}

export function NativeErrorBox({ error }: { error: unknown }) {
  const { lang } = useI18n();
  if (!error) return null;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-warn/40 p-3 text-xs text-warn">
      <Monitor size={14} className="shrink-0" />
      {nativeErrorText(error, lang === 'tr')}
    </div>
  );
}

/** Small horizontal meter used for disk/memory/battery bars. */
export function Meter({ value, tone }: { value: number; tone?: 'ok' | 'warn' | 'err' }) {
  const t = tone ?? (value > 0.9 ? 'err' : value > 0.75 ? 'warn' : 'ok');
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${t === 'err' ? 'bg-err' : t === 'warn' ? 'bg-warn' : 'bg-accent'}`} style={{ width: `${Math.min(100, Math.max(1, value * 100))}%` }} />
    </div>
  );
}
