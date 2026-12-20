export type Level = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'none';

export interface Entry {
  n: number;
  level: Level;
  time: string | null;
  text: string;
  json: Record<string, unknown> | null;
  /** stack frames / continuation lines folded under this entry */
  extra: string[];
}

const LEVEL_RE = /\b(FATAL|CRIT(?:ICAL)?|ERROR|ERR|SEVERE|WARN(?:ING)?|INFO|NOTICE|DEBUG|DBG|TRACE|VERBOSE)\b/i;
const TIME_RE = /(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?|\d{2}[./]\d{2}[./]\d{4} \d{2}:\d{2}:\d{2}|\b\d{2}:\d{2}:\d{2}(?:\.\d+)?\b)/;
/** Lines that belong to the previous entry: stack frames, "Caused by", indented continuations. */
const CONT_RE = /^(\s+at\s|\s+\.\.\.\s\d+ more|Caused by:|\s+File ".+", line \d+|Traceback|\s{2,}\S|\t)/;

export function normLevel(raw: unknown): Level {
  const s = String(raw ?? '').toLowerCase();
  if (/^(fatal|crit|critical|emerg|alert|panic)/.test(s)) return 'fatal';
  if (/^(err|error|severe)/.test(s) || s === '50' || s === '60') return s === '60' ? 'fatal' : 'error';
  if (/^warn/.test(s) || s === '40') return 'warn';
  if (/^(info|notice)/.test(s) || s === '30') return 'info';
  if (/^(debug|dbg)/.test(s) || s === '20') return 'debug';
  if (/^(trace|verbose)/.test(s) || s === '10') return 'trace';
  return 'none';
}

export function parseLogs(text: string): Entry[] {
  const out: Entry[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    if (out.length && CONT_RE.test(line) && !/^\s*[{[]/.test(line)) {
      out[out.length - 1].extra.push(line);
      return;
    }
    let json: Record<string, unknown> | null = null;
    const t = line.trim();
    if (t.startsWith('{') && t.endsWith('}')) {
      try {
        json = JSON.parse(t);
      } catch {
        json = null;
      }
    }
    if (json) {
      const level = normLevel(json.level ?? json.severity ?? json.lvl ?? json.log_level ?? json['@l']);
      const time = (json.time ?? json.timestamp ?? json.ts ?? json['@t'] ?? null) as string | number | null;
      const msg = json.msg ?? json.message ?? json['@m'] ?? json['@mt'] ?? '';
      out.push({
        n: i + 1,
        level,
        time: time === null ? null : typeof time === 'number' ? new Date(time > 1e11 ? time : time * 1000).toISOString() : String(time),
        text: String(msg) || t,
        json,
        extra: [],
      });
      return;
    }
    const lv = LEVEL_RE.exec(line);
    out.push({ n: i + 1, level: lv ? normLevel(lv[1]) : 'none', time: TIME_RE.exec(line)?.[1] ?? null, text: line, json: null, extra: [] });
  });
  return out;
}

export function countLevels(entries: Entry[]): Record<Level, number> {
  const c: Record<Level, number> = { fatal: 0, error: 0, warn: 0, info: 0, debug: 0, trace: 0, none: 0 };
  for (const e of entries) c[e.level]++;
  return c;
}
