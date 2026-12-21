import { useBusy } from '@/design/useBusy';
import { useEffect, useMemo, useState } from 'react';
import { RotateCw, Trash2, Copy as Dup } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, downloadBlob, IconButton, Input, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { PageThumb, PasswordPrompt, PdfDrop, usePdfs } from '@/design/pdf-ui';
import { parseRanges, pdfFile, pdfLib } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

interface PageRef {
  id: number;
  src: number;
  index: number;
  rot: number;
}
let seq = 0;

export default function PdfOrganizer({ input, section = 'organize' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, open, locked, error, setList } = usePdfs(input, true);
  const [pages, setPages] = useState<PageRef[]>([]);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [drag, setDrag] = useState<number | null>(null);
  const [splitMode, setSplitMode] = useState<'each' | 'every' | 'ranges' | 'selected'>('ranges');
  const [every, setEvery] = useState('2');
  const [ranges, setRanges] = useState('1-3, 4-');
  const [busy, setBusy] = useBusy();
  const [out, setOut] = useState<File | null>(null);

  // New documents append their pages to the board.
  useEffect(() => {
    setPages((ps) => {
      const known = new Set(ps.map((p) => p.src));
      const added = list.flatMap((d, src) => (known.has(src) ? [] : Array.from({ length: d.pages }, (_, index) => ({ id: seq++, src, index, rot: 0 }))));
      return [...ps, ...added];
    });
  }, [list]);

  const toggle = (id: number, e: React.MouseEvent) => {
    setSel((s) => {
      const n = new Set(e.ctrlKey || e.metaKey || e.shiftKey ? s : []);
      if (s.has(id) && (e.ctrlKey || e.metaKey)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  const targets = (id?: number) => (id !== undefined && !sel.has(id) ? new Set([id]) : sel);
  const rotate = (id?: number) => {
    const t = targets(id);
    setPages((ps) => ps.map((p) => (t.has(p.id) ? { ...p, rot: (p.rot + 90) % 360 } : p)));
  };
  const remove = (id?: number) => {
    const t = targets(id);
    setPages((ps) => ps.filter((p) => !t.has(p.id)));
    setSel(new Set());
  };
  const duplicate = (id: number) => setPages((ps) => ps.flatMap((p) => (p.id === id ? [p, { ...p, id: seq++ }] : [p])));
  const move = (from: number, to: number) =>
    setPages((ps) => {
      const a = [...ps];
      const [x] = a.splice(from, 1);
      a.splice(to, 0, x);
      return a;
    });

  /** Build one PDF from a list of page refs. */
  const build = async (refs: PageRef[]) => {
    const { PDFDocument, degrees } = await pdfLib();
    const outDoc = await PDFDocument.create();
    const srcDocs = new Map<number, Awaited<ReturnType<typeof PDFDocument.load>>>();
    for (const r of refs) {
      if (!srcDocs.has(r.src)) {
        const d = list[r.src];
        srcDocs.set(r.src, await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : { ignoreEncryption: true }));
      }
      const [page] = await outDoc.copyPages(srcDocs.get(r.src)!, [r.index]);
      if (r.rot) page.setRotation(degrees((page.getRotation().angle + r.rot) % 360));
      outDoc.addPage(page);
    }
    return outDoc.save({ useObjectStreams: true });
  };

  const name = list[0]?.file.name.replace(/\.pdf$/i, '') ?? 'document';
  const saveAll = async () => {
    setBusy(true);
    try {
      const f = pdfFile(await build(pages), list.length > 1 ? 'merged.pdf' : `${name}-edited.pdf`);
      setOut(f);
      downloadBlob(f, f.name, f.type);
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    if (splitMode === 'each') return pages.map((p) => [p]);
    if (splitMode === 'selected') return [pages.filter((p) => sel.has(p.id))];
    if (splitMode === 'every') {
      const n = Math.max(1, Number(every) || 1);
      return Array.from({ length: Math.ceil(pages.length / n) }, (_, i) => pages.slice(i * n, i * n + n));
    }
    return ranges.split(/[;,]/).map((r) => parseRanges(r, pages.length).map((i) => pages[i])).filter((g) => g.length);
  }, [splitMode, pages, sel, every, ranges]);

  const split = async () => {
    setBusy(true);
    try {
      if (groups.length === 1) {
        const f = pdfFile(await build(groups[0]), `${name}-part.pdf`);
        return downloadBlob(f, f.name, f.type);
      }
      const { zipSync } = await import('fflate');
      const files: Record<string, Uint8Array> = {};
      for (let i = 0; i < groups.length; i++) files[`${name}-${String(i + 1).padStart(2, '0')}.pdf`] = await build(groups[i]);
      downloadBlob(new Blob([zipSync(files, { level: 0 })]), `${name}-split.zip`, 'application/zip');
    } finally {
      setBusy(false);
    }
  };

  const isSplit = section === 'split';
  return (
    <ToolBody>
      <PdfDrop multiple onFiles={(f) => void add(f)} hint={isSplit ? (tr ? 'Bölünecek PDF’i bırak' : 'Drop the PDF to split') : tr ? 'PDF’leri bırak — sayfalar birleştirilir' : 'Drop PDFs — their pages are combined'} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {error && <Status tone="err" items={[error]} />}
      {pages.length > 0 && (
        <>
          <Toolbar>
            {isSplit ? (
              <>
                <Segmented id="smode" value={splitMode} onChange={setSplitMode} options={[{ value: 'ranges', label: tr ? 'Aralıklar' : 'Ranges' }, { value: 'every', label: tr ? 'Her N sayfa' : 'Every N pages' }, { value: 'each', label: tr ? 'Her sayfa ayrı' : 'One per page' }, { value: 'selected', label: tr ? 'Seçilenler' : 'Selected' }]} />
                {splitMode === 'ranges' && <Input value={ranges} onChange={(e) => setRanges(e.target.value)} className="w-48 font-mono" aria-label={tr ? 'Aralıklar' : 'Ranges'} />}
                {splitMode === 'every' && <Input value={every} onChange={(e) => setEvery(e.target.value)} className="w-16 font-mono" />}
                <Button variant="accent" disabled={busy || !groups.length} onClick={() => void split()}>{busy ? '…' : tr ? `Böl (${groups.length} dosya)` : `Split (${groups.length} files)`}</Button>
              </>
            ) : (
              <>
                <Button variant="accent" disabled={busy} onClick={() => void saveAll()}>{busy ? '…' : list.length > 1 ? (tr ? 'Birleştir ve indir' : 'Merge & download') : tr ? 'Kaydet' : 'Save'}</Button>
                {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-organizer' })} />}
                <Button variant="ghost" disabled={!sel.size} onClick={() => rotate()}><RotateCw size={13} /> {tr ? 'Seçileni döndür' : 'Rotate selected'}</Button>
                <Button variant="ghost" disabled={!sel.size} onClick={() => remove()}><Trash2 size={13} /> {tr ? 'Seçileni sil' : 'Delete selected'}</Button>
                <Button variant="ghost" onClick={() => setPages((p) => [...p].reverse())}>{tr ? 'Ters çevir' : 'Reverse'}</Button>
              </>
            )}
            <Button variant="ghost" onClick={() => { setPages([]); setList([]); setSel(new Set()); }}>{tr ? 'Temizle' : 'Clear'}</Button>
            <Status items={[`${pages.length} ${tr ? 'sayfa' : 'pages'}`, `${list.length} ${tr ? 'dosya' : 'files'}`, sel.size > 0 && `${sel.size} ${tr ? 'seçili' : 'selected'}`, tr ? 'Sürükleyerek sırala · Ctrl ile çoklu seç' : 'Drag to reorder · Ctrl-click to multi-select']} />
          </Toolbar>
          <Panel bodyClassName="overflow-auto p-3">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
              {pages.map((p, i) => {
                const d = list[p.src];
                const inGroup = isSplit ? groups.findIndex((g) => g.includes(p)) : -1;
                return (
                  <div
                    key={p.id}
                    draggable
                    onDragStart={() => setDrag(i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => drag !== null && drag !== i && move(drag, i)}
                    onClick={(e) => toggle(p.id, e)}
                    className={cx('group relative flex cursor-grab flex-col items-center gap-1 rounded-md border p-2', sel.has(p.id) ? 'border-accent bg-accent-soft' : 'border-transparent hover:border-line')}
                  >
                    <PageThumb doc={d.doc} page={p.index + 1} rotate={p.rot} width={140} />
                    <span className="font-mono text-2xs text-faint">
                      {i + 1}
                      {list.length > 1 && ` · ${String.fromCharCode(65 + p.src)}${p.index + 1}`}
                      {inGroup >= 0 && ` · #${inGroup + 1}`}
                    </span>
                    {!isSplit && (
                      <div className="absolute right-1 top-1 flex gap-0.5 rounded bg-surface/90 opacity-0 shadow group-hover:opacity-100">
                        <IconButton label={tr ? 'Döndür' : 'Rotate'} onClick={(e) => { e.stopPropagation(); rotate(p.id); }}><RotateCw size={12} /></IconButton>
                        <IconButton label={tr ? 'Çoğalt' : 'Duplicate'} onClick={(e) => { e.stopPropagation(); duplicate(p.id); }}><Dup size={12} /></IconButton>
                        <IconButton label={tr ? 'Sil' : 'Delete'} onClick={(e) => { e.stopPropagation(); remove(p.id); }}><Trash2 size={12} /></IconButton>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>
          {list.length > 1 && (
            <Status items={list.map((d, i) => `${String.fromCharCode(65 + i)} = ${d.file.name}`)} />
          )}
        </>
      )}
    </ToolBody>
  );
}
