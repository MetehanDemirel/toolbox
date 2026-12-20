import type { PDFDocument, PDFFont, PDFPage, RGB } from '@cantoo/pdf-lib';

export interface TextOpts {
  size?: number;
  bold?: boolean;
  color?: RGB;
  x?: number;
  width?: number;
  align?: 'left' | 'right' | 'center';
  lineHeight?: number;
}

/** A small flowing-layout writer on top of pdf-lib: wraps text and adds pages as needed (A4, points). */
export class Writer {
  page!: PDFPage;
  y = 0;
  constructor(
    public doc: PDFDocument,
    public fonts: { regular: PDFFont; bold: PDFFont },
    public margin = 48,
    public size: [number, number] = [595.28, 841.89],
    private onPage?: (w: Writer) => void,
  ) {
    this.newPage();
  }

  get width() {
    return this.size[0] - this.margin * 2;
  }

  newPage() {
    this.page = this.doc.addPage(this.size);
    this.y = this.size[1] - this.margin;
    this.onPage?.(this);
  }

  ensure(h: number) {
    if (this.y - h < this.margin) this.newPage();
  }

  wrap(text: string, font: PDFFont, size: number, width: number) {
    const lines: string[] = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= width || !line) line = next;
        else {
          lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  /** Draw wrapped text at the cursor; returns the height used. Does not advance y when `keepY`. */
  text(s: string, o: TextOpts = {}, keepY = false) {
    const size = o.size ?? 10;
    const font = o.bold ? this.fonts.bold : this.fonts.regular;
    const x0 = o.x ?? this.margin;
    const w = o.width ?? this.width - (x0 - this.margin);
    const lh = size * (o.lineHeight ?? 1.35);
    const lines = this.wrap(s, font, size, w);
    let y = this.y;
    for (const line of lines) {
      if (y - lh < this.margin && !keepY) {
        this.newPage();
        y = this.y;
      }
      const tw = font.widthOfTextAtSize(line, size);
      const x = o.align === 'right' ? x0 + w - tw : o.align === 'center' ? x0 + (w - tw) / 2 : x0;
      this.page.drawText(line, { x, y: y - size, size, font, color: o.color });
      y -= lh;
    }
    const used = this.y - y;
    if (!keepY) this.y = y;
    return used;
  }

  rule(color?: RGB, thickness = 0.6, x = this.margin, w = this.width) {
    this.page.drawLine({ start: { x, y: this.y }, end: { x: x + w, y: this.y }, thickness, color });
  }

  space(h: number) {
    this.y -= h;
  }
}
