import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Circle,
  Copy,
  ImagePlus,
  Italic,
  Minus,
  Play,
  Plus,
  Presentation,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { saveFile, startJob } from '@/lib/jobs';
import { pdfLib } from '@/lib/pdf';
import { CraftApp, MenuBar, Sep, ToolBtn, type Menu } from '@/design/craft';
import { cx, Input, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { colorOf, deckToPptx, fontOf, makeSlide, newDeck, renderSlide, textColor, THEMES, uid, type Deck, type Item, type Layout, type Slide } from './deck';

const TEMPLATES = [
  { id: 'blank', name: { tr: 'Boş sunum', en: 'Blank deck' }, make: () => newDeck(THEMES[0]) },
  ...THEMES.slice(1).map((t) => ({ id: t.id, name: { tr: `Tema: ${t.name}`, en: `Theme: ${t.name}` }, make: () => newDeck(t), preview: <span className="grid size-full place-items-center text-xs font-bold" style={{ background: t.bg, color: t.heading, fontFamily: t.headFont }}>Aa<span style={{ color: t.accent }}>●</span></span> })),
];

export default function DeckCraft({ input }: ToolProps) {
  const incoming = useMemo(() => input?.files, [input]);
  return (
    <ToolBody>
      <CraftApp<Deck>
        app="deckcraft"
        icon={<Presentation size={16} />}
        name="DeckCraft"
        templates={TEMPLATES}
        accept="image/*,.txt,.md"
        incoming={incoming}
        importFile={async (f) => {
          const d = newDeck(THEMES[1]);
          if (f.type.startsWith('image/')) {
            // a photo becomes a picture slide
            const src = await new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); });
            d.slides = [{ id: uid(), notes: '', transition: 'fade', items: [{ id: uid(), type: 'image', x: 0, y: 0, w: d.w, h: d.h, src }] }];
            return { title: f.name.replace(/\.[^.]+$/, ''), doc: d };
          }
          // an outline: "# Title" lines start slides, other lines are bullets
          const text = await f.text();
          const slides: Slide[] = [];
          for (const block of text.split(/^#{1,2}\s+/m).filter((b) => b.trim())) {
            const [head, ...rest] = block.split('\n');
            const s = makeSlide(rest.join('').trim() ? 'content' : 'section', d);
            const ti = s.items.find((i) => i.role === 'title');
            if (ti) ti.text = head.trim();
            const bi = s.items.find((i) => i.role === 'body');
            if (bi) bi.text = rest.map((l) => l.replace(/^\s*[-*]\s*/, '• ')).filter((l) => l.trim()).join('\n');
            slides.push(s);
          }
          d.slides = slides.length ? slides : d.slides;
          return { title: f.name.replace(/\.[^.]+$/, ''), doc: d };
        }}
      >
        {({ doc, setDoc, title }) => <DeckEditor d={doc} setD={setDoc} title={title} />}
      </CraftApp>
    </ToolBody>
  );
}

function DeckEditor({ d, setD, title }: { d: Deck; setD: (x: Deck | ((p: Deck) => Deck)) => void; title: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [cur, setCur] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [past, setPast] = useState<Deck[]>([]);
  const [future, setFuture] = useState<Deck[]>([]);
  const [present, setPresent] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.5);
  const slide = d.slides[Math.min(cur, d.slides.length - 1)];
  const item = slide.items.find((i) => i.id === sel) ?? null;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.min((el.clientWidth - 48) / d.w, (el.clientHeight - 48) / d.h)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [d.w, d.h]);

  const commit = (next: Deck) => {
    setPast((p) => [...p.slice(-60), d]);
    setFuture([]);
    setD(next);
  };
  const setSlide = (s: Slide, record = true) => {
    const next = { ...d, slides: d.slides.map((x, i) => (i === cur ? s : x)) };
    if (record) commit(next);
    else setD(next);
  };
  const patchItem = (id: string, p: Partial<Item>, record = true) => setSlide({ ...slide, items: slide.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }, record);
  const addItem = (it: Omit<Item, 'id'>) => {
    const n = { ...it, id: uid() } as Item;
    setSlide({ ...slide, items: [...slide.items, n] });
    setSel(n.id);
  };
  const addSlide = (layout: Layout) => {
    const s = makeSlide(layout, d, tr);
    commit({ ...d, slides: [...d.slides.slice(0, cur + 1), s, ...d.slides.slice(cur + 1)] });
    setCur(cur + 1);
    setSel(null);
  };
  const undo = () => {
    const p = past.at(-1);
    if (!p) return;
    setFuture((f) => [...f, d]);
    setPast((x) => x.slice(0, -1));
    setD(p);
  };
  const redo = () => {
    const n = future.at(-1);
    if (!n) return;
    setPast((x) => [...x, d]);
    setFuture((f) => f.slice(0, -1));
    setD(n);
  };
  const addImage = () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    i.onchange = () => {
      const f = i.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const w = Math.min(d.w * 0.5, img.width);
          const h = (w * img.height) / img.width;
          // fill a selected placeholder shape, otherwise drop it in the middle
          if (item?.type === 'shape' && item.text) patchItem(item.id, { type: 'image', src: String(r.result), text: undefined, fill: undefined, stroke: undefined });
          else addItem({ type: 'image', src: String(r.result), x: (d.w - w) / 2, y: (d.h - h) / 2, w, h });
        };
        img.src = String(r.result);
      };
      r.readAsDataURL(f);
    };
    i.click();
  };

  const exportPdf = async () => {
    const job = startJob('PDF', { progress: 0 });
    try {
      const { PDFDocument } = await pdfLib();
      const pdf = await PDFDocument.create();
      for (const [i, s] of d.slides.entries()) {
        const c = await renderSlide(d, s, 1);
        const png = await pdf.embedPng(await (await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))).arrayBuffer());
        const page = pdf.addPage([d.w * 0.75, d.h * 0.75]);
        page.drawImage(png, { x: 0, y: 0, width: d.w * 0.75, height: d.h * 0.75 });
        job.update((i + 1) / d.slides.length, `${i + 1} / ${d.slides.length}`);
      }
      const bytes = await pdf.save();
      job.done();
      await saveFile(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${title || 'deck'}.pdf`);
    } catch (e) {
      job.fail(e);
    }
  };
  const exportPng = async () => {
    const c = await renderSlide(d, slide, 1);
    await saveFile(await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png')), `${title || 'slide'} ${cur + 1}.png`);
  };
  const exportPptx = () => saveFile(new Blob([deckToPptx(d) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }), `${title || 'deck'}.pptx`);

  useEffect(() => {
    if (present != null) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'F5') (e.preventDefault(), setPresent(e.shiftKey ? cur : 0));
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) (setSlide({ ...slide, items: slide.items.filter((i) => i.id !== sel) }), setSel(null));
      else if (e.ctrlKey && e.key.toLowerCase() === 'z') (e.preventDefault(), undo());
      else if (e.ctrlKey && e.key.toLowerCase() === 'y') (e.preventDefault(), redo());
      else if (e.ctrlKey && e.key.toLowerCase() === 'd' && item) (e.preventDefault(), addItem({ ...item, x: item.x + 30, y: item.y + 30 }));
      else if (e.key === 'PageDown' || (e.key === 'ArrowDown' && !sel)) setCur((c) => Math.min(d.slides.length - 1, c + 1));
      else if (e.key === 'PageUp' || (e.key === 'ArrowUp' && !sel)) setCur((c) => Math.max(0, c - 1));
      else if (sel && item && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const st = e.shiftKey ? 20 : 4;
        patchItem(item.id, { x: item.x + (e.key === 'ArrowRight' ? st : e.key === 'ArrowLeft' ? -st : 0), y: item.y + (e.key === 'ArrowDown' ? st : e.key === 'ArrowUp' ? -st : 0) });
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const drag = (e: React.PointerEvent, it: Item, mode: 'move' | 'resize') => {
    if (editing === it.id) return;
    e.stopPropagation();
    setSel(it.id);
    const x0 = e.clientX;
    const y0 = e.clientY;
    const o = { ...it };
    const before = d;
    let moved = false;
    const guides = [0, d.w / 2, d.w, ...slide.items.filter((x) => x.id !== it.id).flatMap((x) => [x.x, x.x + x.w / 2, x.x + x.w])];
    const guidesY = [0, d.h / 2, d.h, ...slide.items.filter((x) => x.id !== it.id).flatMap((x) => [x.y, x.y + x.h / 2, x.y + x.h])];
    const snapTo = (v: number, size: number, gs: number[]) => {
      for (const g of gs) for (const off of [0, size / 2, size]) if (Math.abs(v + off - g) < 8 / fit) return g - off;
      return v;
    };
    const mv = (ev: PointerEvent) => {
      moved = true;
      const dx = (ev.clientX - x0) / fit;
      const dy = (ev.clientY - y0) / fit;
      const next = mode === 'move' ? { x: snapTo(o.x + dx, o.w, guides), y: snapTo(o.y + dy, o.h, guidesY) } : { w: Math.max(20, o.w + dx), h: ev.shiftKey && o.type === 'image' ? Math.max(20, (o.w + dx) * (o.h / o.w)) : Math.max(10, o.h + dy) };
      setD({ ...before, slides: before.slides.map((s, i) => (i === cur ? { ...s, items: s.items.map((x) => (x.id === it.id ? { ...x, ...next } : x)) } : s)) });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      if (moved) {
        setPast((p) => [...p.slice(-60), before]);
        setFuture([]);
      }
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const menus: Menu[] = [
    {
      label: tr ? 'Dosya' : 'File',
      items: [
        { label: tr ? 'PowerPoint (.pptx) olarak kaydet' : 'Save as PowerPoint (.pptx)', run: () => void exportPptx() },
        { label: tr ? 'PDF olarak kaydet' : 'Save as PDF', run: () => void exportPdf() },
        { label: tr ? 'Bu slaytı PNG kaydet' : 'Save this slide as PNG', run: () => void exportPng() },
        'sep',
        { label: tr ? 'Baştan sun' : 'Present from start', keys: 'F5', run: () => setPresent(0) },
        { label: tr ? 'Bu slayttan sun' : 'Present from here', keys: 'Shift F5', run: () => setPresent(cur) },
      ],
    },
    {
      label: tr ? 'Düzen' : 'Edit',
      items: [
        { label: tr ? 'Geri al' : 'Undo', keys: 'Ctrl Z', run: undo, disabled: !past.length },
        { label: tr ? 'Yinele' : 'Redo', keys: 'Ctrl Y', run: redo, disabled: !future.length },
        'sep',
        { label: tr ? 'Öğeyi çoğalt' : 'Duplicate item', keys: 'Ctrl D', run: () => item && addItem({ ...item, x: item.x + 30, y: item.y + 30 }), disabled: !item },
        { label: tr ? 'Öğeyi sil' : 'Delete item', keys: 'Del', run: () => sel && (setSlide({ ...slide, items: slide.items.filter((i) => i.id !== sel) }), setSel(null)), disabled: !sel },
      ],
    },
    {
      label: tr ? 'Slayt' : 'Slide',
      items: [
        { label: tr ? 'Başlık slaytı' : 'Title slide', run: () => addSlide('title') },
        { label: tr ? 'Başlık ve içerik' : 'Title & content', run: () => addSlide('content') },
        { label: tr ? 'İki sütun' : 'Two columns', run: () => addSlide('two') },
        { label: tr ? 'Görsel ve metin' : 'Image & text', run: () => addSlide('image') },
        { label: tr ? 'Bölüm' : 'Section', run: () => addSlide('section') },
        { label: tr ? 'Boş' : 'Blank', run: () => addSlide('blank') },
        'sep',
        { label: tr ? 'Slaytı çoğalt' : 'Duplicate slide', run: () => (commit({ ...d, slides: [...d.slides.slice(0, cur + 1), { ...structuredClone(slide), id: uid() }, ...d.slides.slice(cur + 1)] }), setCur(cur + 1)) },
        { label: tr ? 'Slaytı sil' : 'Delete slide', run: () => d.slides.length > 1 && (commit({ ...d, slides: d.slides.filter((_, i) => i !== cur) }), setCur(Math.max(0, cur - 1))), disabled: d.slides.length < 2 },
      ],
    },
    {
      label: tr ? 'Tasarım' : 'Design',
      items: THEMES.map((t) => ({ label: t.name, checked: d.theme.id === t.id, run: () => commit({ ...d, theme: t }) })),
    },
  ];

  const S = fit;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MenuBar
        menus={menus}
        right={
          <button type="button" onClick={() => setPresent(cur)} className="flex h-7 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg">
            <Play size={13} /> {tr ? 'Sun' : 'Present'}
          </button>
        }
      />
      <div className="flex flex-wrap items-center gap-0.5 border-y border-line bg-sunken px-1 py-1">
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} onClick={undo} disabled={!past.length}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} onClick={redo} disabled={!future.length}>
          <Redo2 size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Metin kutusu' : 'Text box'} onClick={() => addItem({ type: 'text', text: tr ? 'Metin' : 'Text', x: d.w * 0.3, y: d.h * 0.4, w: d.w * 0.4, h: d.h * 0.1, size: Math.round(d.h / 26), role: 'body' })}>
          <Type size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Görsel' : 'Image'} onClick={addImage}>
          <ImagePlus size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Dikdörtgen' : 'Rectangle'} onClick={() => addItem({ type: 'shape', shape: 'rect', x: d.w * 0.35, y: d.h * 0.35, w: d.w * 0.3, h: d.h * 0.3, fill: 'accent', radius: 16 })}>
          <Square size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Elips' : 'Ellipse'} onClick={() => addItem({ type: 'shape', shape: 'ellipse', x: d.w * 0.4, y: d.h * 0.35, w: d.h * 0.3, h: d.h * 0.3, fill: 'accent' })}>
          <Circle size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Çizgi' : 'Line'} onClick={() => addItem({ type: 'shape', shape: 'line', x: d.w * 0.3, y: d.h * 0.5, w: d.w * 0.4, h: 4, stroke: 'accent' })}>
          <Minus size={15} />
        </ToolBtn>
        {item && (
          <>
            <Sep />
            {item.type !== 'image' && (
              <>
                <Input type="number" className="w-16" value={item.size ?? 32} onChange={(e) => patchItem(item.id, { size: +e.target.value || 12 })} title={tr ? 'Yazı boyutu' : 'Font size'} />
                <ToolBtn label={tr ? 'Kalın' : 'Bold'} active={item.bold} onClick={() => patchItem(item.id, { bold: !item.bold })}>
                  <Bold size={15} />
                </ToolBtn>
                <ToolBtn label={tr ? 'Eğik' : 'Italic'} active={item.italic} onClick={() => patchItem(item.id, { italic: !item.italic })}>
                  <Italic size={15} />
                </ToolBtn>
                {(['left', 'center', 'right'] as const).map((a) => (
                  <ToolBtn key={a} label={a} active={(item.align ?? 'left') === a} onClick={() => patchItem(item.id, { align: a })}>
                    {a === 'left' ? <AlignLeft size={15} /> : a === 'center' ? <AlignCenter size={15} /> : <AlignRight size={15} />}
                  </ToolBtn>
                ))}
                <label className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-surface-2" title={tr ? 'Yazı rengi' : 'Text colour'}>
                  <span className="font-serif text-sm font-bold" style={{ color: item.type === 'text' ? textColor(item, d.theme) : d.theme.fg }}>A</span>
                  <input type="color" className="sr-only" onChange={(e) => patchItem(item.id, { color: e.target.value })} />
                </label>
              </>
            )}
            {item.type === 'shape' && (
              <label className="grid size-8 cursor-pointer place-items-center rounded-md hover:bg-surface-2" title={tr ? 'Dolgu' : 'Fill'}>
                <span className="size-4 rounded" style={{ background: colorOf(item.fill ?? item.stroke, d.theme, '#888') }} />
                <input type="color" className="sr-only" onChange={(e) => patchItem(item.id, item.shape === 'line' ? { stroke: e.target.value } : { fill: e.target.value })} />
              </label>
            )}
            <ToolBtn label={tr ? 'Öne getir' : 'Bring forward'} onClick={() => setSlide({ ...slide, items: [...slide.items.filter((i) => i.id !== item.id), item] })}>
              <ArrowUp size={15} />
            </ToolBtn>
            <ToolBtn label={tr ? 'Arkaya gönder' : 'Send backward'} onClick={() => setSlide({ ...slide, items: [item, ...slide.items.filter((i) => i.id !== item.id)] })}>
              <ArrowDown size={15} />
            </ToolBtn>
            <ToolBtn label={tr ? 'Çoğalt' : 'Duplicate'} onClick={() => addItem({ ...item, x: item.x + 30, y: item.y + 30 })}>
              <Copy size={15} />
            </ToolBtn>
            <ToolBtn label={tr ? 'Sil' : 'Delete'} onClick={() => (setSlide({ ...slide, items: slide.items.filter((i) => i.id !== item.id) }), setSel(null))}>
              <Trash2 size={15} />
            </ToolBtn>
          </>
        )}
        <span className="ml-auto flex items-center gap-1">
          <label className="flex items-center gap-1 text-2xs text-muted" title={tr ? 'Slayt arka planı' : 'Slide background'}>
            {tr ? 'Arka plan' : 'Background'}
            <input type="color" value={slide.bg ?? d.theme.bg} onChange={(e) => setSlide({ ...slide, bg: e.target.value })} className="size-6 cursor-pointer rounded border border-line bg-transparent" />
          </label>
          <Select<Slide['transition']>
            className="w-24"
            value={slide.transition}
            onChange={(v) => setSlide({ ...slide, transition: v })}
            options={[
              { value: 'none', label: tr ? 'Geçiş yok' : 'No transition' },
              { value: 'fade', label: tr ? 'Solma' : 'Fade' },
              { value: 'slide', label: tr ? 'Kaydır' : 'Slide' },
            ]}
          />
        </span>
      </div>
      <div className="flex min-h-0 flex-1">
        {/* slide list */}
        <div className="flex w-48 shrink-0 flex-col gap-2 overflow-auto border-r border-line bg-sunken p-2">
          {d.slides.map((s, i) => (
            <div key={s.id} className="group relative">
              <button
                type="button"
                onClick={() => (setCur(i), setSel(null))}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/slide', String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const from = Number(e.dataTransfer.getData('text/slide'));
                  if (Number.isNaN(from) || from === i) return;
                  const ss = [...d.slides];
                  const [m] = ss.splice(from, 1);
                  ss.splice(i, 0, m);
                  commit({ ...d, slides: ss });
                  setCur(i);
                }}
                className={cx('flex w-full items-start gap-1.5 rounded-md p-1 text-left', i === cur ? 'bg-accent-soft' : 'hover:bg-surface-2')}
              >
                <span className="w-4 pt-0.5 text-right font-mono text-2xs text-faint">{i + 1}</span>
                <span className={cx('block overflow-hidden rounded border', i === cur ? 'border-accent' : 'border-line')} style={{ width: 150, height: (150 * d.h) / d.w }}>
                  <SlideView d={d} s={s} scale={150 / d.w} />
                </span>
              </button>
            </div>
          ))}
          <button type="button" onClick={() => addSlide('content')} className="flex items-center justify-center gap-1 rounded-md border border-dashed border-line py-2 text-2xs text-muted hover:border-accent hover:text-fg">
            <Plus size={13} /> {tr ? 'Slayt ekle' : 'Add slide'}
          </button>
        </div>
        {/* stage */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={stage} className="grid min-h-0 flex-1 place-items-center overflow-hidden bg-[color-mix(in_oklch,var(--bg-sunken)_80%,#000)]" onPointerDown={() => (setSel(null), setEditing(null))}>
            <div className="relative shadow-[0_4px_30px_rgba(0,0,0,.5)]" style={{ width: d.w * S, height: d.h * S }}>
              <SlideView
                d={d}
                s={slide}
                scale={S}
                interactive={{
                  sel,
                  editing,
                  onDown: drag,
                  onEdit: (id) => setEditing(id),
                  onText: (id, text) => patchItem(id, { text }),
                }}
              />
            </div>
          </div>
          <textarea
            value={slide.notes}
            onChange={(e) => setSlide({ ...slide, notes: e.target.value }, false)}
            placeholder={tr ? 'Konuşmacı notları…' : 'Speaker notes…'}
            className="h-16 shrink-0 resize-none border-t border-line bg-sunken px-3 py-2 text-xs outline-none"
          />
        </div>
      </div>
      {present != null && <PresentMode d={d} start={present} onClose={() => setPresent(null)} />}
    </div>
  );
}

interface Interactive {
  sel: string | null;
  editing: string | null;
  onDown: (e: React.PointerEvent, it: Item, mode: 'move' | 'resize') => void;
  onEdit: (id: string) => void;
  onText: (id: string, text: string) => void;
}

/** One slide as positioned DOM, scaled; also used for thumbnails and presenting. */
function SlideView({ d, s, scale, interactive }: { d: Deck; s: Slide; scale: number; interactive?: Interactive }) {
  const t = d.theme;
  return (
    <div className="relative overflow-hidden" style={{ width: d.w * scale, height: d.h * scale, background: s.bg ?? t.bg }}>
      {s.items.map((it) => {
        const box: React.CSSProperties = { position: 'absolute', left: it.x * scale, top: it.y * scale, width: it.w * scale, height: it.h * scale };
        const selected = interactive?.sel === it.id;
        const editingThis = interactive?.editing === it.id;
        const common = interactive
          ? {
              onPointerDown: (e: React.PointerEvent) => interactive.onDown(e, it, 'move'),
              onDoubleClick: () => it.type !== 'image' && interactive.onEdit(it.id),
            }
          : {};
        let inner: React.ReactNode = null;
        if (it.type === 'image') inner = <img src={it.src} alt="" draggable={false} className="size-full object-cover" style={{ borderRadius: (it.radius ?? 0) * scale }} />;
        else if (it.type === 'shape') {
          if (it.shape === 'line') inner = <div className="absolute inset-x-0 top-1/2 -translate-y-1/2" style={{ height: Math.max(1, it.h * scale), background: colorOf(it.stroke ?? it.fill, t, t.accent) }} />;
          else
            inner = (
              <div
                className="grid size-full place-items-center text-center"
                style={{
                  background: colorOf(it.fill, t, 'transparent'),
                  border: it.stroke ? `${2 * scale}px solid ${colorOf(it.stroke, t, t.accent)}` : undefined,
                  borderRadius: it.shape === 'ellipse' ? '50%' : (it.radius ?? 0) * scale,
                  color: t.fg,
                  fontSize: (it.size ?? 32) * scale,
                  fontFamily: t.font,
                }}
              >
                {it.text}
              </div>
            );
        }
        if (it.type === 'text') {
          inner = (
            <div
              contentEditable={editingThis}
              suppressContentEditableWarning
              onBlur={(e) => interactive?.onText(it.id, e.currentTarget.innerText)}
              onPointerDown={(e) => editingThis && e.stopPropagation()}
              className={cx('size-full whitespace-pre-wrap break-words outline-none', editingThis && 'cursor-text')}
              style={{
                fontSize: (it.size ?? 32) * scale,
                lineHeight: 1.25,
                fontWeight: it.bold ? 700 : 400,
                fontStyle: it.italic ? 'italic' : undefined,
                textAlign: it.align ?? 'left',
                color: textColor(it, t),
                fontFamily: fontOf(it, t),
              }}
            >
              {it.text}
            </div>
          );
        }
        return (
          <div key={it.id} style={box} {...common} className={cx(interactive && !editingThis && 'cursor-move', selected && 'outline outline-2 outline-offset-2 outline-[var(--accent)]')}>
            {inner}
            {selected && interactive && !editingThis && (
              <span onPointerDown={(e) => interactive.onDown(e, it, 'resize')} className="absolute -bottom-1.5 -right-1.5 size-3 cursor-nwse-resize rounded-sm border border-white bg-[var(--accent)]" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PresentMode({ d, start, onClose }: { d: Deck; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(Math.min(innerWidth / d.w, innerHeight / d.h));
  useEffect(() => {
    void box.current?.requestFullscreen?.().catch(() => {});
    const r = () => setScale(Math.min(innerWidth / d.w, innerHeight / d.h));
    const go = (n: number) => {
      if (n < 0 || n >= d.slides.length) return n >= d.slides.length && onClose();
      setI(n);
    };
    const k = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) (e.preventDefault(), go(i + 1));
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) (e.preventDefault(), go(i - 1));
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(d.slides.length - 1);
      else if (e.key === 'Escape') onClose();
    };
    const fs = () => !document.fullscreenElement && onClose();
    window.addEventListener('keydown', k);
    window.addEventListener('resize', r);
    document.addEventListener('fullscreenchange', fs);
    return () => {
      window.removeEventListener('keydown', k);
      window.removeEventListener('resize', r);
      document.removeEventListener('fullscreenchange', fs);
    };
  }, [i, d.slides.length, d.w, d.h, onClose]);
  useEffect(() => () => void (document.fullscreenElement && document.exitFullscreen()), []);
  const s = d.slides[i];
  return (
    <div ref={box} className="fixed inset-0 z-[70] grid cursor-none place-items-center bg-black" onClick={() => (i + 1 < d.slides.length ? setI(i + 1) : onClose())}>
      <div key={i} className={s.transition === 'fade' ? 'animate-[tb-fade_.45s_ease]' : s.transition === 'slide' ? 'animate-[tb-slidein_.45s_cubic-bezier(.2,.9,.3,1)]' : ''}>
        <SlideView d={d} s={s} scale={scale} />
      </div>
      <span className="fixed bottom-3 right-4 font-mono text-xs text-white/40">
        {i + 1} / {d.slides.length}
      </span>
      <button type="button" onClick={onClose} className="fixed right-3 top-3 cursor-pointer text-white/40 hover:text-white">
        <X size={18} />
      </button>
    </div>
  );
}
