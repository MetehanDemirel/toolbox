import { describe, expect, it } from 'vitest';
import { countLevels, parseLogs } from './core';

const sample = `2026-12-20 10:00:01.123 INFO  Server started on :8080
2026-12-20 10:00:05.004 WARN  Slow query took 1203ms
2026-12-20 10:00:07.910 ERROR Unhandled exception
java.lang.NullPointerException: user was null
    at com.app.UserService.load(UserService.java:42)
    at com.app.Api.handle(Api.java:17)
Caused by: java.io.IOException
{"level":"debug","time":1798761600,"msg":"cache miss","key":"u:42"}
{"level":50,"msg":"pino error"}`;

describe('log-viewer', () => {
  const e = parseLogs(sample);

  it('detects levels and timestamps', () => {
    expect(e.map((x) => x.level)).toEqual(['info', 'warn', 'error', 'none', 'debug', 'error']);
    expect(e[0].time).toBe('2026-12-20 10:00:01.123');
  });

  it('folds stack frames into the previous entry', () => {
    expect(e[3].text).toContain('NullPointerException');
    expect(e[3].extra).toHaveLength(3);
  });

  it('understands JSON lines (incl. pino numeric levels)', () => {
    expect(e[4].text).toBe('cache miss');
    expect(e[4].time).toBe('2027-01-01T00:00:00.000Z');
    expect(e[5].level).toBe('error');
  });

  it('counts', () => {
    expect(countLevels(e).error).toBe(2);
  });
});
