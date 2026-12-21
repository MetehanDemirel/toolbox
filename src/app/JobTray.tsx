import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Check, Copy, FileOutput, FolderOpen, Loader2, Smartphone, TriangleAlert, X } from 'lucide-react';
import { useLocation } from 'wouter';
import { dismissJob, eta, jobs, type Job } from '@/lib/jobs';
import { reveal } from '@/lib/native';
import { useI18n } from '@/lib/i18n';
import { Button, cx } from '@/design/ui';

/** Bottom-right stack: running jobs with real progress, and saved files with where they went. */
export function JobTray() {
  const list = jobs.use();
  const [now, setNow] = useState(Date.now());
  const running = list.some((j) => j.state === 'running');
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  return (
    <div className="pointer-events-none fixed bottom-3 right-3 z-50 flex w-80 flex-col gap-2" aria-live="polite">
      <AnimatePresence initial={false}>
        {list.slice(-5).map((j) => (
          <m.div
            key={j.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-auto rounded-lg border border-line bg-surface p-2.5 shadow-pop"
          >
            <JobCard job={j} now={now} />
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function JobCard({ job: j, now }: { job: Job; now: number }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [, navigate] = useLocation();
  const [copied, setCopied] = useState(false);
  const pct = j.progress == null ? null : Math.round(j.progress * 100);
  const secs = Math.floor((now - j.startedAt) / 1000);
  const left = j.state === 'running' ? eta(j, now) : null;
  const icon =
    j.state === 'running' ? <Loader2 size={13} className="animate-spin text-accent" /> : j.state === 'done' ? <Check size={13} className="text-accent" /> : <TriangleAlert size={13} className="text-err" />;
  const name = j.path?.split(/[\\/]/).pop();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 text-xs">
        {icon}
        <span className="min-w-0 flex-1 truncate font-medium">
          {j.state === 'done' && j.path ? (tr ? 'Kaydedildi' : 'Saved') : j.label}
        </span>
        <span className="font-mono text-2xs text-faint">
          {j.state === 'running' ? (pct != null ? `${pct}%` : `${secs}s`) : j.state === 'error' ? (tr ? 'hata' : 'failed') : ''}
        </span>
        {(j.state !== 'running' || j.cancel) && (
          <button
            aria-label={j.state === 'running' ? (tr ? 'İptal' : 'Cancel') : tr ? 'Kapat' : 'Dismiss'}
            className="text-faint hover:text-fg"
            onClick={() => {
              j.cancel?.();
              dismissJob(j.id);
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>
      {j.state === 'running' && (
        <div className="h-1 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={pct ?? undefined} aria-valuemin={0} aria-valuemax={100}>
          {pct != null ? (
            <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
          ) : (
            <div className="h-full w-1/3 animate-[tb-indet_1.2s_ease-in-out_infinite] rounded-full bg-accent" />
          )}
        </div>
      )}
      {(j.detail || left) && j.state === 'running' && (
        <p className="flex justify-between gap-2 font-mono text-2xs text-faint">
          <span className="truncate">{j.detail}</span>
          {left && <span className="shrink-0">{left}</span>}
        </p>
      )}
      {j.state === 'done' && !j.path && j.detail && <p className="truncate font-mono text-2xs text-faint">{j.detail}</p>}
      {j.state === 'error' && <p className="line-clamp-3 text-2xs text-err">{j.error}</p>}
      {j.state === 'done' && j.path && (
        <>
          <p className="truncate font-mono text-2xs text-muted" title={j.path}>
            {name}
            <span className="text-faint"> · {j.dir}</span>
          </p>
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" onClick={() => void fetch('/api/native/open', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: j.path }) })}>
              <FileOutput size={12} /> {tr ? 'Aç' : 'Open'}
            </Button>
            <Button variant="ghost" onClick={() => void reveal(j.path!)}>
              <FolderOpen size={12} /> {tr ? 'Klasör' : 'Folder'}
            </Button>
            <Button
              variant="ghost"
              title={tr ? 'Aynı Wi‑Fi’deki telefona gönder' : 'Send to a phone on the same Wi‑Fi'}
              onClick={async () => {
                await fetch('/api/drop/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ paths: [j.path] }) });
                navigate('/t/lan-drop');
              }}
            >
              <Smartphone size={12} /> {tr ? 'Telefona' : 'To phone'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(j.path!);
                setCopied(true);
              }}
            >
              <Copy size={12} /> {copied ? (tr ? 'Kopyalandı' : 'Copied') : tr ? 'Yol' : 'Path'}
            </Button>
            <Button className={cx('ml-auto')} onClick={() => dismissJob(j.id)}>
              {tr ? 'Tamam' : 'Done'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
