import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  FileText,
  Highlighter,
  ImagePlus,
  Indent,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Outdent,
  Redo2,
  Search,
  Sparkles,
  Strikethrough,
  Table,
  Underline,
  Undo2,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useI18n } from '@/lib/i18n';
import { saveFile } from '@/lib/jobs';
import { aiReady, chat, provider } from '@/lib/llm';
import { CraftApp, MenuBar, Sep, ToolBtn, type Menu } from '@/design/craft';
import { Button, cx, Input, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { docxToHtml, htmlToDocx, type PageSetup } from './docx';

export interface WordDoc {
  html: string;
  page: PageSetup;
}

const blank = (html = '<p><br></p>'): WordDoc => ({ html, page: { size: 'A4', marginMm: 25 } });

const TEMPLATES = [
  { id: 'blank', name: { tr: 'Boş belge', en: 'Blank document' }, make: () => blank() },
  {
    id: 'letter',
    name: { tr: 'Mektup / dilekçe', en: 'Letter' },
    make: () =>
      blank(
        `<p style="text-align:right">${new Date().toLocaleDateString('tr-TR')}</p><p><br></p><p><b>Sayın Yetkili,</b></p><p>Bu yazıyı … konusunda bilgilerinize sunmak için yazıyorum.</p><p><br></p><p>Gereğini bilgilerinize arz ederim.</p><p><br></p><p style="text-align:right">Ad Soyad<br>İmza</p>`,
      ),
  },
  {
    id: 'report',
    name: { tr: 'Rapor', en: 'Report' },
    make: () =>
      blank(
        '<h1>Rapor başlığı</h1><p><i>Yazar · Tarih</i></p><h2>Özet</h2><p>Kısa özet…</p><h2>Giriş</h2><p>…</p><h2>Bulgular</h2><ul><li>Bulgu 1</li><li>Bulgu 2</li></ul><table><tr><th>Ölçüt</th><th>Değer</th></tr><tr><td>…</td><td>…</td></tr></table><h2>Sonuç</h2><p>…</p>',
      ),
  },
  {
    id: 'notes',
    name: { tr: 'Toplantı notları', en: 'Meeting notes' },
    make: () => blank('<h1>Toplantı notları</h1><p><b>Tarih:</b> … <b>Katılımcılar:</b> …</p><h2>Gündem</h2><ol><li>…</li></ol><h2>Kararlar</h2><ul><li>…</li></ul><h2>Yapılacaklar</h2><ul><li>☐ …</li></ul>'),
  },
];

const FONTS = ['Calibri', 'Arial', 'Georgia', 'Times New Roman', 'Verdana', 'Garamond', 'Courier New', 'Geist'];
const SIZES = ['9', '10', '11', '12', '14', '16', '18', '24', '32', '48'];

async function importFile(f: File): Promise<{ title: string; doc: WordDoc } | null> {
  const title = f.name.replace(/\.[^.]+$/, '');
  const n = f.name.toLowerCase();
  if (n.endsWith('.docx')) return { title, doc: blank(docxToHtml(new Uint8Array(await f.arrayBuffer()))) };
  const text = await f.text();
  if (n.endsWith('.md') || n.endsWith('.markdown')) return { title, doc: blank(await marked.parse(text)) };
  if (n.endsWith('.html') || n.endsWith('.htm')) return { title, doc: blank(new DOMParser().parseFromString(text, 'text/html').body.innerHTML) };
  return { title, doc: blank(text.split(/\r?\n/).map((l) => `<p>${l.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!) || '<br>'}</p>`).join('')) };
}

export default function WordCraft({ input }: ToolProps) {
  const { lang } = useI18n();
  const incoming = useMemo(() => input?.files ?? (input?.text ? [new File([input.text], 'text.txt')] : undefined), [input]);
  return (
    <ToolBody>
      <CraftApp<WordDoc> app="wordcraft" icon={<FileText size={16} />} name="WordCraft" templates={TEMPLATES} accept=".docx,.md,.txt,.html" importFile={importFile} incoming={incoming}>
        {({ doc, setDoc, title }) => <Editor doc={doc} setDoc={setDoc} title={title} lang={lang} />}
      </CraftApp>
    </ToolBody>
  );
}

function Editor({ doc, setDoc, title, lang }: { doc: WordDoc; setDoc: (d: WordDoc | ((p: WordDoc) => WordDoc)) => void; title: string; lang: 'tr' | 'en' }) {
  const tr = lang === 'tr';
  const ed = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(100);
  const [, force] = useState(0);
  const [find, setFind] = useState<{ q: string; r: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const ai = aiReady(provider.use());

  // load content once per document; afterwards the DOM is the source of truth
  useEffect(() => {
    if (ed.current && ed.current.innerHTML !== doc.html) ed.current.innerHTML = DOMPurify.sanitize(doc.html);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sync = () => setDoc((d) => ({ ...d, html: ed.current?.innerHTML ?? d.html }));
  const exec = (cmd: string, value?: string) => {
    ed.current?.focus();
    document.execCommand(cmd, false, value);
    sync();
    force((n) => n + 1);
  };
  const state = (cmd: string) => {
    try {
      return document.queryCommandState(cmd);
    } catch {
      return false;
    }
  };
  useEffect(() => {
    const on = () => force((n) => n + 1);
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, []);

  const insertHtml = (html: string) => exec('insertHTML', html);
  const insertImage = () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    i.onchange = () => {
      const f = i.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => insertHtml(`<img src="${r.result}" style="max-width:100%">`);
      r.readAsDataURL(f);
    };
    i.click();
  };
  const insertTable = () => {
    const rows = Number(prompt(tr ? 'Satır sayısı' : 'Rows', '3')) || 3;
    const cols = Number(prompt(tr ? 'Sütun sayısı' : 'Columns', '3')) || 3;
    insertHtml(`<table>${Array.from({ length: rows }, (_, r) => `<tr>${Array.from({ length: cols }, () => (r === 0 ? '<th><br></th>' : '<td><br></td>')).join('')}</tr>`).join('')}</table><p><br></p>`);
  };
  const text = ed.current?.innerText ?? '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  const exportAs = async (kind: 'docx' | 'html' | 'md' | 'txt' | 'pdf') => {
    const html = ed.current?.innerHTML ?? doc.html;
    const name = title.replace(/[\\/:*?"<>|]/g, '_') || 'document';
    if (kind === 'docx') await saveFile(new Blob([htmlToDocx(html, doc.page) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), `${name}.docx`);
    else if (kind === 'html') await saveFile(new Blob([`<!doctype html><meta charset="utf-8"><title>${name}</title><body style="font-family:Calibri,Arial,sans-serif;max-width:780px;margin:40px auto;line-height:1.5">${html}</body>`], { type: 'text/html' }), `${name}.html`);
    else if (kind === 'txt') await saveFile(new Blob([ed.current?.innerText ?? ''], { type: 'text/plain' }), `${name}.txt`);
    else if (kind === 'md') await saveFile(new Blob([htmlToMd(html)], { type: 'text/markdown' }), `${name}.md`);
    else printHtml(html, doc.page, name);
  };

  const aiRewrite = async (instruction: string) => {
    const sel = getSelection();
    const range = sel && sel.rangeCount && ed.current?.contains(sel.anchorNode) ? sel.getRangeAt(0) : null;
    const source = range && !range.collapsed ? range.toString() : (ed.current?.innerText ?? '');
    if (!source.trim()) return;
    setAiBusy(true);
    try {
      const out = await chat([{ role: 'user', content: `${instruction}\nReply with only the resulting text, no preamble.\n\n---\n${source}` }]);
      if (range && !range.collapsed) {
        sel!.removeAllRanges();
        sel!.addRange(range);
        exec('insertText', out.trim());
      } else insertHtml(`<p>${out.trim().replace(/\n+/g, '</p><p>')}</p>`);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  };

  const doReplace = (all: boolean) => {
    if (!find?.q || !ed.current) return;
    const walker = document.createTreeWalker(ed.current, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    let count = 0;
    while ((n = walker.nextNode())) {
      if (n.textContent?.includes(find.q)) {
        n.textContent = all ? n.textContent.split(find.q).join(find.r) : n.textContent.replace(find.q, find.r);
        count++;
        if (!all) break;
      }
    }
    if (count) sync();
  };

  const menus: Menu[] = [
    {
      label: tr ? 'Dosya' : 'File',
      items: [
        { label: tr ? 'Word (.docx) olarak kaydet' : 'Save as Word (.docx)', run: () => void exportAs('docx') },
        { label: tr ? 'PDF olarak yazdır / kaydet' : 'Print / save as PDF', keys: 'Ctrl P', run: () => void exportAs('pdf') },
        { label: 'HTML', run: () => void exportAs('html') },
        { label: 'Markdown', run: () => void exportAs('md') },
        { label: tr ? 'Düz metin' : 'Plain text', run: () => void exportAs('txt') },
        'sep',
        { label: 'A4', checked: doc.page.size === 'A4', run: () => setDoc({ ...doc, page: { ...doc.page, size: 'A4' } }) },
        { label: 'Letter', checked: doc.page.size === 'Letter', run: () => setDoc({ ...doc, page: { ...doc.page, size: 'Letter' } }) },
        { label: tr ? 'Dar kenar boşluğu' : 'Narrow margins', checked: doc.page.marginMm === 13, run: () => setDoc({ ...doc, page: { ...doc.page, marginMm: 13 } }) },
        { label: tr ? 'Normal kenar boşluğu' : 'Normal margins', checked: doc.page.marginMm === 25, run: () => setDoc({ ...doc, page: { ...doc.page, marginMm: 25 } }) },
      ],
    },
    {
      label: tr ? 'Düzen' : 'Edit',
      items: [
        { label: tr ? 'Geri al' : 'Undo', keys: 'Ctrl Z', run: () => exec('undo') },
        { label: tr ? 'Yinele' : 'Redo', keys: 'Ctrl Y', run: () => exec('redo') },
        'sep',
        { label: tr ? 'Bul ve değiştir' : 'Find & replace', keys: 'Ctrl H', run: () => setFind({ q: '', r: '' }) },
        { label: tr ? 'Tümünü seç' : 'Select all', keys: 'Ctrl A', run: () => exec('selectAll') },
        { label: tr ? 'Biçimi temizle' : 'Clear formatting', run: () => exec('removeFormat') },
      ],
    },
    {
      label: tr ? 'Ekle' : 'Insert',
      items: [
        { label: tr ? 'Görsel' : 'Image', run: insertImage },
        { label: tr ? 'Tablo' : 'Table', run: insertTable },
        { label: tr ? 'Bağlantı' : 'Link', keys: 'Ctrl K', run: () => { const u = prompt('URL', 'https://'); if (u) exec('createLink', u); } },
        { label: tr ? 'Yatay çizgi' : 'Horizontal line', run: () => exec('insertHorizontalRule') },
        { label: tr ? 'Sayfa sonu' : 'Page break', run: () => insertHtml('<div class="page-break"></div><p><br></p>') },
        { label: tr ? 'Bugünün tarihi' : 'Today’s date', run: () => exec('insertText', new Date().toLocaleDateString(lang)) },
        { label: tr ? 'İşaret kutusu ☐' : 'Checkbox ☐', run: () => exec('insertText', '☐ ') },
      ],
    },
    {
      label: tr ? 'Biçim' : 'Format',
      items: [
        ...[1, 2, 3].map((h) => ({ label: `${tr ? 'Başlık' : 'Heading'} ${h}`, run: () => exec('formatBlock', `H${h}`) })),
        { label: tr ? 'Normal metin' : 'Normal text', run: () => exec('formatBlock', 'P') },
        { label: tr ? 'Alıntı' : 'Quote', run: () => exec('formatBlock', 'BLOCKQUOTE') },
        { label: tr ? 'Kod' : 'Code', run: () => exec('formatBlock', 'PRE') },
        'sep',
        { label: tr ? 'Üst simge' : 'Superscript', run: () => exec('superscript') },
        { label: tr ? 'Alt simge' : 'Subscript', run: () => exec('subscript') },
      ],
    },
    {
      label: tr ? 'Görünüm' : 'View',
      items: [75, 90, 100, 125, 150].map((z) => ({ label: `${z}%`, checked: zoom === z, run: () => setZoom(z) })),
    },
    ...(ai
      ? [
          {
            label: 'AI',
            items: [
              { label: tr ? 'Yazımı düzelt' : 'Fix writing', run: () => void aiRewrite('Correct spelling, grammar and punctuation. Keep language and meaning.') },
              { label: tr ? 'Daha resmî yap' : 'Make more formal', run: () => void aiRewrite('Rewrite in a formal, polite tone, same language.') },
              { label: tr ? 'Kısalt' : 'Make shorter', run: () => void aiRewrite('Rewrite more concisely, same language.') },
              { label: tr ? 'Genişlet' : 'Expand', run: () => void aiRewrite('Expand with more detail, same language and tone.') },
              { label: tr ? 'İngilizceye çevir' : 'Translate to English', run: () => void aiRewrite('Translate into English.') },
              { label: tr ? 'Türkçeye çevir' : 'Translate to Turkish', run: () => void aiRewrite('Translate into Turkish.') },
            ] as Menu['items'],
          },
        ]
      : []),
  ];

  const page = doc.page.size === 'A4' ? { w: 794, h: 1123 } : { w: 816, h: 1056 };
  const mm = (doc.page.marginMm * 96) / 25.4;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MenuBar
        menus={menus}
        right={
          <span className="font-mono text-2xs text-faint">
            {words} {tr ? 'kelime' : 'words'} · {text.length} {tr ? 'karakter' : 'chars'}
            {aiBusy && ` · AI…`}
          </span>
        }
      />
      <div className="flex flex-wrap items-center gap-0.5 border-y border-line bg-sunken px-1 py-1">
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} onClick={() => exec('undo')}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} onClick={() => exec('redo')}>
          <Redo2 size={15} />
        </ToolBtn>
        <Sep />
        <Select
          className="w-32"
          value=""
          onChange={(v) => exec('formatBlock', v)}
          options={[
            { value: '', label: tr ? 'Paragraf stili' : 'Paragraph style' },
            { value: 'P', label: tr ? 'Normal' : 'Normal' },
            { value: 'H1', label: tr ? 'Başlık 1' : 'Heading 1' },
            { value: 'H2', label: tr ? 'Başlık 2' : 'Heading 2' },
            { value: 'H3', label: tr ? 'Başlık 3' : 'Heading 3' },
            { value: 'BLOCKQUOTE', label: tr ? 'Alıntı' : 'Quote' },
          ]}
        />
        <Select className="w-32" value="" onChange={(v) => exec('fontName', v)} options={[{ value: '', label: tr ? 'Yazı tipi' : 'Font' }, ...FONTS.map((f) => ({ value: f, label: f }))]} />
        <Select
          className="w-16"
          value=""
          onChange={(v) => {
            // execCommand only knows sizes 1–7; set size 7 then swap it for the real point size
            exec('fontSize', '7');
            ed.current?.querySelectorAll('font[size="7"]').forEach((f) => {
              const s = document.createElement('span');
              s.style.fontSize = `${v}pt`;
              s.innerHTML = f.innerHTML;
              f.replaceWith(s);
            });
            sync();
          }}
          options={[{ value: '', label: 'pt' }, ...SIZES.map((s) => ({ value: s, label: s }))]}
        />
        <Sep />
        <ToolBtn label={tr ? 'Kalın' : 'Bold'} active={state('bold')} onClick={() => exec('bold')}>
          <Bold size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Eğik' : 'Italic'} active={state('italic')} onClick={() => exec('italic')}>
          <Italic size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Altı çizili' : 'Underline'} active={state('underline')} onClick={() => exec('underline')}>
          <Underline size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Üstü çizili' : 'Strikethrough'} active={state('strikeThrough')} onClick={() => exec('strikeThrough')}>
          <Strikethrough size={15} />
        </ToolBtn>
        <label className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-surface-2" title={tr ? 'Yazı rengi' : 'Text colour'}>
          <span className="font-serif text-sm font-bold text-err">A</span>
          <input type="color" className="sr-only" onChange={(e) => exec('foreColor', e.target.value)} />
        </label>
        <ToolBtn label={tr ? 'Vurgula' : 'Highlight'} onClick={() => exec('hiliteColor', '#fff59d')}>
          <Highlighter size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Sola' : 'Left'} active={state('justifyLeft')} onClick={() => exec('justifyLeft')}>
          <AlignLeft size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Ortala' : 'Center'} active={state('justifyCenter')} onClick={() => exec('justifyCenter')}>
          <AlignCenter size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Sağa' : 'Right'} active={state('justifyRight')} onClick={() => exec('justifyRight')}>
          <AlignRight size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'İki yana' : 'Justify'} active={state('justifyFull')} onClick={() => exec('justifyFull')}>
          <AlignJustify size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Madde işaretli liste' : 'Bulleted list'} active={state('insertUnorderedList')} onClick={() => exec('insertUnorderedList')}>
          <List size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Numaralı liste' : 'Numbered list'} active={state('insertOrderedList')} onClick={() => exec('insertOrderedList')}>
          <ListOrdered size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Girintiyi azalt' : 'Outdent'} onClick={() => exec('outdent')}>
          <Outdent size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Girinti' : 'Indent'} onClick={() => exec('indent')}>
          <Indent size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Görsel ekle' : 'Insert image'} onClick={insertImage}>
          <ImagePlus size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Tablo ekle' : 'Insert table'} onClick={insertTable}>
          <Table size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Bağlantı' : 'Link'} onClick={() => { const u = prompt('URL', 'https://'); if (u) exec('createLink', u); }}>
          <Link2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Çizgi' : 'Line'} onClick={() => exec('insertHorizontalRule')}>
          <Minus size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Biçimi temizle' : 'Clear formatting'} onClick={() => exec('removeFormat')}>
          <Eraser size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Bul ve değiştir' : 'Find & replace'} active={!!find} onClick={() => setFind(find ? null : { q: '', r: '' })}>
          <Search size={15} />
        </ToolBtn>
        {ai && (
          <ToolBtn label={tr ? 'AI: yazımı düzelt' : 'AI: fix writing'} onClick={() => void aiRewrite('Correct spelling, grammar and punctuation. Keep language and meaning.')} disabled={aiBusy}>
            <Sparkles size={15} />
          </ToolBtn>
        )}
      </div>
      {find && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-sunken px-2 py-1.5">
          <Input autoFocus value={find.q} onChange={(e) => setFind({ ...find, q: e.target.value })} placeholder={tr ? 'Bul' : 'Find'} className="w-48" />
          <Input value={find.r} onChange={(e) => setFind({ ...find, r: e.target.value })} placeholder={tr ? 'Şununla değiştir' : 'Replace with'} className="w-48" />
          <Button onClick={() => (window as unknown as { find: (s: string) => boolean }).find(find.q)}>{tr ? 'Sonraki' : 'Next'}</Button>
          <Button onClick={() => doReplace(false)}>{tr ? 'Değiştir' : 'Replace'}</Button>
          <Button onClick={() => doReplace(true)}>{tr ? 'Tümünü değiştir' : 'Replace all'}</Button>
        </div>
      )}
      <div
        className="min-h-0 flex-1 overflow-auto bg-[color-mix(in_oklch,var(--bg-sunken)_80%,#000)] py-8"
        onKeyDown={(e) => {
          if (e.ctrlKey && e.key.toLowerCase() === 'h') (e.preventDefault(), setFind({ q: '', r: '' }));
          if (e.ctrlKey && e.key.toLowerCase() === 'p') (e.preventDefault(), void exportAs('pdf'));
          if (e.ctrlKey && e.key.toLowerCase() === 'k') (e.preventDefault(), (() => { const u = prompt('URL', 'https://'); if (u) exec('createLink', u); })());
        }}
      >
        <div style={{ width: page.w * (zoom / 100) }} className="mx-auto">
          <div
            ref={ed}
            contentEditable
            suppressContentEditableWarning
            spellCheck
            lang={lang}
            onInput={sync}
            onBlur={sync}
            onPaste={(e) => {
              // keep pasted formatting but strip scripts and page-breaking styles
              const html = e.clipboardData.getData('text/html');
              if (html) {
                e.preventDefault();
                exec('insertHTML', DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'meta'], FORBID_ATTR: ['class', 'id'] }));
              }
            }}
            style={{ width: page.w, minHeight: page.h, padding: mm, transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}
            className={cx(
              'wordcraft-page cursor-text bg-white font-[Calibri,Arial,sans-serif] text-[11pt] leading-[1.5] text-[#1a1a1a] shadow-[0_2px_16px_rgba(0,0,0,.35)] outline-none',
            )}
          />
        </div>
      </div>
    </div>
  );
}

const PAGE_CSS = `
.wordcraft-page h1{font-size:20pt;font-weight:700;margin:12pt 0 6pt}
.wordcraft-page h2{font-size:15pt;font-weight:700;margin:12pt 0 4pt}
.wordcraft-page h3{font-size:13pt;font-weight:700;margin:10pt 0 4pt}
.wordcraft-page p{margin:0 0 6pt}
.wordcraft-page ul{list-style:disc;padding-left:24pt;margin:0 0 6pt}
.wordcraft-page ol{list-style:decimal;padding-left:24pt;margin:0 0 6pt}
.wordcraft-page blockquote{border-left:3px solid #bbb;padding-left:10pt;color:#555;font-style:italic;margin:0 0 6pt}
.wordcraft-page pre{font-family:Consolas,monospace;background:#f4f4f4;padding:6pt;border-radius:3pt;white-space:pre-wrap}
.wordcraft-page table{border-collapse:collapse;width:100%;margin:0 0 8pt}
.wordcraft-page td,.wordcraft-page th{border:1px solid #999;padding:4pt 6pt;vertical-align:top;min-width:30pt}
.wordcraft-page th{background:#eee;font-weight:700}
.wordcraft-page a{color:#0563c1;text-decoration:underline}
.wordcraft-page img{max-width:100%}
.wordcraft-page hr{border:0;border-top:1px solid #999;margin:8pt 0}
.wordcraft-page .page-break{border-top:1px dashed #aaa;margin:16pt 0;height:0;break-before:page}
`;
if (typeof document !== 'undefined' && !document.getElementById('wordcraft-css')) {
  const s = Object.assign(document.createElement('style'), { id: 'wordcraft-css', textContent: PAGE_CSS });
  document.head.append(s);
}

/** Print through a hidden frame; the system dialog offers "Save as PDF". */
function printHtml(html: string, page: PageSetup, title: string) {
  const f = Object.assign(document.createElement('iframe'), { style: 'position:fixed;width:0;height:0;border:0' });
  document.body.append(f);
  const d = f.contentDocument!;
  d.open();
  d.write(`<!doctype html><meta charset="utf-8"><title>${title}</title><style>@page{size:${page.size};margin:${page.marginMm}mm}body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#000;margin:0}${PAGE_CSS.replaceAll('.wordcraft-page ', '')}</style><body>${html}</body>`);
  d.close();
  setTimeout(() => {
    f.contentWindow?.print();
    setTimeout(() => f.remove(), 1000);
  }, 200);
}

/** Small HTML → Markdown for export. */
export function htmlToMd(html: string): string {
  const root = document.createElement('div');
  root.innerHTML = html;
  const walk = (n: Node, listDepth = 0): string => {
    if (n.nodeType === 3) return n.textContent ?? '';
    if (!(n instanceof HTMLElement)) return '';
    const inner = () => [...n.childNodes].map((c) => walk(c, listDepth)).join('');
    switch (n.tagName) {
      case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6':
        return `${'#'.repeat(+n.tagName[1])} ${inner().trim()}\n\n`;
      case 'P': case 'DIV':
        return `${inner().trim()}\n\n`;
      case 'BR':
        return '  \n';
      case 'B': case 'STRONG':
        return `**${inner()}**`;
      case 'I': case 'EM':
        return `*${inner()}*`;
      case 'S': case 'STRIKE': case 'DEL':
        return `~~${inner()}~~`;
      case 'A':
        return `[${inner()}](${n.getAttribute('href') ?? ''})`;
      case 'IMG':
        return `![](${n.getAttribute('src')?.startsWith('data:') ? 'image' : n.getAttribute('src')})`;
      case 'BLOCKQUOTE':
        return `> ${inner().trim()}\n\n`;
      case 'PRE':
        return `\`\`\`\n${n.innerText}\n\`\`\`\n\n`;
      case 'HR':
        return '---\n\n';
      case 'UL': case 'OL':
        return [...n.children].map((li, i) => `${'  '.repeat(listDepth)}${n.tagName === 'OL' ? `${i + 1}.` : '-'} ${[...li.childNodes].map((c) => walk(c, listDepth + 1)).join('').trim()}\n`).join('') + (listDepth ? '' : '\n');
      case 'TABLE': {
        const rows = [...n.querySelectorAll('tr')].map((r) => [...r.children].map((c) => (c as HTMLElement).innerText.replace(/\|/g, '\\|').trim()));
        if (!rows.length) return '';
        return [`| ${rows[0].join(' | ')} |`, `| ${rows[0].map(() => '---').join(' | ')} |`, ...rows.slice(1).map((r) => `| ${r.join(' | ')} |`)].join('\n') + '\n\n';
      }
      default:
        return inner();
    }
  };
  return walk(root).replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
