import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpAZ,
  BarChart3,
  Bold,
  Italic,
  PaintBucket,
  Plus,
  Redo2,
  Sigma,
  Snowflake,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { saveFile } from '@/lib/jobs';
import { CraftApp, MenuBar, Sep, ToolBtn, useHistory, type Menu } from '@/design/craft';
import { cx, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { addr, Calc, colName, formatValue, FUNCTIONS, isErr, parseAddr, shiftFormula, type NumFmt, type Value } from './formula';

interface CellFmt {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  align?: 'left' | 'center' | 'right';
  num?: NumFmt;
  bg?: string;
  color?: string;
}
interface Sheet {
  name: string;
  cells: Record<string, string>;
  fmt: Record<string, CellFmt>;
  colW: Record<number, number>;
  rows: number;
  cols: number;
  freeze?: boolean;
}
export interface GridDoc {
  sheets: Sheet[];
  active: number;
}

const ROW_H = 24;
/** Readable text colour on a filled cell (fills are light or dark regardless of the app theme). */
const inkOn = (bg: string) => {
  const n = parseInt(bg.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 150 ? '#1a1a1a' : '#f5f5f5';
};
const HEAD_W = 44;
const DEF_W = 96;
const newSheet = (name: string, cells: Record<string, string> = {}, fmt: Record<string, CellFmt> = {}): Sheet => ({ name, cells, fmt, colW: {}, rows: 200, cols: 26 });

const TEMPLATES = [
  { id: 'blank', name: { tr: 'Boş tablo', en: 'Blank sheet' }, make: (): GridDoc => ({ sheets: [newSheet('Sayfa1')], active: 0 }) },
  {
    id: 'budget',
    name: { tr: 'Aylık bütçe', en: 'Monthly budget' },
    make: (): GridDoc => ({
      sheets: [
        newSheet(
          'Bütçe',
          {
            A1: 'Kalem', B1: 'Planlanan', C1: 'Gerçekleşen', D1: 'Fark',
            A2: 'Kira', B2: '15000', C2: '15000', A3: 'Market', B3: '6000', C3: '7240', A4: 'Faturalar', B4: '2500', C4: '2310', A5: 'Ulaşım', B5: '1500', C5: '1820', A6: 'Eğlence', B6: '2000', C6: '1350',
            A8: 'Toplam', B8: '=SUM(B2:B6)', C8: '=SUM(C2:C6)', D8: '=B8-C8',
            ...Object.fromEntries([2, 3, 4, 5, 6].map((r) => [`D${r}`, `=B${r}-C${r}`])),
          },
          {
            A1: { b: true, bg: '#e8f0fe' }, B1: { b: true, bg: '#e8f0fe' }, C1: { b: true, bg: '#e8f0fe' }, D1: { b: true, bg: '#e8f0fe' },
            A8: { b: true }, B8: { b: true, num: 'currency' }, C8: { b: true, num: 'currency' }, D8: { b: true, num: 'currency' },
            ...Object.fromEntries(['B', 'C', 'D'].flatMap((c) => [2, 3, 4, 5, 6].map((r) => [`${c}${r}`, { num: 'currency' as NumFmt }]))),
          },
        ),
      ],
      active: 0,
    }),
  },
  {
    id: 'grades',
    name: { tr: 'Not çizelgesi', en: 'Grade sheet' },
    make: (): GridDoc => ({
      sheets: [
        newSheet(
          'Notlar',
          {
            A1: 'Öğrenci', B1: 'Vize', C1: 'Final', D1: 'Ortalama', E1: 'Durum',
            A2: 'Ali', B2: '65', C2: '80', A3: 'Ayşe', B3: '90', C3: '85', A4: 'Mehmet', B4: '40', C4: '55',
            ...Object.fromEntries([2, 3, 4].flatMap((r) => [[`D${r}`, `=ROUND(B${r}*0.4+C${r}*0.6,1)`], [`E${r}`, `=IF(D${r}>=50,"Geçti","Kaldı")`]])),
            A6: 'Sınıf ort.', D6: '=AVERAGE(D2:D4)',
          },
          { A1: { b: true }, B1: { b: true }, C1: { b: true }, D1: { b: true }, E1: { b: true }, A6: { b: true }, D6: { b: true, num: 'number' } },
        ),
      ],
      active: 0,
    }),
  },
];

async function importFile(f: File): Promise<{ title: string; doc: GridDoc } | null> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await f.arrayBuffer(), { cellFormula: true, cellDates: false });
  const sheets: Sheet[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const cells: Record<string, string> = {};
    const fmt: Record<string, CellFmt> = {};
    const ref = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : { e: { r: 0, c: 0 } };
    for (const k of Object.keys(ws)) {
      if (k.startsWith('!')) continue;
      const c = ws[k] as { v?: unknown; f?: string; t?: string; z?: string };
      cells[k] = c.f ? `=${c.f}` : c.v == null ? '' : String(c.v);
      if (c.z && /%/.test(c.z)) fmt[k] = { num: 'percent' };
      else if (c.z && /[dmy]{2}/i.test(c.z)) fmt[k] = { num: 'date' };
    }
    return { ...newSheet(name, cells, fmt), rows: Math.max(200, ref.e.r + 50), cols: Math.max(26, ref.e.c + 5) };
  });
  return { title: f.name.replace(/\.[^.]+$/, ''), doc: { sheets, active: 0 } };
}

export default function GridCraft({ input }: ToolProps) {
  const incoming = useMemo(() => {
    if (input?.files) return input.files;
    if (input?.text) return [new File([input.text], 'pasted.csv', { type: 'text/csv' })];
    return undefined;
  }, [input]);
  return (
    <ToolBody>
      <CraftApp<GridDoc> app="gridcraft" icon={<Table2 size={16} />} name="GridCraft" templates={TEMPLATES} accept=".xlsx,.xls,.ods,.csv,.tsv" importFile={importFile} incoming={incoming}>
        {({ doc, setDoc, title }) => <SheetEditor doc={doc} setDoc={setDoc} title={title} />}
      </CraftApp>
    </ToolBody>
  );
}

interface Sel {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}
const norm = (s: Sel) => ({ r0: Math.min(s.r0, s.r1), r1: Math.max(s.r0, s.r1), c0: Math.min(s.c0, s.c1), c1: Math.max(s.c0, s.c1) });

function SheetEditor({ doc, setDoc, title }: { doc: GridDoc; setDoc: (d: GridDoc | ((p: GridDoc) => GridDoc)) => void; title: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const locale = tr ? 'tr-TR' : 'en-US';
  const sh = doc.sheets[doc.active] ?? doc.sheets[0];
  const setSheet = (s: Sheet) => setDoc((d) => ({ ...d, sheets: d.sheets.map((x, i) => (i === d.active ? s : x)) }));
  const hist = useHistory(sh, setSheet);
  const [sel, setSel] = useState<Sel>({ r0: 0, c0: 0, r1: 0, c1: 0 });
  const [edit, setEdit] = useState<{ text: string; inBar: boolean } | null>(null);
  const [scroll, setScroll] = useState({ top: 0, h: 600 });
  const [chart, setChart] = useState<'bar' | 'line' | 'pie' | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const cellInput = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  const clip = useRef<{ r: number; c: number; data: string[][]; cut: boolean; tsv: string } | null>(null);

  const calc = useMemo(() => new Calc({ get: (a) => sh.cells[a] }), [sh.cells]);
  const val = (a: string): Value => calc.value(a);
  const cw = (c: number) => sh.colW[c] ?? DEF_W;
  const colX = useMemo(() => {
    const xs = [0];
    for (let c = 0; c < sh.cols; c++) xs.push(xs[c] + (sh.colW[c] ?? DEF_W));
    return xs;
  }, [sh.cols, sh.colW]);
  const cur = addr(sel.r0, sel.c0);
  const n = norm(sel);

  const commit = (cells: Record<string, string>, fmt = sh.fmt, extra: Partial<Sheet> = {}) => hist.commit({ ...sh, cells, fmt, ...extra });
  const setCell = (a: string, raw: string) => {
    const cells = { ...sh.cells };
    if (raw === '') delete cells[a];
    else cells[a] = raw;
    commit(cells);
  };
  const forSel = (fn: (a: string) => void) => {
    for (let r = n.r0; r <= n.r1; r++) for (let c = n.c0; c <= n.c1; c++) fn(addr(r, c));
  };
  const setFmt = (patch: Partial<CellFmt> | ((f: CellFmt) => Partial<CellFmt>)) => {
    const fmt = { ...sh.fmt };
    forSel((a) => (fmt[a] = { ...fmt[a], ...(typeof patch === 'function' ? patch(fmt[a] ?? {}) : patch) }));
    commit(sh.cells, fmt);
  };
  const move = (dr: number, dc: number, extend = false) => {
    const r = Math.max(0, Math.min(sh.rows - 1, (extend ? sel.r1 : sel.r0) + dr));
    const c = Math.max(0, Math.min(sh.cols - 1, (extend ? sel.c1 : sel.c0) + dc));
    setSel(extend ? { ...sel, r1: r, c1: c } : { r0: r, c0: c, r1: r, c1: c });
    // keep the active cell visible
    const el = box.current;
    if (el) {
      const y = r * ROW_H;
      if (y < el.scrollTop) el.scrollTop = y;
      if (y + ROW_H * 2 > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW_H * 2 - el.clientHeight;
      const x = colX[c];
      if (x < el.scrollLeft) el.scrollLeft = x;
      if (x + cw(c) + HEAD_W > el.scrollLeft + el.clientWidth) el.scrollLeft = x + cw(c) + HEAD_W - el.clientWidth;
    }
    if (r >= sh.rows - 5) setSheet({ ...sh, rows: sh.rows + 100 });
  };
  const finishEdit = (dr = 1, dc = 0) => {
    if (!edit) return;
    setCell(cur, edit.text);
    setEdit(null);
    move(dr, dc);
    box.current?.focus();
  };

  const copy = (cut: boolean) => {
    const data: string[][] = [];
    for (let r = n.r0; r <= n.r1; r++) {
      const row: string[] = [];
      for (let c = n.c0; c <= n.c1; c++) row.push(sh.cells[addr(r, c)] ?? '');
      data.push(row);
    }
    const tsv = data.map((row, i) => row.map((raw, j) => (raw.startsWith('=') ? formatValue(val(addr(n.r0 + i, n.c0 + j)), 'general', locale) : raw)).join('\t')).join('\n');
    clip.current = { r: n.r0, c: n.c0, data, cut, tsv };
    void navigator.clipboard?.writeText(tsv);
  };
  const paste = async () => {
    const text = (await navigator.clipboard?.readText().catch(() => '')) ?? '';
    const cells = { ...sh.cells };
    const internal = clip.current;
    // our own copy: paste the formulas, shifted to the new place; anything else pastes as values
    if (internal && text === internal.tsv) {
      const dr = n.r0 - internal.r;
      const dc = n.c0 - internal.c;
      internal.data.forEach((row, i) =>
        row.forEach((raw, j) => {
          const a = addr(n.r0 + i, n.c0 + j);
          if (raw === '') delete cells[a];
          else cells[a] = shiftFormula(raw, dr, dc);
        }),
      );
      if (internal.cut) internal.data.forEach((row, i) => row.forEach((_, j) => { const a = addr(internal.r + i, internal.c + j); if (!(n.r0 <= internal.r + i && internal.r + i < n.r0 + internal.data.length && n.c0 <= internal.c + j && internal.c + j < n.c0 + row.length)) delete cells[a]; }));
    } else if (text) {
      text.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach((line, i) =>
        line.split('\t').forEach((v, j) => {
          const a = addr(n.r0 + i, n.c0 + j);
          if (v === '') delete cells[a];
          else cells[a] = v;
        }),
      );
    }
    commit(cells);
  };
  const clearSel = () => {
    const cells = { ...sh.cells };
    forSel((a) => delete cells[a]);
    commit(cells);
  };
  const fillDown = () => {
    const cells = { ...sh.cells };
    for (let c = n.c0; c <= n.c1; c++) {
      const src = sh.cells[addr(n.r0, c)];
      for (let r = n.r0 + 1; r <= n.r1; r++) {
        if (src === undefined) delete cells[addr(r, c)];
        else cells[addr(r, c)] = shiftFormula(src, r - n.r0, 0);
      }
    }
    commit(cells);
  };
  const autosum = () => {
    let r = n.r0 - 1;
    while (r >= 0 && typeof val(addr(r, n.c0)) === 'number') r--;
    if (r < n.r0 - 1) setCell(cur, `=SUM(${addr(r + 1, n.c0)}:${addr(n.r0 - 1, n.c0)})`);
    else setEdit({ text: '=SUM(', inBar: false });
  };
  /** Insert or remove rows/columns, rewriting every cell address and formula. */
  const restructure = (axis: 'row' | 'col', at: number, delta: number) => {
    const cells: Record<string, string> = {};
    const fmt: Record<string, CellFmt> = {};
    const remap = (a: string) => {
      const p = parseAddr(a)!;
      const i = axis === 'row' ? p.r : p.c;
      if (delta < 0 && i >= at && i < at - delta) return null;
      const ni = i >= at ? i + delta : i;
      return axis === 'row' ? addr(ni, p.c) : addr(p.r, ni);
    };
    const fixRefs = (raw: string) =>
      raw.startsWith('=')
        ? raw.replace(/("(?:[^"]|"")*")|(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(])/gi, (_m, s, d1, col, d2, row) => {
            if (s) return s;
            const t = remap(`${col}${row}`.toUpperCase());
            if (!t) return '#REF!';
            const q = parseAddr(t)!;
            return `${d1}${colName(q.c)}${d2}${q.r + 1}`;
          })
        : raw;
    for (const [a, raw] of Object.entries(sh.cells)) {
      const t = remap(a);
      if (t) cells[t] = fixRefs(raw);
    }
    for (const [a, f] of Object.entries(sh.fmt)) {
      const t = remap(a);
      if (t) fmt[t] = f;
    }
    commit(cells, fmt, axis === 'row' ? { rows: Math.max(1, sh.rows + delta) } : { cols: Math.max(1, sh.cols + delta) });
  };
  const sortBy = (asc: boolean) => {
    const c = sel.c0;
    // the block of rows around the selection that has data, below a header row
    let last = 0;
    for (const a of Object.keys(sh.cells)) last = Math.max(last, parseAddr(a)!.r);
    const r0 = n.r0 === n.r1 ? 1 : n.r0;
    const r1 = n.r0 === n.r1 ? last : n.r1;
    const rows = [];
    for (let r = r0; r <= r1; r++) {
      const row: Record<number, string> = {};
      for (let cc = 0; cc < sh.cols; cc++) if (sh.cells[addr(r, cc)] !== undefined) row[cc] = sh.cells[addr(r, cc)];
      rows.push({ key: val(addr(r, c)), row });
    }
    rows.sort((a, b) => {
      const x = a.key, y = b.key;
      if (x === null) return 1;
      if (y === null) return -1;
      const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), locale);
      return asc ? cmp : -cmp;
    });
    const cells = { ...sh.cells };
    for (let r = r0; r <= r1; r++) for (let cc = 0; cc < sh.cols; cc++) delete cells[addr(r, cc)];
    rows.forEach((x, i) => Object.entries(x.row).forEach(([cc, raw]) => (cells[addr(r0 + i, +cc)] = raw)));
    commit(cells);
  };

  const exportXlsx = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    for (const s of doc.sheets) {
      const c2 = new Calc({ get: (a) => s.cells[a] });
      const ws: Record<string, unknown> = {};
      let maxR = 0, maxC = 0;
      for (const [a, raw] of Object.entries(s.cells)) {
        const p = parseAddr(a)!;
        maxR = Math.max(maxR, p.r);
        maxC = Math.max(maxC, p.c);
        const v = c2.value(a);
        const cell: Record<string, unknown> = typeof v === 'number' ? { t: 'n', v } : typeof v === 'boolean' ? { t: 'b', v } : isErr(v) ? { t: 'e', v: 0, w: v.code } : { t: 's', v: v ?? '' };
        if (raw.startsWith('=')) cell.f = raw.slice(1);
        const f = s.fmt[a]?.num;
        if (f === 'percent') cell.z = '0.00%';
        else if (f === 'date') cell.z = 'dd.mm.yyyy';
        else if (f === 'currency') cell.z = '#,##0.00 ₺';
        else if (f === 'number') cell.z = '#,##0.00';
        ws[a] = cell;
      }
      ws['!ref'] = `A1:${addr(maxR, maxC)}`;
      ws['!cols'] = Array.from({ length: maxC + 1 }, (_, c) => ({ wpx: s.colW[c] ?? DEF_W }));
      XLSX.utils.book_append_sheet(wb, ws as never, s.name.slice(0, 31));
    }
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    await saveFile(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${title || 'sheet'}.xlsx`);
  };
  const exportCsv = async () => {
    let maxR = 0, maxC = 0;
    for (const a of Object.keys(sh.cells)) {
      const p = parseAddr(a)!;
      maxR = Math.max(maxR, p.r);
      maxC = Math.max(maxC, p.c);
    }
    const q = (s: string) => (/[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const rows = Array.from({ length: maxR + 1 }, (_, r) => Array.from({ length: maxC + 1 }, (_, c) => { const v = val(addr(r, c)); return q(v === null ? '' : isErr(v) ? v.code : String(v)); }).join(','));
    await saveFile(new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv' }), `${title || 'sheet'} - ${sh.name}.csv`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (edit) return;
    const k = e.key;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && k.toLowerCase() === 'z') return e.preventDefault(), hist.undo();
    if (ctrl && k.toLowerCase() === 'y') return e.preventDefault(), hist.redo();
    if (ctrl && k.toLowerCase() === 'c') return e.preventDefault(), copy(false);
    if (ctrl && k.toLowerCase() === 'x') return e.preventDefault(), copy(true);
    if (ctrl && k.toLowerCase() === 'v') return e.preventDefault(), void paste();
    if (ctrl && k.toLowerCase() === 'b') return e.preventDefault(), setFmt((f) => ({ b: !f.b }));
    if (ctrl && k.toLowerCase() === 'i') return e.preventDefault(), setFmt((f) => ({ i: !f.i }));
    if (ctrl && k.toLowerCase() === 'u') return e.preventDefault(), setFmt((f) => ({ u: !f.u }));
    if (ctrl && k.toLowerCase() === 'd') return e.preventDefault(), fillDown();
    if (ctrl && k.toLowerCase() === 'a') return e.preventDefault(), setSel({ r0: 0, c0: 0, r1: sh.rows - 1, c1: sh.cols - 1 });
    const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (arrows[k]) return e.preventDefault(), move(arrows[k][0] * (ctrl ? 20 : 1), arrows[k][1] * (ctrl ? 5 : 1), e.shiftKey);
    if (k === 'Tab') return e.preventDefault(), move(0, e.shiftKey ? -1 : 1);
    if (k === 'Enter') return e.preventDefault(), setEdit({ text: sh.cells[cur] ?? '', inBar: false });
    if (k === 'F2') return e.preventDefault(), setEdit({ text: sh.cells[cur] ?? '', inBar: false });
    if (k === 'Delete' || k === 'Backspace') return e.preventDefault(), clearSel();
    if (k.length === 1 && !ctrl && !e.altKey) {
      e.preventDefault();
      setEdit({ text: k, inBar: false });
    }
  };
  useEffect(() => {
    if (edit && !edit.inBar) cellInput.current?.focus();
  }, [edit?.inBar, !!edit]); // eslint-disable-line react-hooks/exhaustive-deps

  // status bar stats
  const stats = useMemo(() => {
    let sum = 0, count = 0, nums = 0;
    for (let r = n.r0; r <= Math.min(n.r1, n.r0 + 2000); r++)
      for (let c = n.c0; c <= n.c1; c++) {
        const v = val(addr(r, c));
        if (v !== null) count++;
        if (typeof v === 'number') (sum += v), nums++;
      }
    return { sum, count, avg: nums ? sum / nums : 0, nums };
  }, [n.r0, n.r1, n.c0, n.c1, calc]); // eslint-disable-line react-hooks/exhaustive-deps

  const first = Math.max(0, Math.floor(scroll.top / ROW_H) - 5);
  const last = Math.min(sh.rows - 1, first + Math.ceil(scroll.h / ROW_H) + 10);
  const totalW = colX[sh.cols];
  const f = sh.fmt[cur] ?? {};
  const hint = edit?.text.startsWith('=') ? FUNCTIONS.filter((fn) => fn.startsWith((edit.text.match(/([A-Z]+)$/i)?.[1] ?? '#').toUpperCase())).slice(0, 6) : [];

  const menus: Menu[] = [
    {
      label: tr ? 'Dosya' : 'File',
      items: [
        { label: tr ? 'Excel (.xlsx) olarak kaydet' : 'Save as Excel (.xlsx)', run: () => void exportXlsx() },
        { label: tr ? 'Bu sayfayı CSV olarak kaydet' : 'Save this sheet as CSV', run: () => void exportCsv() },
      ],
    },
    {
      label: tr ? 'Düzen' : 'Edit',
      items: [
        { label: tr ? 'Geri al' : 'Undo', keys: 'Ctrl Z', run: hist.undo, disabled: !hist.canUndo },
        { label: tr ? 'Yinele' : 'Redo', keys: 'Ctrl Y', run: hist.redo, disabled: !hist.canRedo },
        'sep',
        { label: tr ? 'Kes' : 'Cut', keys: 'Ctrl X', run: () => copy(true) },
        { label: tr ? 'Kopyala' : 'Copy', keys: 'Ctrl C', run: () => copy(false) },
        { label: tr ? 'Yapıştır' : 'Paste', keys: 'Ctrl V', run: () => void paste() },
        { label: tr ? 'Aşağı doldur' : 'Fill down', keys: 'Ctrl D', run: fillDown },
        { label: tr ? 'Temizle' : 'Clear', keys: 'Del', run: clearSel },
      ],
    },
    {
      label: tr ? 'Ekle' : 'Insert',
      items: [
        { label: tr ? 'Üste satır ekle' : 'Row above', run: () => restructure('row', n.r0, 1) },
        { label: tr ? 'Alta satır ekle' : 'Row below', run: () => restructure('row', n.r1 + 1, 1) },
        { label: tr ? 'Sola sütun ekle' : 'Column left', run: () => restructure('col', n.c0, 1) },
        { label: tr ? 'Sağa sütun ekle' : 'Column right', run: () => restructure('col', n.c1 + 1, 1) },
        'sep',
        { label: tr ? 'Satırları sil' : 'Delete rows', run: () => restructure('row', n.r0, -(n.r1 - n.r0 + 1)) },
        { label: tr ? 'Sütunları sil' : 'Delete columns', run: () => restructure('col', n.c0, -(n.c1 - n.c0 + 1)) },
        'sep',
        { label: tr ? 'Grafik' : 'Chart', run: () => setChart('bar') },
        { label: tr ? 'Yeni sayfa' : 'New sheet', run: () => setDoc({ ...doc, sheets: [...doc.sheets, newSheet(`${tr ? 'Sayfa' : 'Sheet'}${doc.sheets.length + 1}`)], active: doc.sheets.length }) },
      ],
    },
    {
      label: tr ? 'Veri' : 'Data',
      items: [
        { label: tr ? 'A→Z sırala' : 'Sort A→Z', run: () => sortBy(true) },
        { label: tr ? 'Z→A sırala' : 'Sort Z→A', run: () => sortBy(false) },
        { label: tr ? 'Üst satırı dondur' : 'Freeze top row', checked: !!sh.freeze, run: () => setSheet({ ...sh, freeze: !sh.freeze }) },
      ],
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MenuBar menus={menus} />
      <div className="flex flex-wrap items-center gap-0.5 border-y border-line bg-sunken px-1 py-1">
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} onClick={hist.undo} disabled={!hist.canUndo}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} onClick={hist.redo} disabled={!hist.canRedo}>
          <Redo2 size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Kalın' : 'Bold'} active={f.b} onClick={() => setFmt({ b: !f.b })}>
          <Bold size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Eğik' : 'Italic'} active={f.i} onClick={() => setFmt({ i: !f.i })}>
          <Italic size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Altı çizili' : 'Underline'} active={f.u} onClick={() => setFmt({ u: !f.u })}>
          <Underline size={15} />
        </ToolBtn>
        <label className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-surface-2" title={tr ? 'Dolgu' : 'Fill'}>
          <PaintBucket size={15} style={{ color: f.bg }} className="text-muted" />
          <input type="color" className="sr-only" onChange={(e) => setFmt({ bg: e.target.value })} />
        </label>
        <label className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-surface-2" title={tr ? 'Yazı rengi' : 'Text colour'}>
          <span className="font-serif text-sm font-bold" style={{ color: f.color ?? 'var(--err)' }}>A</span>
          <input type="color" className="sr-only" onChange={(e) => setFmt({ color: e.target.value })} />
        </label>
        <ToolBtn label={tr ? 'Dolguyu kaldır' : 'Clear fill'} onClick={() => setFmt({ bg: undefined, color: undefined })}>
          <X size={13} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Sola' : 'Left'} active={f.align === 'left'} onClick={() => setFmt({ align: 'left' })}>
          <AlignLeft size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Ortala' : 'Center'} active={f.align === 'center'} onClick={() => setFmt({ align: 'center' })}>
          <AlignCenter size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Sağa' : 'Right'} active={f.align === 'right'} onClick={() => setFmt({ align: 'right' })}>
          <AlignRight size={15} />
        </ToolBtn>
        <Sep />
        <Select<NumFmt>
          className="w-32"
          value={f.num ?? 'general'}
          onChange={(v) => setFmt({ num: v })}
          options={[
            { value: 'general', label: tr ? 'Genel' : 'General' },
            { value: 'number', label: tr ? 'Sayı 0,00' : 'Number 0.00' },
            { value: 'int', label: tr ? 'Tam sayı' : 'Integer' },
            { value: 'currency', label: tr ? 'Para birimi' : 'Currency' },
            { value: 'percent', label: tr ? 'Yüzde' : 'Percent' },
            { value: 'date', label: tr ? 'Tarih' : 'Date' },
          ]}
        />
        <Sep />
        <ToolBtn label={tr ? 'Otomatik toplam' : 'AutoSum'} onClick={autosum}>
          <Sigma size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'A→Z' : 'Sort A→Z'} onClick={() => sortBy(true)}>
          <ArrowDownAZ size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Z→A' : 'Sort Z→A'} onClick={() => sortBy(false)}>
          <ArrowUpAZ size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Üst satırı dondur' : 'Freeze top row'} active={sh.freeze} onClick={() => setSheet({ ...sh, freeze: !sh.freeze })}>
          <Snowflake size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Grafik' : 'Chart'} active={!!chart} onClick={() => setChart(chart ? null : 'bar')}>
          <BarChart3 size={15} />
        </ToolBtn>
      </div>
      {/* formula bar */}
      <div className="relative flex items-center gap-2 border-b border-line px-2 py-1">
        <span className="w-16 font-mono text-2xs text-muted">{n.r0 === n.r1 && n.c0 === n.c1 ? cur : `${addr(n.r0, n.c0)}:${addr(n.r1, n.c1)}`}</span>
        <span className="font-serif text-sm italic text-faint">fx</span>
        <input
          value={edit ? edit.text : (sh.cells[cur] ?? '')}
          onFocus={() => !edit && setEdit({ text: sh.cells[cur] ?? '', inBar: true })}
          onChange={(e) => setEdit({ text: e.target.value, inBar: true })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.preventDefault(), finishEdit());
            if (e.key === 'Escape') (setEdit(null), box.current?.focus());
          }}
          onBlur={() => edit?.inBar && finishEdit(0)}
          className="min-w-0 flex-1 bg-transparent font-mono text-xs outline-none"
        />
        {hint.length > 0 && (
          <div className="absolute left-24 top-full z-30 mt-0.5 flex gap-1 rounded-md bg-surface p-1 shadow-pop">
            {hint.map((h) => (
              <button
                key={h}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setEdit((x) => x && { ...x, text: x.text.replace(/[A-Z]+$/i, '') + h + '(' })}
                className="rounded px-1.5 py-0.5 font-mono text-2xs hover:bg-accent hover:text-accent-fg"
              >
                {h}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1">
        {/* grid */}
        <div
          ref={box}
          tabIndex={0}
          onKeyDown={onKey}
          onScroll={(e) => setScroll({ top: e.currentTarget.scrollTop, h: e.currentTarget.clientHeight })}
          onMouseUp={() => (dragging.current = false)}
          className="relative min-h-0 flex-1 overflow-auto bg-surface outline-none"
          style={{ fontSize: 12 }}
        >
          <div style={{ width: totalW + HEAD_W, height: (sh.rows + 1) * ROW_H, position: 'relative' }}>
            {/* column headers */}
            <div className="sticky top-0 z-20 flex" style={{ height: ROW_H, width: totalW + HEAD_W }}>
              <div className="sticky left-0 z-10 shrink-0 border-b border-r border-line bg-sunken" style={{ width: HEAD_W }} />
              {Array.from({ length: sh.cols }, (_, c) => (
                <div
                  key={c}
                  onMouseDown={() => setSel({ r0: 0, r1: sh.rows - 1, c0: c, c1: c })}
                  className={cx('relative shrink-0 select-none border-b border-r border-line bg-sunken text-center font-mono text-2xs leading-6', c >= n.c0 && c <= n.c1 ? 'text-accent' : 'text-faint')}
                  style={{ width: cw(c) }}
                >
                  {colName(c)}
                  <span
                    className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-accent"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const x0 = e.clientX;
                      const w0 = cw(c);
                      const mv = (ev: MouseEvent) => setSheet({ ...sh, colW: { ...sh.colW, [c]: Math.max(30, w0 + ev.clientX - x0) } });
                      const up = () => (window.removeEventListener('mousemove', mv), window.removeEventListener('mouseup', up));
                      window.addEventListener('mousemove', mv);
                      window.addEventListener('mouseup', up);
                    }}
                  />
                </div>
              ))}
            </div>
            {Array.from({ length: last - first + 1 }, (_, i) => first + i)
              .filter((r) => !(sh.freeze && r === 0))
              .concat(sh.freeze ? [0] : [])
              .map((r) => (
                <div
                  key={r}
                  className={cx('absolute left-0 flex', sh.freeze && r === 0 && 'sticky z-10')}
                  style={sh.freeze && r === 0 ? { top: ROW_H, height: ROW_H } : { top: (r + 1) * ROW_H, height: ROW_H }}
                >
                  <div
                    onMouseDown={() => setSel({ r0: r, r1: r, c0: 0, c1: sh.cols - 1 })}
                    className={cx('sticky left-0 z-[5] shrink-0 select-none border-b border-r border-line bg-sunken text-center font-mono text-2xs leading-6', r >= n.r0 && r <= n.r1 ? 'text-accent' : 'text-faint')}
                    style={{ width: HEAD_W }}
                  >
                    {r + 1}
                  </div>
                  {Array.from({ length: sh.cols }, (_, c) => {
                    const a = addr(r, c);
                    const v = val(a);
                    const fm = sh.fmt[a] ?? {};
                    const inSel = r >= n.r0 && r <= n.r1 && c >= n.c0 && c <= n.c1;
                    const active = r === sel.r0 && c === sel.c0;
                    const right = fm.align ? fm.align === 'right' : typeof v === 'number';
                    return (
                      <div
                        key={c}
                        onMouseDown={(e) => {
                          if (edit && edit.text.startsWith('=') && !active) {
                            // clicking a cell while typing a formula inserts its address
                            e.preventDefault();
                            setEdit({ ...edit, text: edit.text + a });
                            return;
                          }
                          if (edit) finishEdit(0);
                          dragging.current = true;
                          box.current?.focus();
                          setSel(e.shiftKey ? { ...sel, r1: r, c1: c } : { r0: r, c0: c, r1: r, c1: c });
                        }}
                        onMouseEnter={() => dragging.current && setSel((s) => ({ ...s, r1: r, c1: c }))}
                        onDoubleClick={() => setEdit({ text: sh.cells[a] ?? '', inBar: false })}
                        className={cx('relative shrink-0 overflow-hidden whitespace-nowrap border-b border-r border-line/70 px-1.5 leading-6', inSel && !active && 'bg-accent-soft', isErr(v) && 'text-err')}
                        style={{
                          width: cw(c),
                          background: inSel && !active ? undefined : fm.bg,
                          color: isErr(v) ? undefined : (fm.color ?? (fm.bg ? inkOn(fm.bg) : undefined)),
                          fontWeight: fm.b ? 700 : undefined,
                          fontStyle: fm.i ? 'italic' : undefined,
                          textDecoration: fm.u ? 'underline' : undefined,
                          textAlign: fm.align ?? (right ? 'right' : 'left'),
                        }}
                      >
                        {active && edit && !edit.inBar ? (
                          <input
                            ref={cellInput}
                            value={edit.text}
                            onChange={(e) => setEdit({ text: e.target.value, inBar: false })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') (e.preventDefault(), finishEdit(e.shiftKey ? -1 : 1));
                              else if (e.key === 'Tab') (e.preventDefault(), finishEdit(0, e.shiftKey ? -1 : 1));
                              else if (e.key === 'Escape') (setEdit(null), box.current?.focus());
                            }}
                            onBlur={() => finishEdit(0)}
                            className="absolute inset-0 z-10 w-full bg-surface px-1.5 font-mono text-xs outline outline-2 outline-accent"
                          />
                        ) : (
                          formatValue(v, fm.num, locale)
                        )}
                        {active && !edit && <span className="pointer-events-none absolute inset-0 outline outline-2 -outline-offset-1 outline-accent" />}
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </div>
        {chart && <ChartPanel sh={sh} sel={n} val={val} kind={chart} setKind={setChart} tr={tr} />}
      </div>
      {/* sheet tabs + status */}
      <div className="flex items-center gap-1 border-t border-line bg-sunken px-1 py-1">
        {doc.sheets.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setDoc({ ...doc, active: i })}
            onDoubleClick={() => {
              const name = prompt(tr ? 'Sayfa adı' : 'Sheet name', s.name);
              if (name) setDoc({ ...doc, sheets: doc.sheets.map((x, j) => (j === i ? { ...x, name } : x)) });
            }}
            onContextMenu={(e) => {
              if (doc.sheets.length < 2) return;
              e.preventDefault();
              e.stopPropagation();
              if (confirm(tr ? `“${s.name}” silinsin mi?` : `Delete “${s.name}”?`)) setDoc({ sheets: doc.sheets.filter((_, j) => j !== i), active: 0 });
            }}
            className={cx('rounded-md px-3 py-1 text-xs', i === doc.active ? 'bg-surface text-fg shadow-[inset_0_-2px_0_var(--accent)]' : 'text-muted hover:bg-surface-2')}
          >
            {s.name}
          </button>
        ))}
        <button
          type="button"
          title={tr ? 'Yeni sayfa' : 'New sheet'}
          onClick={() => setDoc({ ...doc, sheets: [...doc.sheets, newSheet(`${tr ? 'Sayfa' : 'Sheet'}${doc.sheets.length + 1}`)], active: doc.sheets.length })}
          className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2"
        >
          <Plus size={14} />
        </button>
        <span className="ml-auto font-mono text-2xs text-faint">
          {stats.nums > 0 && `${tr ? 'Toplam' : 'Sum'} ${formatValue(stats.sum, 'general', locale)} · ${tr ? 'Ort.' : 'Avg'} ${formatValue(Math.round(stats.avg * 1000) / 1000, 'general', locale)} · `}
          {tr ? 'Sayı' : 'Count'} {stats.count}
        </span>
      </div>
    </div>
  );
}

/** Simple SVG chart of the selected range (first column = labels when it is text). */
function ChartPanel({ sh, sel, val, kind, setKind, tr }: { sh: Sheet; sel: ReturnType<typeof norm>; val: (a: string) => Value; kind: 'bar' | 'line' | 'pie'; setKind: (k: 'bar' | 'line' | 'pie' | null) => void; tr: boolean }) {
  const rows: { label: string; values: number[] }[] = [];
  const labelCol = typeof val(addr(sel.r0 + (sel.r1 > sel.r0 ? 1 : 0), sel.c0)) === 'string';
  for (let r = sel.r0; r <= sel.r1; r++) {
    const label = labelCol ? String(val(addr(r, sel.c0)) ?? '') : String(r + 1);
    const values: number[] = [];
    for (let c = sel.c0 + (labelCol ? 1 : 0); c <= sel.c1; c++) {
      const v = val(addr(r, c));
      values.push(typeof v === 'number' ? v : NaN);
    }
    if (values.some(Number.isFinite)) rows.push({ label, values });
  }
  const series = Math.max(0, ...rows.map((r) => r.values.length));
  const max = Math.max(1, ...rows.flatMap((r) => r.values.filter(Number.isFinite)));
  const W = 300, H = 200, P = 24;
  const colors = ['var(--accent)', '#60a5fa', '#f472b6', '#fbbf24', '#34d399', '#a78bfa'];
  const svgRef = useRef<SVGSVGElement>(null);
  return (
    <div className="flex w-80 shrink-0 flex-col gap-2 border-l border-line bg-sunken p-2">
      <div className="flex items-center gap-1">
        {(['bar', 'line', 'pie'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={cx('rounded px-2 py-0.5 text-2xs', k === kind ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-surface-2')}>
            {k === 'bar' ? (tr ? 'Sütun' : 'Bar') : k === 'line' ? (tr ? 'Çizgi' : 'Line') : tr ? 'Pasta' : 'Pie'}
          </button>
        ))}
        <button
          type="button"
          className="ml-auto rounded px-2 py-0.5 text-2xs text-muted hover:bg-surface-2"
          onClick={() => svgRef.current && void saveFile(new Blob([svgRef.current.outerHTML.replace(/var\(--accent\)/g, '#84cc16')], { type: 'image/svg+xml' }), `${sh.name}-chart.svg`)}
        >
          SVG
        </button>
        <button type="button" className="rounded p-0.5 text-faint hover:text-fg" onClick={() => setKind(null)}>
          <X size={13} />
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="text-2xs text-faint">{tr ? 'Grafik için sayı içeren bir aralık seçin (ilk sütun etiket olabilir).' : 'Select a range with numbers (the first column can be labels).'}</p>
      ) : (
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full rounded bg-surface" xmlns="http://www.w3.org/2000/svg">
          {kind === 'pie' ? (
            (() => {
              const vals = rows.map((r) => Math.max(0, r.values[0] || 0));
              const tot = vals.reduce((a, b) => a + b, 0) || 1;
              let a0 = -Math.PI / 2;
              return vals.map((v, i) => {
                const a1 = a0 + (v / tot) * Math.PI * 2;
                const [cx, cy, R] = [W / 2 - 40, H / 2, 80];
                const d = `M${cx},${cy} L${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)} A${R},${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)} Z`;
                a0 = a1;
                return (
                  <g key={i}>
                    <path d={d} fill={colors[i % colors.length]} stroke="var(--surface)" />
                    <text x={W - 70} y={20 + i * 14} fontSize="9" fill="currentColor">
                      ■ {rows[i].label.slice(0, 12)}
                    </text>
                  </g>
                );
              });
            })()
          ) : (
            <>
              <line x1={P} y1={H - P} x2={W - 4} y2={H - P} stroke="var(--line-strong)" />
              {Array.from({ length: series }, (_, s) =>
                kind === 'bar' ? (
                  rows.map((r, i) => {
                    const bw = (W - P - 8) / rows.length / series;
                    const v = r.values[s] || 0;
                    const h = (v / max) * (H - 2 * P);
                    return <rect key={`${s}-${i}`} x={P + 4 + i * bw * series + s * bw} y={H - P - h} width={bw * 0.85} height={h} fill={colors[s % colors.length]} rx="1.5" />;
                  })
                ) : (
                  <polyline
                    key={s}
                    fill="none"
                    stroke={colors[s % colors.length]}
                    strokeWidth="2"
                    points={rows.map((r, i) => `${P + 4 + (i * (W - P - 12)) / Math.max(1, rows.length - 1)},${H - P - ((r.values[s] || 0) / max) * (H - 2 * P)}`).join(' ')}
                  />
                ),
              )}
              {rows.map((r, i) => (
                <text key={i} x={P + 4 + ((i + 0.5) * (W - P - 8)) / rows.length} y={H - 8} fontSize="8" textAnchor="middle" fill="currentColor" opacity="0.7">
                  {r.label.slice(0, 8)}
                </text>
              ))}
              <text x={2} y={P} fontSize="8" fill="currentColor" opacity="0.7">
                {formatValue(max)}
              </text>
            </>
          )}
        </svg>
      )}
    </div>
  );
}
