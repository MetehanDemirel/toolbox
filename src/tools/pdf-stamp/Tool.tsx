import { useBusy } from '@/design/useBusy';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, downloadBlob, Field, Input, NumField, Panel, Segmented, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { PasswordPrompt, PdfDrop, usePdfs } from '@/design/pdf-ui';
import { embedFonts, parseRanges, pdfFile, pdfLib, renderPage } from '@/lib/pdf';
import type { ToolProps } from '@/lib/types';

type Kind = 'numbers' | 'watermark' | 'header';
type V = 'top' | 'bottom';
type H = 'left' | 'center' | 'right';

/** "Sayfa {n} / {total}" style templates; {date} is today. */
export const fillTemplate = (t: string, n: number, total: number, date: string) => t.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total)).replace(/\{date\}/g, date);

const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

export default function PdfStamp({ input, section = 'numbers' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { list, add, open, locked } = usePdfs(input);
  const kind = section as Kind;
  const [template, setTemplate] = useState(tr ? 'Sayfa {n} / {total}' : 'Page {n} of {total}');
  const [text, setText] = useState(tr ? 'GİZLİ' : 'CONFIDENTIAL');
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('{date}');
  const [v, setV] = useState<V>('bottom');
  const [h, setH] = useState<H>('center');
  const [size, setSize] = useState(kind === 'watermark' ? 72 : 10);
  const [color, setColor] = useState(kind === 'watermark' ? '#d0312d' : '#444444');
  const [opacity, setOpacity] = useState(kind === 'watermark' ? 25 : 100);
  const [angle, setAngle] = useState(45);
  const [skipFirst, setSkipFirst] = useState(false);
  const [startAt, setStartAt] = useState(1);
  const [range, setRange] = useState('');
  const [busy, setBusy] = useBusy();
  const [out, setOut] = useState<File | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const d = list[0];

  useEffect(() => {
    setSize(kind === 'watermark' ? 72 : 10);
    setColor(kind === 'watermark' ? '#d0312d' : '#444444');
    setOpacity(kind === 'watermark' ? 25 : 100);
  }, [kind]);

  const build = async () => {
    const { PDFDocument, rgb, degrees } = await pdfLib();
    const doc = await PDFDocument.load(d.bytes, d.password !== undefined ? { password: d.password } : { ignoreEncryption: true });
    const { regular, bold } = await embedFonts(doc);
    const pages = doc.getPages();
    const chosen = new Set(range.trim() ? parseRanges(range, pages.length) : pages.map((_, i) => i));
    const date = new Date().toLocaleDateString(tr ? 'tr-TR' : 'en-GB');
    const [r, g, b] = hexRgb(color);
    const col = rgb(r, g, b);
    const total = pages.length - (skipFirst ? 1 : 0);
    pages.forEach((page, i) => {
      if (!chosen.has(i) || (skipFirst && i === 0)) return;
      const { width, height } = page.getSize();
      const n = i + startAt - (skipFirst ? 1 : 0);
      const margin = 28;
      const put = (s: string, align: H, font = regular) => {
        const tw = font.widthOfTextAtSize(s, size);
        const x = align === 'left' ? margin : align === 'center' ? (width - tw) / 2 : width - margin - tw;
        const y = v === 'top' ? height - margin - size : margin;
        page.drawText(s, { x, y, size, font, color: col, opacity: opacity / 100 });
      };
      if (kind === 'numbers') put(fillTemplate(template, n, total + startAt - 1, date), h);
      else if (kind === 'header') {
        if (left) put(fillTemplate(left, n, total, date), 'left');
        if (template && h === 'center') put(fillTemplate(template, n, total, date), 'center');
        if (right) put(fillTemplate(right, n, total, date), 'right');
      } else {
        const tw = bold.widthOfTextAtSize(text, size);
        const rad = (angle * Math.PI) / 180;
        // Centre the rotated text on the page.
        const x = width / 2 - (Math.cos(rad) * tw) / 2 + (Math.sin(rad) * size) / 3;
        const y = height / 2 - (Math.sin(rad) * tw) / 2 - (Math.cos(rad) * size) / 3;
        page.drawText(text, { x, y, size, font: bold, color: col, opacity: opacity / 100, rotate: degrees(angle) });
      }
    });
    return doc.save();
  };

  // Live preview of page 1 with the stamp applied.
  useEffect(() => {
    if (!d) return;
    let live = true;
    const t = setTimeout(async () => {
      const bytes = await build();
      const { openPdf } = await import('@/lib/pdf');
      const pdoc = await openPdf(bytes);
      if (!live || !preview.current) return;
      const pg = await pdoc.getPage(skipFirst && pdoc.numPages > 1 ? 2 : 1);
      await renderPage(pdoc, pg.pageNumber, 420 / pg.getViewport({ scale: 1 }).width, preview.current);
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, kind, template, text, left, right, v, h, size, color, opacity, angle, skipFirst, startAt, range]);

  const save = async () => {
    setBusy(true);
    const f = pdfFile(await build(), `${d.file.name.replace(/\.pdf$/i, '')}-${kind}.pdf`);
    setOut(f);
    downloadBlob(f, f.name, f.type);
    setBusy(false);
  };

  return (
    <ToolBody>
      <PdfDrop onFiles={(f) => void add(f)} />
      <PasswordPrompt locked={locked} onSubmit={(pw) => locked && void open(locked.file, pw, locked.bytes)} />
      {d && (
        <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
          <Panel bodyClassName="flex flex-col gap-3 p-3">
            {kind === 'watermark' ? (
              <>
                <Field label={tr ? 'Filigran yazısı' : 'Watermark text'}><Input value={text} onChange={(e) => setText(e.target.value)} /></Field>
                <Toolbar>
                  <NumField lang={lang} label={tr ? 'Açı' : 'Angle'} value={angle} onChange={setAngle} className="w-16" />
                </Toolbar>
              </>
            ) : (
              <>
                <Field label={kind === 'numbers' ? (tr ? 'Biçim ({n}, {total}, {date})' : 'Format ({n}, {total}, {date})') : tr ? 'Orta' : 'Centre'}>
                  <Input value={template} onChange={(e) => setTemplate(e.target.value)} />
                </Field>
                {kind === 'header' && (
                  <Toolbar>
                    <Field label={tr ? 'Sol' : 'Left'}><Input value={left} onChange={(e) => setLeft(e.target.value)} /></Field>
                    <Field label={tr ? 'Sağ' : 'Right'}><Input value={right} onChange={(e) => setRight(e.target.value)} /></Field>
                  </Toolbar>
                )}
                <Toolbar>
                  <Segmented id="sv" value={v} onChange={setV} options={[{ value: 'top', label: tr ? 'Üst' : 'Top' }, { value: 'bottom', label: tr ? 'Alt' : 'Bottom' }]} />
                  {kind === 'numbers' && <Segmented id="sh" value={h} onChange={setH} options={[{ value: 'left', label: tr ? 'Sol' : 'Left' }, { value: 'center', label: tr ? 'Orta' : 'Centre' }, { value: 'right', label: tr ? 'Sağ' : 'Right' }]} />}
                  {kind === 'numbers' && <NumField lang={lang} label={tr ? 'Başlangıç no' : 'Start at'} value={startAt} onChange={setStartAt} className="w-14" />}
                </Toolbar>
              </>
            )}
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Boyut' : 'Size'} value={size} onChange={setSize} className="w-14" />
              <NumField lang={lang} label={tr ? 'Opaklık %' : 'Opacity %'} value={opacity} onChange={setOpacity} className="w-14" />
              <ColorSwatch value={color} onChange={setColor} label={tr ? 'Renk' : 'Colour'} />
            </Toolbar>
            <Toolbar>
              <Field label={tr ? 'Sayfalar (boş = hepsi)' : 'Pages (empty = all)'}><Input value={range} onChange={(e) => setRange(e.target.value)} placeholder="1-3, 5" className="w-36 font-mono" /></Field>
              <Toggle checked={skipFirst} onChange={setSkipFirst} label={tr ? 'Kapak sayfasını atla' : 'Skip the cover page'} />
            </Toolbar>
            <Toolbar>
              <Button variant="accent" disabled={busy} onClick={() => void save()}>{busy ? '…' : tr ? 'Uygula ve indir' : 'Apply & download'}</Button>
              {out && <SendTo payload={() => ({ type: 'pdf', files: [out], from: 'pdf-stamp' })} />}
              <Status items={[d.file.name, `${d.pages} ${tr ? 'sayfa' : 'pages'}`]} />
            </Toolbar>
          </Panel>
          <Panel label={tr ? 'Önizleme' : 'Preview'} bodyClassName="p-3"><canvas ref={preview} className="w-[420px] max-w-full shadow" /></Panel>
        </div>
      )}
    </ToolBody>
  );
}
