import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { useI18n } from '@/lib/i18n';
import { Button, cx, downloadBlob, DropZone, Empty, Panel, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';

const MAX_ROWS = 2000;

const colLetter = (i: number) => XLSX.utils.encode_col(i);

export default function ExcelStudio({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [wb, setWb] = useState<XLSX.WorkBook | null>(null);
  const [name, setName] = useState('');
  const [sheet, setSheet] = useState('');
  const [header, setHeader] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const open = async (f: File) => {
    try {
      const book = XLSX.read(await f.arrayBuffer(), { cellDates: true });
      setWb(book);
      setSheet(book.SheetNames[0]);
      setName(f.name.replace(/\.\w+$/, ''));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    if (input?.files?.[0]) void open(input.files[0]);
    else if (input?.text) {
      // CSV/JSON handed over from another tool → build a workbook from it
      try {
        const book = XLSX.utils.book_new();
        const ws =
          input.type === 'json'
            ? XLSX.utils.json_to_sheet([JSON.parse(input.text)].flat())
            : XLSX.read(input.text, { type: 'string' }).Sheets.Sheet1;
        XLSX.utils.book_append_sheet(book, ws, 'Sayfa1');
        setWb(book);
        setSheet('Sayfa1');
        setName('veri');
      } catch (e) {
        setError((e as Error).message);
      }
    }
  }, [input]);

  const ws = wb?.Sheets[sheet];
  const grid = useMemo(() => (ws ? XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: false }) : []), [ws]);
  const width = Math.max(0, ...grid.slice(0, 200).map((r) => r.length));

  const exportAs = (kind: 'csv' | 'json' | 'xlsx' | 'tsv') => {
    if (!ws || !wb) return;
    if (kind === 'xlsx') {
      const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
      return downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${name}.xlsx`);
    }
    if (kind === 'json') return downloadBlob(JSON.stringify(XLSX.utils.sheet_to_json(ws, { header: header ? undefined : 1, defval: null }), null, 2), `${name}-${sheet}.json`, 'application/json');
    return downloadBlob(XLSX.utils.sheet_to_csv(ws, { FS: kind === 'tsv' ? '\t' : ',' }), `${name}-${sheet}.${kind}`, 'text/csv');
  };

  if (!wb) {
    return (
      <ToolBody>
        <DropZone
          accept=".xlsx,.xlsm,.xls,.ods,.csv,.numbers"
          onFiles={(f) => void open(f[0])}
          className="flex-1 py-16"
          hint={tr ? 'Excel, ODS veya CSV dosyası bırak' : 'Drop an Excel, ODS or CSV file'}
        />
        {error && <p className="font-mono text-xs text-err">{error}</p>}
      </ToolBody>
    );
  }

  return (
    <ToolBody>
      <Toolbar>
        <span className="text-xs text-muted">{name}</span>
        <Toggle checked={header} onChange={setHeader} label={tr ? 'İlk satır başlık' : 'First row is header'} />
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" onClick={() => exportAs('csv')}>CSV</Button>
          <Button variant="ghost" onClick={() => exportAs('tsv')}>TSV</Button>
          <Button variant="ghost" onClick={() => exportAs('json')}>JSON</Button>
          <Button variant="ghost" onClick={() => exportAs('xlsx')}>XLSX</Button>
          <SendTo payload={() => (ws ? { type: 'table', text: XLSX.utils.sheet_to_csv(ws) } : null)} />
          <Button variant="ghost" onClick={() => setWb(null)}>{tr ? 'Kapat' : 'Close'}</Button>
        </div>
      </Toolbar>
      <Panel className="min-h-0 flex-1" bodyClassName="overflow-auto">
        {grid.length === 0 ? (
          <Empty>{tr ? 'Bu sayfa boş.' : 'This sheet is empty.'}</Empty>
        ) : (
          <table className="border-separate border-spacing-0 font-mono text-xs">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="sticky left-0 z-20 border-b border-r border-line bg-surface-2 px-2 py-1" />
                {Array.from({ length: width }, (_, i) => (
                  <th key={i} className="min-w-20 border-b border-r border-line bg-surface-2 px-2 py-1 font-normal text-faint">
                    {colLetter(i)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.slice(0, MAX_ROWS).map((row, r) => (
                <tr key={r} className={cx(header && r === 0 && 'font-semibold')}>
                  <td className="sticky left-0 border-b border-r border-line bg-surface-2 px-2 py-1 text-right text-faint">{r + 1}</td>
                  {Array.from({ length: width }, (_, c) => (
                    <td key={c} className={cx('max-w-72 truncate border-b border-r border-line px-2 py-1', header && r === 0 && 'bg-surface-2/60')}>
                      {String(row[c] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      {wb.SheetNames.length > 1 && (
        <div className="flex gap-1 overflow-x-auto">
          {wb.SheetNames.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSheet(s)}
              className={cx(
                'h-7 shrink-0 rounded-md px-3 text-xs transition-colors',
                s === sheet ? 'bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--line-strong)]' : 'text-muted hover:text-fg',
              )}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <Status
        tone={error ? 'err' : undefined}
        items={[
          error,
          `${grid.length.toLocaleString(lang)} ${tr ? 'satır' : 'rows'} × ${width} ${tr ? 'sütun' : 'columns'}`,
          grid.length > MAX_ROWS && `${tr ? 'İlk' : 'First'} ${MAX_ROWS} ${tr ? 'satır gösteriliyor' : 'rows shown'}`,
          `${wb.SheetNames.length} ${tr ? 'sayfa' : 'sheets'}`,
        ]}
      />
    </ToolBody>
  );
}
