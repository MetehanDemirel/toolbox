/** Shared PDF helpers: pdf.js for reading/rendering, pdf-lib (cantoo fork, with encryption) for writing. */
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import regularUrl from '@/assets/fonts/NotoSans-Regular-tr.ttf?url';
import boldUrl from '@/assets/fonts/NotoSans-Bold-tr.ttf?url';
import type { PDFDocument, PDFFont } from '@cantoo/pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';

let pdfjsP: Promise<typeof import('pdfjs-dist')> | null = null;
export function pdfjs() {
  pdfjsP ??= import('pdfjs-dist').then((m) => {
    m.GlobalWorkerOptions.workerSrc = workerUrl;
    return m;
  });
  return pdfjsP;
}

const VENDOR = `${location.origin}/vendor/pdfjs/`;

export class PasswordError extends Error {}

/** Open a PDF for viewing. Throws PasswordError when a (correct) password is needed. */
export async function openPdf(data: ArrayBuffer | Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const lib = await pdfjs();
  const task = lib.getDocument({
    data: new Uint8Array(data instanceof Uint8Array ? data : new Uint8Array(data)).slice(),
    password,
    cMapUrl: VENDOR + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: VENDOR + 'standard_fonts/',
  });
  try {
    return await task.promise;
  } catch (e) {
    if ((e as { name?: string }).name === 'PasswordException') throw new PasswordError((e as Error).message);
    throw e;
  }
}

const queue = new WeakMap<HTMLCanvasElement, { gen: number; task?: { cancel(): void }; tail: Promise<unknown> }>();

/**
 * Render page (1-based) into a canvas at the given scale (1 = 72 dpi).
 * Renders on the same canvas are serialised; a newer request cancels an older one still in flight.
 */
export async function renderPage(doc: PDFDocumentProxy, n: number, scale: number, canvas = document.createElement('canvas')) {
  const q = queue.get(canvas) ?? { gen: 0, tail: Promise.resolve() };
  queue.set(canvas, q);
  const gen = ++q.gen;
  q.task?.cancel();
  const run = async () => {
    if (gen !== q.gen) return;
    const page = await doc.getPage(n);
    if (gen !== q.gen) return;
    const vp = page.getViewport({ scale });
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const task = page.render({ canvasContext: ctx, viewport: vp, canvas });
    q.task = task;
    try {
      await task.promise;
    } catch (e) {
      if ((e as { name?: string }).name !== 'RenderingCancelledException') throw e;
    }
  };
  const p = q.tail.then(run, run);
  q.tail = p.catch(() => {});
  await p;
  return canvas;
}

/** Fit-to-box scale for page n. */
export async function fitScale(doc: PDFDocumentProxy, n: number, maxW: number, maxH = Infinity) {
  const vp = (await doc.getPage(n)).getViewport({ scale: 1 });
  return Math.min(maxW / vp.width, maxH / vp.height);
}

export async function pdfLib() {
  return import('@cantoo/pdf-lib');
}

/** Turkish-capable fonts (Noto Sans, Latin + Latin Extended subset) embedded into `doc`. */
export async function embedFonts(doc: PDFDocument): Promise<{ regular: PDFFont; bold: PDFFont }> {
  const { default: fontkit } = await import('@pdf-lib/fontkit');
  doc.registerFontkit(fontkit);
  const [r, b] = await Promise.all([regularUrl, boldUrl].map((u) => fetch(u).then((x) => x.arrayBuffer())));
  // The fonts are pre-subset at build time; fontkit's own subsetter fails on Noto's layout tables.
  return { regular: await doc.embedFont(r, { subset: false }), bold: await doc.embedFont(b, { subset: false }) };
}

export const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

export const pdfFile = (bytes: Uint8Array, name: string) => new File([bytes as BlobPart], name.endsWith('.pdf') ? name : `${name}.pdf`, { type: 'application/pdf' });

/** Parse "1-3, 5, 8-" into 0-based page indexes (deduped, in order). */
export function parseRanges(spec: string, count: number): number[] {
  const out: number[] = [];
  for (const part of spec.split(/[,;\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    if (m) {
      const a = m[1] ? Number(m[1]) : 1;
      const b = m[2] ? Number(m[2]) : count;
      for (let i = Math.max(1, a); i <= Math.min(count, b); i++) out.push(i - 1);
    } else if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n >= 1 && n <= count) out.push(n - 1);
    }
  }
  return [...new Set(out)];
}
