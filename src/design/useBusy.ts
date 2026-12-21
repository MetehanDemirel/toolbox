import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { toolById } from '@/tools/registry';
import { settings } from '@/lib/settings';
import { dismissJob, startJob, type JobHandle } from '@/lib/jobs';

/**
 * Drop-in for `useState(false)` busy flags: work that runs longer than a moment also shows in
 * the job tray (with elapsed time), so a slow step never looks frozen.
 */
export function useBusy(label?: string): [boolean, (b: boolean) => void] {
  const [busy, setBusy] = useState(false);
  const [loc] = useLocation();
  const job = useRef<JobHandle | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (busy) {
      timer.current = setTimeout(() => {
        const tool = toolById.get(loc.split('/')[2] ?? '');
        const name = label ?? (tool ? tool.name[settings.get().lang] : 'toolbox');
        job.current = startJob(name);
      }, 600);
    } else {
      clearTimeout(timer.current);
      if (job.current) dismissJob(job.current.id);
      job.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (job.current) dismissJob(job.current.id);
  }, []);
  return [busy, setBusy];
}
