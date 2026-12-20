import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Lock } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { isPdf, openPdf, PasswordError, renderPage } from '@/lib/pdf';
import type { Payload } from '@/lib/types';
import { Button, cx, DropZone, Input, Status } from './ui';

export interface LoadedPdf {
  file: File;
  bytes: Uint8Array;
  doc: PDFDocumentProxy;
  pages: number;
  password?: string;
}

/** One or many PDFs for a tool, fed by Send-to/smart drop or the tool's drop zone; asks for passwords. */
export function usePdfs(input: Payload | null, multiple = false) {
  const [list, setList] = useState<LoadedPdf[]>([]);
  const [locked, setLocked] = useState<{ file: File; bytes: Uint8Array; wrong: boolean } | null>(null);
  const [error, setError] = useState('');

  const open = useCallback(
    async (file: File, password?: string, bytes?: Uint8Array) => {
      const data = bytes ?? new Uint8Array(await file.arrayBuffer());
      try {
        const doc = await openPdf(data, password);
        const item = { file, bytes: data, doc, pages: doc.numPages, password };
        setList((l) => (multiple ? [...l, item] : [item]));
        setLocked(null);
        setError('');
      } catch (e) {
        if (e instanceof PasswordError) setLocked({ file, bytes: data, wrong: password !== undefined });
        else setError(`${file.name}: ${(e as Error).message}`);
      }
    },
    [multiple],
  );

  const add = useCallback(
    async (files: File[]) => {
      for (const f of files.filter(isPdf).slice(0, multiple ? 50 : 1)) await open(f);
    },
    [open, multiple],
  );

  useEffect(() => {
    if (input?.files) void add(input.files);
  }, [input, add]);

  return { list, setList, add, open, locked, error, clear: () => setList([]) };
}

export function PdfDrop({ onFiles, multiple, hint }: { onFiles: (f: File[]) => void; multiple?: boolean; hint?: string }) {
  const { lang } = useI18n();
  return <DropZone accept="application/pdf,.pdf" multiple={multiple} onFiles={onFiles} hint={hint ?? (lang === 'tr' ? (multiple ? 'PDF dosyalarını bırak' : 'PDF dosyası bırak') : multiple ? 'Drop PDF files' : 'Drop a PDF')} className="py-8" />;
}

export function PasswordPrompt({ locked, onSubmit }: { locked: { file: File; bytes: Uint8Array; wrong: boolean } | null; onSubmit: (pw: string) => void }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [pw, setPw] = useState('');
  if (!locked) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-warn/40 p-3 text-xs">
      <Lock size={14} className="text-warn" />
      <span>{locked.file.name}: {tr ? 'parola korumalı' : 'password protected'}</span>
      <Input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSubmit(pw)} className="w-48" />
      <Button variant="accent" onClick={() => onSubmit(pw)}>{tr ? 'Aç' : 'Open'}</Button>
      {locked.wrong && <Status tone="err" items={[tr ? 'Parola yanlış' : 'Wrong password']} />}
    </div>
  );
}

/** Page thumbnail rendered only once it scrolls into view. */
export function PageThumb({ doc, page, width = 140, rotate = 0, className }: { doc: PDFDocumentProxy; page: number; width?: number; rotate?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);
  useEffect(() => {
    const el = ref.current!;
    let done = false;
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting || done) return;
      done = true;
      io.disconnect();
      const p = await doc.getPage(page);
      const vp = p.getViewport({ scale: 1 });
      setRatio(vp.height / vp.width);
      await renderPage(doc, page, (width * 2) / vp.width, el);
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [doc, page, width]);
  const turned = rotate % 180 !== 0;
  return (
    <div className={cx('grid place-items-center', className)} style={{ width, height: turned ? width : width * ratio }}>
      <canvas ref={ref} className="bg-white shadow-sm transition-transform" style={{ width: turned ? width / ratio : width, height: turned ? width : width * ratio, transform: `rotate(${rotate}deg)` }} />
    </div>
  );
}
