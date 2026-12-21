/** DeckCraft model, themes, layouts, and renderers (canvas for PDF/PNG, OOXML for .pptx). */
import { strToU8, zipSync } from 'fflate';

export interface Item {
  id: string;
  type: 'text' | 'image' | 'shape';
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  color?: string;
  /** 'title' text follows the theme's heading font/colour */
  role?: 'title' | 'body';
  src?: string;
  shape?: 'rect' | 'ellipse' | 'line';
  fill?: string;
  stroke?: string;
  radius?: number;
}
export interface Slide {
  id: string;
  bg?: string;
  notes: string;
  items: Item[];
  transition: 'none' | 'fade' | 'slide';
}
export interface Theme {
  id: string;
  name: string;
  bg: string;
  fg: string;
  heading: string;
  accent: string;
  font: string;
  headFont: string;
}
export interface Deck {
  w: number;
  h: number;
  theme: Theme;
  slides: Slide[];
}

export const THEMES: Theme[] = [
  { id: 'clean', name: 'Clean', bg: '#ffffff', fg: '#1f2937', heading: '#111827', accent: '#2563eb', font: 'Calibri, Arial, sans-serif', headFont: 'Calibri, Arial, sans-serif' },
  { id: 'midnight', name: 'Midnight', bg: '#0f172a', fg: '#cbd5e1', heading: '#f8fafc', accent: '#38bdf8', font: 'Geist, Arial, sans-serif', headFont: 'Geist, Arial, sans-serif' },
  { id: 'lime', name: 'Lime', bg: '#111312', fg: '#d4d4d4', heading: '#ffffff', accent: '#a3e635', font: 'Geist, Arial, sans-serif', headFont: 'Geist, Arial, sans-serif' },
  { id: 'paper', name: 'Paper', bg: '#f7f3e9', fg: '#3f3a33', heading: '#1f1b16', accent: '#c2410c', font: 'Georgia, serif', headFont: 'Georgia, serif' },
  { id: 'coral', name: 'Coral', bg: '#fff1ee', fg: '#4a2c2a', heading: '#7c2d12', accent: '#f43f5e', font: 'Verdana, sans-serif', headFont: 'Verdana, sans-serif' },
  { id: 'forest', name: 'Forest', bg: '#0b2a22', fg: '#d1fae5', heading: '#ecfdf5', accent: '#34d399', font: 'Trebuchet MS, sans-serif', headFont: 'Trebuchet MS, sans-serif' },
];

let seq = 0;
export const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

export type Layout = 'title' | 'content' | 'two' | 'image' | 'section' | 'blank';

export function makeSlide(layout: Layout, d: Pick<Deck, 'w' | 'h'>, tr = true): Slide {
  const { w, h } = d;
  const m = w * 0.07;
  const T = (text: string, x: number, y: number, ww: number, hh: number, size: number, role: Item['role'], align: Item['align'] = 'left', bold = role === 'title'): Item => ({ id: uid(), type: 'text', x, y, w: ww, h: hh, text, size, role, align, bold });
  const items: Item[] = [];
  if (layout === 'title') {
    items.push(T(tr ? 'Sunum başlığı' : 'Presentation title', m, h * 0.34, w - 2 * m, h * 0.18, Math.round(h / 11), 'title', 'center'));
    items.push(T(tr ? 'Alt başlık · Ad Soyad' : 'Subtitle · Your name', m, h * 0.55, w - 2 * m, h * 0.1, Math.round(h / 28), 'body', 'center', false));
  } else if (layout === 'section') {
    items.push({ id: uid(), type: 'shape', shape: 'rect', x: m, y: h * 0.47, w: w * 0.12, h: h * 0.012, fill: 'accent' });
    items.push(T(tr ? 'Bölüm başlığı' : 'Section title', m, h * 0.3, w - 2 * m, h * 0.16, Math.round(h / 12), 'title'));
  } else if (layout === 'content' || layout === 'two' || layout === 'image') {
    items.push(T(tr ? 'Başlık' : 'Title', m, h * 0.07, w - 2 * m, h * 0.13, Math.round(h / 16), 'title'));
    const body = tr ? '• Birinci madde\n• İkinci madde\n• Üçüncü madde' : '• First point\n• Second point\n• Third point';
    if (layout === 'content') items.push(T(body, m, h * 0.25, w - 2 * m, h * 0.62, Math.round(h / 26), 'body'));
    if (layout === 'two') {
      const cw = (w - 3 * m) / 2;
      items.push(T(body, m, h * 0.25, cw, h * 0.62, Math.round(h / 28), 'body'));
      items.push(T(body, 2 * m + cw, h * 0.25, cw, h * 0.62, Math.round(h / 28), 'body'));
    }
    if (layout === 'image') {
      items.push(T(tr ? 'Açıklama metni' : 'Caption text', m, h * 0.25, w * 0.36, h * 0.62, Math.round(h / 28), 'body'));
      items.push({ id: uid(), type: 'shape', shape: 'rect', x: w * 0.48, y: h * 0.25, w: w * 0.45, h: h * 0.62, fill: '#94a3b833', stroke: '#94a3b8', radius: 12, text: tr ? 'Görsel ekleyin' : 'Add an image' });
    }
  }
  return { id: uid(), notes: '', items, transition: 'fade' };
}

export const newDeck = (theme = THEMES[0], w = 1920, h = 1080): Deck => {
  const d = { w, h };
  return { w, h, theme, slides: [makeSlide('title', d), makeSlide('content', d)] };
};

/** Resolve theme placeholders ('accent', role colours). */
export const colorOf = (c: string | undefined, t: Theme, fallback: string) => (!c ? fallback : c === 'accent' ? t.accent : c);
export const textColor = (it: Item, t: Theme) => colorOf(it.color, t, it.role === 'title' ? t.heading : t.fg);
export const fontOf = (it: Item, t: Theme) => (it.role === 'title' ? t.headFont : t.font);

/* ── canvas renderer (PDF, PNG, thumbnails for export) ─────── */

const imgCache = new Map<string, Promise<HTMLImageElement>>();
const loadImg = (src: string) => {
  if (!imgCache.has(src))
    imgCache.set(
      src,
      new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
      }),
    );
  return imgCache.get(src)!;
};

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

export async function renderSlide(deck: Deck, s: Slide, scale = 1): Promise<HTMLCanvasElement> {
  const c = Object.assign(document.createElement('canvas'), { width: deck.w * scale, height: deck.h * scale });
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  const t = deck.theme;
  ctx.fillStyle = s.bg ?? t.bg;
  ctx.fillRect(0, 0, deck.w, deck.h);
  for (const it of s.items) {
    ctx.save();
    if (it.type === 'shape') {
      ctx.fillStyle = colorOf(it.fill, t, 'transparent');
      ctx.strokeStyle = colorOf(it.stroke, t, 'transparent');
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (it.shape === 'ellipse') ctx.ellipse(it.x + it.w / 2, it.y + it.h / 2, it.w / 2, it.h / 2, 0, 0, Math.PI * 2);
      else if (it.shape === 'line') {
        ctx.moveTo(it.x, it.y + it.h / 2);
        ctx.lineTo(it.x + it.w, it.y + it.h / 2);
        ctx.strokeStyle = colorOf(it.stroke ?? it.fill, t, t.accent);
        ctx.lineWidth = Math.max(2, it.h);
      } else ctx.roundRect(it.x, it.y, it.w, it.h, it.radius ?? 0);
      if (it.shape !== 'line') ctx.fill();
      if (it.stroke || it.shape === 'line') ctx.stroke();
    }
    if (it.type === 'image' && it.src) {
      const img = await loadImg(it.src).catch(() => null);
      if (img) {
        // cover the box like object-fit: cover
        const k = Math.max(it.w / img.width, it.h / img.height);
        const sw = it.w / k;
        const sh = it.h / k;
        ctx.beginPath();
        ctx.roundRect(it.x, it.y, it.w, it.h, it.radius ?? 0);
        ctx.clip();
        ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, it.x, it.y, it.w, it.h);
      }
    }
    if (it.text && it.type !== 'image') {
      const size = it.size ?? 32;
      ctx.font = `${it.italic ? 'italic ' : ''}${it.bold ? '700 ' : ''}${size}px ${fontOf(it, t)}`;
      ctx.fillStyle = it.type === 'shape' ? t.fg : textColor(it, t);
      ctx.textBaseline = 'top';
      const lines = wrap(ctx, it.text, it.w - (it.type === 'shape' ? 40 : 0));
      const lh = size * 1.25;
      const total = lines.length * lh;
      const y0 = it.type === 'shape' ? it.y + (it.h - total) / 2 : it.y;
      lines.forEach((line, i) => {
        const align = it.type === 'shape' ? 'center' : (it.align ?? 'left');
        ctx.textAlign = align;
        const x = align === 'center' ? it.x + it.w / 2 : align === 'right' ? it.x + it.w : it.x;
        ctx.fillText(line, x, y0 + i * lh);
      });
    }
    ctx.restore();
  }
  return c;
}

/* ── PPTX writer ───────────────────────────────────────────── */

const EMU = 9525; // per pixel at 96 dpi
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const hex = (c: string) => {
  const m = c.match(/^#([0-9a-f]{6})/i);
  return m ? m[1].toUpperCase() : '000000';
};
const alpha = (c: string) => {
  const m = c.match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i);
  return m ? Math.round((parseInt(m[1], 16) / 255) * 100000) : null;
};
const solid = (c: string) => {
  const a = alpha(c);
  return `<a:solidFill><a:srgbClr val="${hex(c)}">${a !== null ? `<a:alpha val="${a}"/>` : ''}</a:srgbClr></a:solidFill>`;
};

export function deckToPptx(deck: Deck): Uint8Array {
  const t = deck.theme;
  const files: Record<string, Uint8Array> = {};
  const slideIds: string[] = [];
  const presRels: string[] = [];
  const types: string[] = [];
  let media = 0;
  deck.slides.forEach((s, si) => {
    const n = si + 1;
    const rels: string[] = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>'];
    let id = 2;
    const shapes = s.items
      .map((it) => {
        const off = `<a:xfrm><a:off x="${Math.round(it.x * EMU)}" y="${Math.round(it.y * EMU)}"/><a:ext cx="${Math.round(it.w * EMU)}" cy="${Math.round(it.h * EMU)}"/></a:xfrm>`;
        const sid = id++;
        if (it.type === 'image' && it.src?.startsWith('data:image/')) {
          const m = it.src.match(/^data:image\/(png|jpe?g);base64,(.+)$/);
          if (!m) return '';
          const ext = m[1] === 'png' ? 'png' : 'jpg';
          const name = `image${++media}.${ext}`;
          files[`ppt/media/${name}`] = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0));
          const rid = `rId${rels.length + 1}`;
          rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`);
          return `<p:pic><p:nvPicPr><p:cNvPr id="${sid}" name="Picture ${sid}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${off}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
        }
        const geom = it.shape === 'ellipse' ? 'ellipse' : it.shape === 'line' ? 'line' : it.radius ? 'roundRect' : 'rect';
        const fill = it.type === 'shape' && it.fill && it.shape !== 'line' ? solid(colorOf(it.fill, t, '#000000')) : '<a:noFill/>';
        const line = it.type === 'shape' && (it.stroke || it.shape === 'line') ? `<a:ln w="${it.shape === 'line' ? Math.round(Math.max(2, it.h) * EMU) : 28575}">${solid(colorOf(it.stroke ?? it.fill, t, t.accent))}</a:ln>` : '<a:ln><a:noFill/></a:ln>';
        const color = it.type === 'shape' ? t.fg : textColor(it, t);
        const algn = it.type === 'shape' ? 'ctr' : it.align === 'center' ? 'ctr' : it.align === 'right' ? 'r' : 'l';
        const face = fontOf(it, t).split(',')[0].replace(/["']/g, '').trim();
        const paras = (it.text ?? '').split('\n').map(
          (p) => `<a:p><a:pPr algn="${algn}"/><a:r><a:rPr lang="tr-TR" sz="${Math.round((it.size ?? 32) * 75)}"${it.bold ? ' b="1"' : ''}${it.italic ? ' i="1"' : ''}>${solid(color)}<a:latin typeface="${esc(face)}"/></a:rPr><a:t>${esc(p)}</a:t></a:r></a:p>`,
        );
        const body = `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${it.type === 'shape' ? 'ctr' : 't'}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras.join('') || '<a:p/>'}</p:txBody>`;
        return `<p:sp><p:nvSpPr><p:cNvPr id="${sid}" name="${it.type} ${sid}"/><p:cNvSpPr${it.type === 'text' ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr><p:spPr>${off}<a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>${fill}${line}</p:spPr>${body}</p:sp>`;
      })
      .join('');
    const bg = `<p:bg><p:bgPr>${solid(s.bg ?? t.bg)}<a:effectLst/></p:bgPr></p:bg>`;
    files[`ppt/slides/slide${n}.xml`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld>${bg}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${s.transition === 'fade' ? '<p:transition><p:fade/></p:transition>' : s.transition === 'slide' ? '<p:transition><p:push dir="l"/></p:transition>' : ''}</p:sld>`,
    );
    files[`ppt/slides/_rels/slide${n}.xml.rels`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
    slideIds.push(`<p:sldId id="${255 + n}" r:id="rId${n + 1}"/>`);
    presRels.push(`<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/>`);
    types.push(`<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
  });
  const ns = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const emptyTree = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>';
  files['ppt/presentation.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slideIds.join('')}</p:sldIdLst><p:sldSz cx="${deck.w * EMU}" cy="${deck.h * EMU}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
  );
  files['ppt/_rels/presentation.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>${presRels.join('')}<Relationship Id="rId900" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>`,
  );
  files['ppt/slideMasters/slideMaster1.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ${ns}><p:cSld>${emptyTree}</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`,
  );
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`,
  );
  files['ppt/slideLayouts/slideLayout1.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ${ns} type="blank"><p:cSld name="Blank">${emptyTree}</p:cSld></p:sldLayout>`);
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`,
  );
  const clr = (name: string, v: string) => `<a:${name}><a:srgbClr val="${v}"/></a:${name}>`;
  files['ppt/theme/theme1.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${esc(t.name)}"><a:themeElements><a:clrScheme name="${esc(t.name)}">${clr('dk1', '000000')}${clr('lt1', 'FFFFFF')}${clr('dk2', hex(t.heading))}${clr('lt2', hex(t.bg))}${clr('accent1', hex(t.accent))}${clr('accent2', '4472C4')}${clr('accent3', 'A5A5A5')}${clr('accent4', 'FFC000')}${clr('accent5', '5B9BD5')}${clr('accent6', '70AD47')}${clr('hlink', '0563C1')}${clr('folHlink', '954F72')}</a:clrScheme><a:fontScheme name="toolbox"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="toolbox"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
  );
  files['[Content_Types].xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${types.join('')}</Types>`,
  );
  files['_rels/.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`,
  );
  return zipSync(files);
}
