/**
 * Minimal DOCX ↔ HTML for WordCraft: paragraphs, headings, bold/italic/underline/strike, colour,
 * highlight, font size, alignment, bullet/numbered lists, tables, links and inline images.
 * Not a full OOXML implementation; enough for everyday letters, reports and homework.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/* ── HTML → DOCX ──────────────────────────────────────────── */

interface RunStyle {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  color?: string;
  hl?: string;
  sz?: number;
  font?: string;
  sup?: boolean;
  sub?: boolean;
}

const HL: Record<string, string> = { ffff00: 'yellow', '00ff00': 'green', '00ffff': 'cyan', ff00ff: 'magenta', ff0000: 'red', '0000ff': 'blue', d3d3d3: 'lightGray', '808080': 'darkGray', '000000': 'black' };

function cssColor(v: string | undefined): string | undefined {
  if (!v) return;
  const m = v.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return [m[1], m[2], m[3]].map((n) => (+n).toString(16).padStart(2, '0')).join('');
  const h = v.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (h) return h[1].length === 3 ? h[1].split('').map((c) => c + c).join('') : h[1];
}

function pxToHalfPt(v: string | undefined): number | undefined {
  if (!v) return;
  const n = parseFloat(v);
  if (!n) return;
  if (v.endsWith('pt')) return Math.round(n * 2);
  if (v.endsWith('px')) return Math.round(n * 0.75 * 2);
  return;
}

function rPr(st: RunStyle) {
  let x = '';
  if (st.font) x += `<w:rFonts w:ascii="${esc(st.font)}" w:hAnsi="${esc(st.font)}" w:cs="${esc(st.font)}"/>`;
  if (st.b) x += '<w:b/>';
  if (st.i) x += '<w:i/>';
  if (st.s) x += '<w:strike/>';
  if (st.color) x += `<w:color w:val="${st.color}"/>`;
  if (st.sz) x += `<w:sz w:val="${st.sz}"/>`;
  if (st.hl) x += `<w:highlight w:val="${HL[st.hl] ?? 'yellow'}"/>`;
  if (st.u) x += '<w:u w:val="single"/>';
  if (st.sup) x += '<w:vertAlign w:val="superscript"/>';
  if (st.sub) x += '<w:vertAlign w:val="subscript"/>';
  return x ? `<w:rPr>${x}</w:rPr>` : '';
}

interface Ctx {
  media: { name: string; data: Uint8Array; ext: string }[];
  rels: string[];
  links: Map<string, string>;
}

function relId(ctx: Ctx) {
  return `rId${ctx.rels.length + 10}`;
}

function dataUrlBytes(src: string): { data: Uint8Array; ext: string } | null {
  const m = src.match(/^data:image\/(png|jpe?g|gif);base64,(.+)$/);
  if (!m) return null;
  const bin = atob(m[2]);
  const data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  return { data, ext: m[1] === 'jpg' ? 'jpeg' : m[1] };
}

function imageRun(img: HTMLImageElement, ctx: Ctx): string {
  const b = dataUrlBytes(img.getAttribute('src') ?? '');
  if (!b) return '';
  const id = relId(ctx);
  const name = `image${ctx.media.length + 1}.${b.ext === 'jpeg' ? 'jpg' : b.ext}`;
  ctx.media.push({ name, ...b });
  ctx.rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`);
  const w = img.width || img.naturalWidth || 300;
  const h = img.height || img.naturalHeight || 200;
  const maxW = 600;
  const scale = w > maxW ? maxW / w : 1;
  const cx = Math.round(w * scale * 9525);
  const cy = Math.round(h * scale * 9525);
  const n = ctx.media.length;
  return `<w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

function runs(node: Node, st: RunStyle, ctx: Ctx): string {
  if (node.nodeType === 3) {
    const t = node.textContent ?? '';
    return t ? `<w:r>${rPr(st)}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>` : '';
  }
  if (!(node instanceof HTMLElement)) return '';
  const tag = node.tagName;
  if (tag === 'BR') return '<w:r><w:br/></w:r>';
  if (tag === 'IMG') return imageRun(node as HTMLImageElement, ctx);
  const s: RunStyle = { ...st };
  if (tag === 'B' || tag === 'STRONG') s.b = true;
  if (tag === 'I' || tag === 'EM') s.i = true;
  if (tag === 'U') s.u = true;
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') s.s = true;
  if (tag === 'SUP') s.sup = true;
  if (tag === 'SUB') s.sub = true;
  if (tag === 'MARK') s.hl = 'ffff00';
  const css = node.style;
  if (css.fontWeight === 'bold' || +css.fontWeight >= 600) s.b = true;
  if (css.fontStyle === 'italic') s.i = true;
  if (css.textDecoration.includes('underline')) s.u = true;
  if (css.textDecoration.includes('line-through')) s.s = true;
  s.color = cssColor(css.color) ?? cssColor(node.getAttribute('color') ?? undefined) ?? s.color;
  s.hl = cssColor(css.backgroundColor) ?? s.hl;
  s.sz = pxToHalfPt(css.fontSize) ?? s.sz;
  const face = css.fontFamily || node.getAttribute('face');
  if (face) s.font = face.split(',')[0].replace(/["']/g, '').trim();
  const inner = [...node.childNodes].map((c) => runs(c, s, ctx)).join('');
  if (tag === 'A' && node.getAttribute('href')) {
    const href = node.getAttribute('href')!;
    let id = ctx.links.get(href);
    if (!id) {
      id = relId(ctx);
      ctx.links.set(href, id);
      ctx.rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(href)}" TargetMode="External"/>`);
    }
    return `<w:hyperlink r:id="${id}">${inner.replace(/<w:rPr>/g, '<w:rPr><w:rStyle w:val="Hyperlink"/>').replace(/<w:r>(?!<w:rPr>)/g, '<w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr>')}</w:hyperlink>`;
  }
  return inner;
}

function pPr(el: HTMLElement, extra = '') {
  const tag = el.tagName;
  let x = extra;
  const h = tag.match(/^H([1-6])$/);
  if (h) x = `<w:pStyle w:val="Heading${h[1]}"/>` + x;
  if (tag === 'BLOCKQUOTE') x = '<w:pStyle w:val="Quote"/>' + x;
  const al = el.style.textAlign || el.getAttribute('align');
  if (al) x += `<w:jc w:val="${al === 'justify' ? 'both' : al === 'right' ? 'right' : al === 'center' ? 'center' : 'left'}"/>`;
  const ind = parseFloat(el.style.marginLeft || el.style.paddingLeft || '0');
  if (ind) x += `<w:ind w:left="${Math.round(ind * 15)}"/>`;
  return x ? `<w:pPr>${x}</w:pPr>` : '';
}

function blocks(parent: Element, ctx: Ctx, list?: { num: number; lvl: number }): string {
  let out = '';
  let inline: Node[] = [];
  const flushInline = () => {
    if (inline.some((n) => (n.textContent ?? '').trim() || (n as Element).tagName === 'IMG')) {
      out += `<w:p>${inline.map((n) => runs(n, {}, ctx)).join('')}</w:p>`;
    }
    inline = [];
  };
  for (const n of [...parent.childNodes]) {
    const el = n as HTMLElement;
    const tag = n.nodeType === 1 ? el.tagName : '';
    if (/^(P|H[1-6]|BLOCKQUOTE|PRE)$/.test(tag) || (tag === 'DIV' && !el.querySelector('p,div,table,ul,ol,h1,h2,h3,h4,h5,h6'))) {
      flushInline();
      if (el.style.breakBefore === 'page' || el.classList.contains('page-break')) out += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      const listPr = list ? `<w:numPr><w:ilvl w:val="${list.lvl}"/><w:numId w:val="${list.num}"/></w:numPr>` : '';
      const mono = tag === 'PRE' ? { font: 'Consolas' } : {};
      out += `<w:p>${pPr(el, listPr)}${[...el.childNodes].map((c) => runs(c, mono, ctx)).join('')}</w:p>`;
    } else if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE') {
      flushInline();
      if (el.classList.contains('page-break')) out += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      else out += blocks(el, ctx, list);
    } else if (tag === 'HR') {
      flushInline();
      out += '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr></w:pPr></w:p>';
    } else if (tag === 'UL' || tag === 'OL') {
      flushInline();
      const num = tag === 'UL' ? 1 : 2;
      for (const li of [...el.children]) {
        const sub = [...li.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
        const own = [...li.childNodes].filter((c) => !sub.includes(c as Element));
        const lvl = list ? list.lvl + 1 : 0;
        out += `<w:p><w:pPr><w:numPr><w:ilvl w:val="${lvl}"/><w:numId w:val="${num}"/></w:numPr></w:pPr>${own.map((c) => runs(c, {}, ctx)).join('')}</w:p>`;
        for (const s of sub) out += blocks(Object.assign(document.createElement('div'), { innerHTML: s.outerHTML }), ctx, { num, lvl });
      }
    } else if (tag === 'TABLE') {
      flushInline();
      const rows = [...el.querySelectorAll('tr')];
      const cols = Math.max(1, ...rows.map((r) => r.children.length));
      const w = Math.floor(9000 / cols);
      out += `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((b) => `<w:${b} w:val="single" w:sz="4" w:color="999999"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${'<w:gridCol w:w="' + w + '"/>'.repeat(cols)}</w:tblGrid>`;
      for (const r of rows) {
        out += '<w:tr>';
        for (const c of [...r.children]) {
          const inner = blocks(c, ctx) || '<w:p/>';
          out += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${c.tagName === 'TH' ? '<w:shd w:val="clear" w:fill="EEEEEE"/>' : ''}</w:tcPr>${inner}</w:tc>`;
        }
        out += '</w:tr>';
      }
      out += '</w:tbl>';
    } else {
      inline.push(n);
    }
  }
  flushInline();
  return out;
}

export interface PageSetup {
  size: 'A4' | 'Letter';
  marginMm: number;
}

export function htmlToDocx(html: string, page: PageSetup = { size: 'A4', marginMm: 25 }): Uint8Array {
  const root = document.createElement('div');
  root.innerHTML = html;
  const ctx: Ctx = { media: [], rels: [], links: new Map() };
  const body = blocks(root, ctx) || '<w:p/>';
  const [w, h] = page.size === 'A4' ? [11906, 16838] : [12240, 15840];
  const m = Math.round(page.marginMm * 56.7);
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="${m}" w:right="${m}" w:bottom="${m}" w:left="${m}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const heading = (n: number, sz: number) =>
    `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${heading(1, 36)}${heading(2, 30)}${heading(3, 26)}${heading(4, 24)}${heading(5, 22)}${heading(6, 22)}<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr><w:rPr><w:i/><w:color w:val="555555"/></w:rPr></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/></w:style></w:styles>`;
  const lvl = (i: number, fmt: string, text: string) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`;
  const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0">${[0, 1, 2, 3].map((i) => lvl(i, 'bullet', ['•', '◦', '▪', '•'][i])).join('')}</w:abstractNum><w:abstractNum w:abstractNumId="1">${[0, 1, 2, 3].map((i) => lvl(i, ['decimal', 'lowerLetter', 'lowerRoman', 'decimal'][i], `%${i + 1}.`)).join('')}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${ctx.rels.join('')}</Relationships>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`;
  const root_rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(types),
    '_rels/.rels': strToU8(root_rels),
    'word/document.xml': strToU8(doc),
    'word/styles.xml': strToU8(styles),
    'word/numbering.xml': strToU8(numbering),
    'word/_rels/document.xml.rels': strToU8(rels),
  };
  for (const md of ctx.media) files[`word/media/${md.name}`] = md.data;
  return zipSync(files);
}

/* ── DOCX → HTML ──────────────────────────────────────────── */

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const kids = (el: Element, name: string) => [...el.childNodes].filter((n): n is Element => n.nodeType === 1 && (n as Element).localName === name);
const kid = (el: Element | undefined, name: string) => (el ? kids(el, name)[0] : undefined);
const val = (el: Element | undefined) => el?.getAttribute('w:val') ?? el?.getAttributeNS(W, 'val') ?? null;
/** All descendants with this local name (namespace-agnostic, so it also works in test DOMs). */
const all = (root: Element | Document, name: string) => [...root.getElementsByTagName('*')].filter((e) => e.localName === name);
const attr = (el: Element | undefined, name: string) => el?.getAttribute(name) ?? el?.getAttribute(name.split(':')[1]) ?? null;
const on = (el: Element | undefined) => !!el && !['0', 'false', 'none'].includes(val(el) ?? '');

const HL_CSS: Record<string, string> = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', red: '#ff0000', blue: '#0000ff', lightGray: '#d3d3d3', darkGray: '#808080' };

function runHtml(r: Element, imgs: Map<string, string>): string {
  const pr = kid(r, 'rPr');
  let text = '';
  for (const c of [...r.childNodes] as Element[]) {
    if (c.nodeType !== 1) continue;
    if (c.localName === 't') text += esc(c.textContent ?? '');
    else if (c.localName === 'tab') text += '&emsp;';
    else if (c.localName === 'br') text += val(c) === 'page' ? '' : '<br>';
    else if (c.localName === 'drawing' || c.localName === 'pict') {
      const blip = all(c, 'blip')[0];
      const id = attr(blip, 'r:embed');
      const ext = all(c, 'extent')[0];
      const wpx = ext ? Math.round(+ext.getAttribute('cx')! / 9525) : undefined;
      if (id && imgs.has(id)) text += `<img src="${imgs.get(id)}"${wpx ? ` width="${wpx}"` : ''}>`;
    }
  }
  if (!text) return '';
  const st: string[] = [];
  const color = val(kid(pr, 'color'));
  if (color && color !== 'auto') st.push(`color:#${color}`);
  const sz = val(kid(pr, 'sz'));
  if (sz) st.push(`font-size:${+sz / 2}pt`);
  const hl = val(kid(pr, 'highlight'));
  if (hl && HL_CSS[hl]) st.push(`background-color:${HL_CSS[hl]}`);
  const font = attr(kid(pr, 'rFonts'), 'w:ascii');
  if (font) st.push(`font-family:${font}`);
  if (st.length) text = `<span style="${st.join(';')}">${text}</span>`;
  if (on(kid(pr, 'b'))) text = `<b>${text}</b>`;
  if (on(kid(pr, 'i'))) text = `<i>${text}</i>`;
  if (kid(pr, 'u') && val(kid(pr, 'u')) !== 'none') text = `<u>${text}</u>`;
  if (on(kid(pr, 'strike'))) text = `<s>${text}</s>`;
  const va = val(kid(pr, 'vertAlign'));
  if (va === 'superscript') text = `<sup>${text}</sup>`;
  if (va === 'subscript') text = `<sub>${text}</sub>`;
  return text;
}

function paraHtml(p: Element, imgs: Map<string, string>, links: Map<string, string>): { html: string; list?: { num: string; lvl: number } } {
  const pr = kid(p, 'pPr');
  let inner = '';
  for (const c of [...p.childNodes] as Element[]) {
    if (c.nodeType !== 1) continue;
    if (c.localName === 'r') inner += runHtml(c, imgs);
    else if (c.localName === 'hyperlink') {
      const id = attr(c, 'r:id');
      const href = id ? links.get(id) : undefined;
      const t = kids(c, 'r').map((r) => runHtml(r, imgs)).join('');
      inner += href ? `<a href="${esc(href)}">${t}</a>` : t;
    } else if (c.localName === 'ins' || c.localName === 'smartTag') inner += kids(c, 'r').map((r) => runHtml(r, imgs)).join('');
  }
  if (all(p, 'br').some((b) => val(b) === 'page')) inner = '<div class="page-break"></div>' + inner;
  const style = val(kid(pr, 'pStyle')) ?? '';
  const jc = val(kid(pr, 'jc'));
  const align = jc ? ` style="text-align:${jc === 'both' ? 'justify' : jc === 'end' ? 'right' : jc === 'start' ? 'left' : jc}"` : '';
  const numPr = kid(pr, 'numPr');
  if (numPr) return { html: `<li${align}>${inner || '<br>'}</li>`, list: { num: val(kid(numPr, 'numId')) ?? '1', lvl: +(val(kid(numPr, 'ilvl')) ?? 0) } };
  const h = style.match(/^(?:Heading|Balk|heading)\s*([1-6])$/i) ?? (style === 'Title' ? ['', '1'] : null);
  if (h) return { html: `<h${h[1]}${align}>${inner}</h${h[1]}>` };
  if (/quote/i.test(style)) return { html: `<blockquote${align}>${inner}</blockquote>` };
  return { html: `<p${align}>${inner || '<br>'}</p>` };
}

export function docxToHtml(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const xml = files['word/document.xml'];
  if (!xml) throw new Error('not a .docx file');
  const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
  const relsXml = files['word/_rels/document.xml.rels'];
  const imgs = new Map<string, string>();
  const links = new Map<string, string>();
  if (relsXml) {
    const rels = new DOMParser().parseFromString(strFromU8(relsXml), 'application/xml');
    for (const r of [...rels.getElementsByTagName('Relationship')]) {
      const id = r.getAttribute('Id')!;
      const target = r.getAttribute('Target') ?? '';
      if (r.getAttribute('Type')?.endsWith('/hyperlink')) links.set(id, target);
      else if (r.getAttribute('Type')?.endsWith('/image')) {
        const data = files[`word/${target.replace(/^\/?word\//, '')}`];
        if (data) {
          const ext = target.split('.').pop()!.toLowerCase();
          let bin = '';
          for (let i = 0; i < data.length; i += 0x8000) bin += String.fromCharCode(...data.subarray(i, i + 0x8000));
          imgs.set(id, `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${btoa(bin)}`);
        }
      }
    }
  }
  // numbering: which numIds are bullets
  const bulletNums = new Set<string>();
  const numXml = files['word/numbering.xml'];
  if (numXml) {
    const nd = new DOMParser().parseFromString(strFromU8(numXml), 'application/xml');
    const absFmt = new Map<string, string>();
    for (const a of all(nd, 'abstractNum')) {
      const lvl0 = all(a, 'lvl')[0];
      absFmt.set(attr(a, 'w:abstractNumId') ?? '', val(kid(lvl0, 'numFmt')) ?? 'decimal');
    }
    for (const n of all(nd, 'num')) {
      if (absFmt.get(val(kid(n, 'abstractNumId')) ?? '') === 'bullet') bulletNums.add(attr(n, 'w:numId') ?? '');
    }
  }
  const body = all(doc, 'body')[0];
  if (!body) throw new Error('empty document');
  let out = '';
  let open: { tag: string; num: string } | null = null;
  const close = () => {
    if (open) out += `</${open.tag}>`;
    open = null;
  };
  const walk = (parent: Element): string => {
    let html = '';
    for (const c of [...parent.childNodes] as Element[]) {
      if (c.nodeType !== 1) continue;
      if (c.localName === 'p') {
        const r = paraHtml(c, imgs, links);
        if (r.list) {
          const tag = bulletNums.has(r.list.num) ? 'ul' : 'ol';
          if (!open || open.tag !== tag || open.num !== r.list.num) {
            if (open) html += `</${open.tag}>`;
            html += `<${tag}>`;
            open = { tag, num: r.list.num };
          }
          html += r.html;
        } else {
          if (open) html += `</${(open as { tag: string }).tag}>`;
          open = null;
          html += r.html;
        }
      } else if (c.localName === 'tbl') {
        if (open) html += `</${(open as { tag: string }).tag}>`;
        open = null;
        html += '<table>' + kids(c, 'tr').map((tr) => '<tr>' + kids(tr, 'tc').map((tc) => `<td>${walk(tc)}</td>`).join('') + '</tr>').join('') + '</table>';
      } else if (c.localName === 'sdt') {
        html += walk(kid(c, 'sdtContent') ?? c);
      }
    }
    return html;
  };
  out = walk(body);
  close();
  return out;
}
