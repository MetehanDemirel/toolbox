import { useCallback, useEffect, useRef, useState } from 'react';
import initSqlJs, { type Database, type QueryExecResult } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import Papa from 'papaparse';
import { Play, Table2, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  Button,
  CodeArea,
  CopyButton,
  cx,
  downloadBlob,
  DropZone,
  Empty,
  IconButton,
  Kbd,
  Panel,
  SendTo,
  Status,
  ToolBody,
  useSample,
} from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { jsonRecords, planTable, toCsv, toJson, type ColType } from './core';
import { sampleIller, sampleQuery } from './sample';

interface TableInfo {
  name: string;
  rows: number;
  columns: { name: string; type: ColType | string }[];
}

const MAX_SHOWN = 1000;
let sqlPromise: ReturnType<typeof initSqlJs> | null = null;
const loadSql = () => (sqlPromise ??= initSqlJs({ locateFile: () => wasmUrl }));

async function fileRecords(f: File): Promise<{ name: string; records: Record<string, unknown>[] }[]> {
  const lower = f.name.toLowerCase();
  if (/\.(xlsx|xls|ods)$/.test(lower)) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await f.arrayBuffer());
    return wb.SheetNames.map((s) => ({
      name: wb.SheetNames.length > 1 ? `${f.name.replace(/\.\w+$/, '')}_${s}` : f.name,
      records: XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[s], { defval: null }),
    }));
  }
  const text = await f.text();
  if (lower.endsWith('.json')) return [{ name: f.name, records: jsonRecords(JSON.parse(text)) }];
  const parsed = Papa.parse<Record<string, unknown>>(text.trim(), { header: true, skipEmptyLines: true, delimiter: lower.endsWith('.tsv') ? '\t' : '' });
  return [{ name: f.name, records: parsed.data }];
}

export default function SqlPlayground({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const db = useRef<Database | null>(null);
  const [ready, setReady] = useState(false);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [sql, setSql, demo] = useSample(sampleQuery);
  const [result, setResult] = useState<QueryExecResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const [changes, setChanges] = useState<number | null>(null);

  const refreshTables = useCallback(() => {
    const d = db.current;
    if (!d) return;
    const names = d.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0]?.values.flat() as string[] | undefined;
    setTables(
      (names ?? []).map((name) => ({
        name,
        rows: Number(d.exec(`SELECT COUNT(*) FROM "${name}"`)[0].values[0][0]),
        columns: (d.exec(`PRAGMA table_info("${name}")`)[0]?.values ?? []).map((r) => ({ name: String(r[1]), type: String(r[2]) })),
      })),
    );
  }, []);

  const addRecords = useCallback(
    (name: string, records: Record<string, unknown>[]) => {
      const d = db.current;
      if (!d || !records.length) return null;
      const plan = planTable(name, records);
      let finalName = plan.name;
      for (let i = 2; d.exec(`SELECT 1 FROM sqlite_master WHERE name='${finalName}'`).length; i++) finalName = `${plan.name}_${i}`;
      const create = plan.create.replace(`"${plan.name}"`, `"${finalName}"`);
      const insert = plan.insert.replace(`"${plan.name}"`, `"${finalName}"`);
      d.run('BEGIN');
      d.run(create);
      const stmt = d.prepare(insert);
      for (const r of plan.rows) stmt.run(r);
      stmt.free();
      d.run('COMMIT');
      return finalName;
    },
    [],
  );

  const run = useCallback(
    (query = sql) => {
      const d = db.current;
      if (!d) return;
      const t0 = performance.now();
      try {
        const res = d.exec(query);
        setMs(performance.now() - t0);
        setResult(res.at(-1) ?? null);
        setChanges(res.length ? null : d.getRowsModified());
        setError(null);
        refreshTables();
      } catch (e) {
        setError((e as Error).message);
        setResult(null);
      }
    },
    [sql, refreshTables],
  );

  const addFiles = useCallback(
    async (files: File[]) => {
      const d = db.current;
      if (!d) return;
      setError(null);
      let last: string | null = null;
      for (const f of files) {
        try {
          if (/\.(sqlite3?|db)$/i.test(f.name)) {
            // an actual SQLite file replaces the in-memory database
            const SQL = await loadSql();
            db.current?.close();
            db.current = new SQL.Database(new Uint8Array(await f.arrayBuffer()));
            refreshTables();
            continue;
          }
          for (const { name, records } of await fileRecords(f)) last = addRecords(name, records) ?? last;
        } catch (e) {
          setError(`${f.name}: ${(e as Error).message}`);
        }
      }
      refreshTables();
      if (last) {
        const q = `SELECT * FROM "${last}" LIMIT 100;`;
        setSql(q);
        run(q);
      }
    },
    [addRecords, refreshTables, run],
  );

  useEffect(() => {
    let alive = true;
    void loadSql().then((SQL) => {
      if (!alive) return;
      db.current = new SQL.Database();
      addRecords('iller', sampleIller);
      refreshTables();
      setReady(true);
      run(sampleQuery);
    });
    return () => {
      alive = false;
      db.current?.close();
      db.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !input) return;
    if (input.files?.length) void addFiles(input.files);
    else if (input.text) {
      if (/^\s*(select|with|create|insert|update|delete)\s/i.test(input.text)) {
        setSql(input.text);
      } else {
        // pasted CSV/JSON from another tool becomes a table
        const blob = new File([input.text], input.type === 'json' ? 'veri.json' : 'veri.csv');
        void addFiles([blob]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, ready]);

  const cols = result?.columns ?? [];
  const rows = result?.values ?? [];
  const numeric = cols.map((_, j) => rows.length > 0 && rows.slice(0, 50).every((r) => r[j] === null || typeof r[j] === 'number'));
  const exportDb = () => db.current && downloadBlob(new Blob([db.current.export() as Uint8Array<ArrayBuffer>], { type: 'application/x-sqlite3' }), 'toolbox.sqlite');

  return (
    <ToolBody>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[240px_1fr]">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel
            label={tr ? 'Tablolar' : 'Tables'}
            actions={
              <Button variant="ghost" onClick={exportDb} disabled={!tables.length}>
                .sqlite
              </Button>
            }
            className="min-h-0 flex-1"
            bodyClassName="overflow-auto p-1.5"
          >
            {tables.map((t) => (
              <details key={t.name} open={tables.length <= 3} className="group rounded-md">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-surface-2">
                  <Table2 size={13} className="text-accent" />
                  <span className="truncate font-mono">{t.name}</span>
                  <span className="ml-auto font-mono text-2xs text-faint">{t.rows.toLocaleString(lang)}</span>
                  <IconButton
                    label={tr ? 'Tabloyu sil' : 'Drop table'}
                    className="size-5 opacity-0 group-hover:opacity-100"
                    onClick={(e) => {
                      e.preventDefault();
                      db.current?.run(`DROP TABLE "${t.name}"`);
                      refreshTables();
                    }}
                  >
                    <Trash2 size={11} />
                  </IconButton>
                </summary>
                <div className="mb-1 ml-7 flex flex-col">
                  {t.columns.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSql(`${sql}${/\s$/.test(sql) ? '' : ' '}${c.name}`)}
                      className="flex justify-between rounded px-1.5 py-0.5 text-left font-mono text-2xs text-muted hover:bg-surface-2 hover:text-fg"
                    >
                      {c.name}
                      <span className="text-faint">{c.type.toLowerCase()}</span>
                    </button>
                  ))}
                </div>
              </details>
            ))}
          </Panel>
          <DropZone
            multiple
            accept=".csv,.tsv,.json,.xlsx,.xls,.ods,.sqlite,.sqlite3,.db"
            onFiles={(f) => void addFiles(f)}
            className="py-4"
            hint={tr ? 'CSV, JSON, Excel veya .sqlite bırak' : 'Drop CSV, JSON, Excel or .sqlite'}
          />
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Panel
            label="SQL"
            actions={
              <Button variant="accent" onClick={() => run()} disabled={!ready}>
                <Play size={12} /> {tr ? 'Çalıştır' : 'Run'} <Kbd>Ctrl ↵</Kbd>
              </Button>
            }
            className="shrink-0"
          >
            <CodeArea
              value={sql} data-demo={demo || undefined}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  // run the selection if there is one
                  const el = e.currentTarget;
                  run(el.selectionStart !== el.selectionEnd ? sql.slice(el.selectionStart, el.selectionEnd) : sql);
                }
              }}
              className="min-h-48 resize-y"
              rows={10}
            />
          </Panel>
          <Panel
            label={tr ? 'Sonuç' : 'Result'}
            actions={
              result && (
                <>
                  <CopyButton text={() => toCsv(cols, rows)} compact />
                  <Button variant="ghost" onClick={() => downloadBlob(toCsv(cols, rows), 'sonuc.csv', 'text/csv')}>
                    CSV
                  </Button>
                  <Button variant="ghost" onClick={() => downloadBlob(toJson(cols, rows), 'sonuc.json', 'application/json')}>
                    JSON
                  </Button>
                  <SendTo payload={() => ({ type: 'table', text: toCsv(cols, rows) })} />
                </>
              )
            }
            className="min-h-48 flex-1"
            bodyClassName="overflow-auto"
          >
            {error ? (
              <div className="p-3 font-mono text-xs text-err">{error}</div>
            ) : !ready ? (
              <Empty>{tr ? 'SQLite yükleniyor…' : 'Loading SQLite…'}</Empty>
            ) : !result ? (
              <Empty>
                {changes !== null ? `${changes} ${tr ? 'satır etkilendi' : 'rows affected'}` : tr ? 'Sorgu sonuç döndürmedi.' : 'The query returned no rows.'}
              </Empty>
            ) : (
              <table className="w-full border-separate border-spacing-0 font-mono text-xs">
                <thead className="sticky top-0 z-10 bg-surface-2">
                  <tr>
                    <th className="border-b border-line px-2 py-1.5 text-right font-normal text-faint">#</th>
                    {cols.map((c, j) => (
                      <th key={c} className={cx('border-b border-line px-3 py-1.5 font-medium', numeric[j] ? 'text-right' : 'text-left')}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, MAX_SHOWN).map((r, i) => (
                    <tr key={i} className="hover:bg-surface-2/50">
                      <td className="border-b border-line px-2 py-1 text-right text-faint">{i + 1}</td>
                      {r.map((v, j) => (
                        <td
                          key={j}
                          className={cx(
                            'max-w-80 truncate border-b border-line px-3 py-1',
                            typeof v === 'number' && 'text-right tabular-nums',
                            v === null && 'text-faint italic',
                          )}
                        >
                          {v === null ? 'NULL' : v instanceof Uint8Array ? `<${v.length} B>` : typeof v === 'number' ? v.toLocaleString(lang) : String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
          <Status
            tone={error ? 'err' : undefined}
            items={[
              result && `${rows.length.toLocaleString(lang)} ${tr ? 'satır' : 'rows'}${rows.length > MAX_SHOWN ? ` (${tr ? 'ilk' : 'first'} ${MAX_SHOWN})` : ''}`,
              ms !== null && `${ms.toFixed(1)} ms`,
              'SQLite',
            ]}
          />
        </div>
      </div>
    </ToolBody>
  );
}
