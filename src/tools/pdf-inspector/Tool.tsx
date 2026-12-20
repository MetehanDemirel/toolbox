import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, downloadBlob, Field, formatBytes, Input, KVList, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs, type LoadedPdf } from '@/design/pdf-ui';
import { pdfFile, pdfLib } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

export default function PdfInspector({ input, section = 'text' }: ToolProps) {
  const { list, add, open, locked } = usePdfs(input);
  const d = list[0];
  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => void add(f)} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {d && (section === 'meta' ? <Meta d={d} /> : <TextTab d={d} />)}
    </ToolBody>
  );
}

/** Join pdf.js text items into lines, using the y coordinate to detect breaks. */
function itemsToText(items: { str: string; transform: number[]; hasEOL?: boolean }[]) {
  let out = '';
  let lastY: number | null = null;
  for (const it of items) {
    const y = it.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 2 && !out.endsWith('\n')) out += '\n';
    out += it.str;
    if (it.hasEOL) out += '\n';
    lastY = y;
  }
  return out.replace(/[ \t]+\n/g, '\n');
}

function TextTab({ d }: { d: LoadedPdf }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(true);
  const [mode, setMode] = useState<'flow' | 'pages'>('pages');
  useEffect(() => {
    let live = true;
    setBusy(true);
    void (async () => {
      const parts: string[] = [];
      for (let i = 1; i <= d.pages; i++) {
        const tc = await (await d.doc.getPage(i)).getTextContent();
        parts.push(itemsToText(tc.items as never));
      }
      if (!live) return;
      setText(mode === 'pages' ? parts.map((p, i) => `── ${tr ? 'Sayfa' : 'Page'} ${i + 1} ──\n${p}`).join('\n\n') : parts.join('\n'));
      setBusy(false);
    })();
    return () => {
      live = false;
    };
  }, [d, mode, tr]);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <>
      <Toolbar>
        <Segmented id="tmode" value={mode} onChange={setMode} options={[{ value: 'pages', label: tr ? 'Sayfa sayfa' : 'By page' }, { value: 'flow', label: tr ? 'Düz metin' : 'Plain' }]} />
        <Status tone={!busy && !words ? 'warn' : undefined} items={[busy ? (tr ? 'Okunuyor…' : 'Reading…') : `${words} ${tr ? 'kelime' : 'words'}`, !busy && !words && (tr ? 'Metin katmanı yok; taranmış belge olabilir (OCR aracını kullanın)' : 'No text layer; probably a scan (use the OCR tool)')]} />
      </Toolbar>
      <Panel label={d.file.name} actions={<><CopyButton text={text} /><Button variant="ghost" onClick={() => downloadBlob(text, d.file.name.replace(/\.pdf$/i, '.txt'))}>TXT</Button><SendTo payload={() => ({ type: 'text', text, from: 'pdf-inspector' })} /></>} className="flex-1">
        <CodeArea value={text} readOnly />
      </Panel>
    </>
  );
}

function Meta({ d }: { d: LoadedPdf }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [info, setInfo] = useState<[string, string][]>([]);
  const [form, setForm] = useState({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });
  const [out, setOut] = useState<File | null>(null);

  useEffect(() => {
    void (async () => {
      const m = await d.doc.getMetadata();
      const i = (m.info ?? {}) as Record<string, unknown>;
      const p1 = (await d.doc.getPage(1)).getViewport({ scale: 1 });
      const mm = (pt: number) => Math.round((pt / 72) * 25.4);
      setInfo([
        [tr ? 'Dosya boyutu' : 'File size', formatBytes(d.file.size)],
        [tr ? 'Sayfa' : 'Pages', String(d.pages)],
        [tr ? 'Sayfa boyutu' : 'Page size', `${mm(p1.width)} × ${mm(p1.height)} mm`],
        ['PDF', String(i.PDFFormatVersion ?? '')],
        [tr ? 'Şifreli' : 'Encrypted', d.password !== undefined ? (tr ? 'Evet' : 'Yes') : tr ? 'Hayır' : 'No'],
        [tr ? 'Form alanı' : 'Has form', i.IsAcroFormPresent ? (tr ? 'Evet' : 'Yes') : tr ? 'Hayır' : 'No'],
        [tr ? 'Oluşturma' : 'Created', String(i.CreationDate ?? '')],
        [tr ? 'Değiştirme' : 'Modified', String(i.ModDate ?? '')],
      ]);
      setForm({ title: String(i.Title ?? ''), author: String(i.Author ?? ''), subject: String(i.Subject ?? ''), keywords: String(i.Keywords ?? ''), creator: String(i.Creator ?? ''), producer: String(i.Producer ?? '') });
    })();
  }, [d, tr]);

  const save = async (clear = false) => {
    const { PDFDocument } = await pdfLib();
    const doc = await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password, updateMetadata: false } : { ignoreEncryption: true, updateMetadata: false });
    const v = clear ? { title: '', author: '', subject: '', keywords: '', creator: '', producer: '' } : form;
    doc.setTitle(v.title);
    doc.setAuthor(v.author);
    doc.setSubject(v.subject);
    doc.setKeywords(v.keywords ? v.keywords.split(/\s*[,;]\s*/) : []);
    doc.setCreator(v.creator);
    doc.setProducer(v.producer);
    const f = pdfFile(await doc.save(), `${d.file.name.replace(/\.pdf$/i, '')}-${clear ? 'clean' : 'meta'}.pdf`);
    setOut(f);
    downloadBlob(f, f.name, f.type);
  };

  const field = (k: keyof typeof form, label: string) => (
    <Field label={label}>
      <Input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </Field>
  );
  return (
    <Split>
      <Panel label={tr ? 'Bilgi' : 'Info'}><KVList rows={info.map(([k, v]) => [k, v])} /></Panel>
      <Panel label={tr ? 'Meta veriyi düzenle' : 'Edit metadata'} bodyClassName="flex flex-col gap-3 p-3">
        {field('title', tr ? 'Başlık' : 'Title')}
        {field('author', tr ? 'Yazar' : 'Author')}
        {field('subject', tr ? 'Konu' : 'Subject')}
        {field('keywords', tr ? 'Anahtar kelimeler' : 'Keywords')}
        {field('creator', tr ? 'Oluşturan uygulama' : 'Creator')}
        {field('producer', tr ? 'Üretici' : 'Producer')}
        <Toolbar>
          <Button variant="accent" onClick={() => void save()}>{tr ? 'Kaydet' : 'Save'}</Button>
          <Button onClick={() => void save(true)}>{tr ? 'Tüm meta veriyi sil' : 'Remove all metadata'}</Button>
          {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-inspector' })} />}
        </Toolbar>
      </Panel>
    </Split>
  );
}
