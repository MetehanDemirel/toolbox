import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, Empty, Field, IconButton, Input, Panel, Select, SendTo, Status, Toggle, ToolBody, Toolbar, downloadBlob } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs, type LoadedPdf } from '@/design/pdf-ui';
import { encode } from '@/lib/image';
import { embedFonts, pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

export default function PdfForms({ input, section = 'fill' }: ToolProps) {
  const { list, add, open, locked } = usePdfs(input);
  const d = list[0];
  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => void add(f)} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {d && (section === 'redact' ? <Redact key={d.file.name} d={d} /> : <Fill key={d.file.name} d={d} />)}
    </ToolBody>
  );
}

type FieldInfo = { name: string; kind: 'text' | 'check' | 'select' | 'radio' | 'other'; options: string[]; value: string | boolean; multiline: boolean };

const loadDoc = async (d: LoadedPdf) => {
  const { PDFDocument } = await pdfLib();
  return PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : { ignoreEncryption: true });
};

function Fill({ d }: { d: LoadedPdf }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [fields, setFields] = useState<FieldInfo[] | null>(null);
  const [flatten, setFlatten] = useState(false);
  const [out, setOut] = useState<File | null>(null);

  useEffect(() => {
    void (async () => {
      const lib = await pdfLib();
      const doc = await loadDoc(d);
      const res: FieldInfo[] = doc.getForm().getFields().map((f) => {
        const name = f.getName();
        if (f instanceof lib.PDFTextField) return { name, kind: 'text', options: [], value: f.getText() ?? '', multiline: f.isMultiline() };
        if (f instanceof lib.PDFCheckBox) return { name, kind: 'check', options: [], value: f.isChecked(), multiline: false };
        if (f instanceof lib.PDFDropdown || f instanceof lib.PDFOptionList) return { name, kind: 'select', options: f.getOptions(), value: f.getSelected()[0] ?? '', multiline: false };
        if (f instanceof lib.PDFRadioGroup) return { name, kind: 'radio', options: f.getOptions(), value: f.getSelected() ?? '', multiline: false };
        return { name, kind: 'other', options: [], value: '', multiline: false };
      });
      setFields(res);
    })();
  }, [d]);

  const set = (i: number, value: string | boolean) => setFields((fs) => fs!.map((f, j) => (j === i ? { ...f, value } : f)));

  const save = async () => {
    const lib = await pdfLib();
    const doc = await loadDoc(d);
    const form = doc.getForm();
    const { regular } = await embedFonts(doc);
    for (const f of fields!) {
      const field = form.getField(f.name);
      if (field instanceof lib.PDFTextField) field.setText(String(f.value));
      else if (field instanceof lib.PDFCheckBox) (f.value ? field.check() : field.uncheck());
      else if ((field instanceof lib.PDFDropdown || field instanceof lib.PDFOptionList) && f.value) field.select(String(f.value));
      else if (field instanceof lib.PDFRadioGroup && f.value) field.select(String(f.value));
    }
    // Regenerate appearances with a font that has Turkish glyphs.
    form.updateFieldAppearances(regular);
    if (flatten) form.flatten();
    const file = pdfFile(await doc.save(), `${d.file.name.replace(/\.pdf$/i, '')}-filled.pdf`);
    setOut(file);
    downloadBlob(file, file.name, file.type);
  };

  if (!fields) return <Empty>{tr ? 'Okunuyor…' : 'Reading…'}</Empty>;
  if (!fields.length) return <Status tone="warn" items={[tr ? 'Bu PDF’te doldurulabilir form alanı yok. Metin eklemek için “İmzala” aracındaki yazı modunu veya Damga aracını kullanabilirsiniz.' : 'This PDF has no fillable form fields.']} />;
  return (
    <Panel label={`${fields.length} ${tr ? 'alan' : 'fields'}`} bodyClassName="flex flex-col gap-3 overflow-auto p-3">
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map((f, i) => (
          <Field key={f.name} label={f.name}>
            {f.kind === 'text' ? (
              f.multiline ? <textarea value={String(f.value)} onChange={(e) => set(i, e.target.value)} className="min-h-16 rounded-md border border-line bg-sunken p-2 text-xs outline-none focus:border-accent" /> : <Input value={String(f.value)} onChange={(e) => set(i, e.target.value)} />
            ) : f.kind === 'check' ? (
              <Toggle checked={!!f.value} onChange={(v) => set(i, v)} label={f.value ? (tr ? 'İşaretli' : 'Checked') : tr ? 'Boş' : 'Unchecked'} />
            ) : f.kind === 'select' || f.kind === 'radio' ? (
              <Select value={String(f.value)} onChange={(v) => set(i, v)} options={[{ value: '', label: '—' }, ...f.options.map((o) => ({ value: o, label: o }))]} />
            ) : (
              <span className="text-2xs text-faint">{tr ? 'Desteklenmeyen alan türü' : 'Unsupported field type'}</span>
            )}
          </Field>
        ))}
      </div>
      <Toolbar>
        <Toggle checked={flatten} onChange={setFlatten} label={tr ? 'Düzleştir (alanlar artık değiştirilemez)' : 'Flatten (fields become fixed text)'} />
        <Button variant="accent" onClick={() => void save()}>{tr ? 'Doldurulmuş PDF’i indir' : 'Download filled PDF'}</Button>
        {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-forms' })} />}
      </Toolbar>
    </Panel>
  );
}

interface Box { page: number; x: number; y: number; w: number; h: number }

function Redact({ d }: { d: LoadedPdf }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [page, setPage] = useState(1);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [draft, setDraft] = useState<Box | null>(null);
  const [term, setTerm] = useState('');
  const [busy, setBusy] = useState('');
  const [out, setOut] = useState<File | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    void (async () => {
      const pg = await d.doc.getPage(page);
      const w = Math.min(760, view.current!.parentElement!.parentElement!.clientWidth - 24);
      await renderPage(d.doc, page, w / pg.getViewport({ scale: 1 }).width, view.current!);
      view.current!.style.width = `${w}px`;
    })();
  }, [d, page]);

  const down = (e: React.PointerEvent) => {
    const r = view.current!.getBoundingClientRect();
    const sx = (e.clientX - r.left) / r.width;
    const sy = (e.clientY - r.top) / r.height;
    let cur: Box = { page, x: sx, y: sy, w: 0, h: 0 };
    const mv = (ev: PointerEvent) => {
      const ex = (ev.clientX - r.left) / r.width;
      const ey = (ev.clientY - r.top) / r.height;
      cur = { page, x: Math.min(sx, ex), y: Math.min(sy, ey), w: Math.abs(ex - sx), h: Math.abs(ey - sy) };
      setDraft(cur);
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      setDraft(null);
      if (cur.w > 0.005 && cur.h > 0.004) setBoxes((b) => [...b, cur]);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  /** Box every text run that contains the search term (or matches it as a regex). */
  const search = async () => {
    let re: RegExp;
    try {
      re = new RegExp(term, 'iu');
    } catch {
      re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu');
    }
    const found: Box[] = [];
    for (let i = 1; i <= d.pages; i++) {
      const pg = await d.doc.getPage(i);
      const vp = pg.getViewport({ scale: 1 });
      const tc = await pg.getTextContent();
      for (const it of tc.items as { str: string; transform: number[]; width: number; height: number }[]) {
        const m = it.str.match(re);
        if (!m || m.index === undefined) continue;
        const [, , , fh, x, y] = it.transform;
        const h = Math.abs(it.height || fh);
        // Narrow the box to the matched part, assuming roughly even glyph widths.
        const cw = it.width / Math.max(1, it.str.length);
        const bx = x + cw * m.index;
        found.push({ page: i, x: bx / vp.width - 0.002, y: (vp.height - y - h) / vp.height - 0.002, w: (cw * m[0].length) / vp.width + 0.004, h: (h * 1.25) / vp.height + 0.004 });
      }
    }
    setBoxes((b) => [...b, ...found]);
    setBusy(found.length ? '' : tr ? 'Eşleşme yok' : 'No matches');
  };

  const save = async () => {
    const { PDFDocument } = await pdfLib();
    const src = await loadDoc(d);
    const doc = await PDFDocument.create();
    const pagesWith = new Set(boxes.map((b) => b.page));
    for (let i = 1; i <= d.pages; i++) {
      if (!pagesWith.has(i)) {
        const [p] = await doc.copyPages(src, [i - 1]);
        doc.addPage(p);
        continue;
      }
      setBusy(`${tr ? 'Sayfa' : 'Page'} ${i}`);
      // Rasterise this page with the boxes burned in, so no hidden text survives underneath.
      const c = await renderPage(d.doc, i, 200 / 72);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#000';
      for (const b of boxes.filter((x) => x.page === i)) ctx.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height);
      const vp = (await d.doc.getPage(i)).getViewport({ scale: 1 });
      const img = await doc.embedJpg(new Uint8Array(await (await encode(c, 'image/jpeg', 0.9)).arrayBuffer()));
      doc.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
    }
    setBusy('');
    const f = pdfFile(await doc.save(), `${d.file.name.replace(/\.pdf$/i, '')}-redacted.pdf`);
    setOut(f);
    downloadBlob(f, f.name, f.type);
  };

  const on = boxes.filter((b) => b.page === page);
  return (
    <div className="grid gap-3 lg:grid-cols-[300px_1fr]">
      <Panel bodyClassName="flex flex-col gap-3 p-3">
        <p className="text-xs text-muted">{tr ? 'Gizlenecek alanların üzerine sürükleyin veya metin arayın. Kayıtta bu sayfalar görsele çevrilir; altta kalan metin gerçekten silinir.' : 'Drag over what to hide, or search for text. Those pages are rasterised on save, so the text underneath is really gone.'}</p>
        <Field label={tr ? 'Metin veya regex ara (ör. TC no: \\d{11})' : 'Search text or regex (e.g. \\d{11})'}>
          <div className="flex gap-1">
            <Input value={term} onChange={(e) => setTerm(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && term && void search()} className="flex-1 font-mono" />
            <Button disabled={!term} onClick={() => void search()}>{tr ? 'Bul' : 'Find'}</Button>
          </div>
        </Field>
        <Toolbar>
          <Button variant="ghost" disabled={!boxes.length} onClick={() => setBoxes((b) => b.slice(0, -1))}><Undo2 size={13} /> {tr ? 'Geri al' : 'Undo'}</Button>
          <Button variant="ghost" disabled={!boxes.length} onClick={() => setBoxes([])}>{tr ? 'Hepsini kaldır' : 'Clear all'}</Button>
        </Toolbar>
        <Toolbar>
          <Button variant="accent" disabled={!boxes.length || !!busy} onClick={() => void save()}>{tr ? 'Karart ve indir' : 'Redact & download'}</Button>
          {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-forms' })} />}
        </Toolbar>
        <Status tone={busy && !busy.includes(' ') ? 'warn' : undefined} items={[`${boxes.length} ${tr ? 'alan' : 'areas'}`, `${new Set(boxes.map((b) => b.page)).size} ${tr ? 'sayfada' : 'pages'}`, busy]} />
      </Panel>
      <Panel label={`${tr ? 'Sayfa' : 'Page'} ${page} / ${d.pages}`} actions={<><IconButton label="‹" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={14} /></IconButton><IconButton label="›" disabled={page >= d.pages} onClick={() => setPage(page + 1)}><ChevronRight size={14} /></IconButton></>} bodyClassName="grid place-items-center overflow-auto p-3">
        <div className="relative">
          <canvas ref={view} onPointerDown={down} className="cursor-crosshair touch-none shadow" />
          {[...on, ...(draft ? [draft] : [])].map((b, i) => (
            <div key={i} className="pointer-events-none absolute bg-black/85 outline outline-1 outline-err" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }} />
          ))}
        </div>
      </Panel>
    </div>
  );
}
