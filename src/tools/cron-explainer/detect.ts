/** Cheap structural check (kept out of core.ts so the manifest doesn't pull the cron libraries into the shell). */
export function looksLikeCron(s: string): boolean {
  const t = s.trim();
  if (/^@(yearly|annually|monthly|weekly|daily|hourly)$/.test(t)) return true;
  const parts = t.split(/\s+/);
  return parts.length >= 5 && parts.length <= 6 && parts.every((p) => /^[\d*,/?LW#A-Za-z-]+$/.test(p)) && parts.some((p) => /[*/]/.test(p));
}
