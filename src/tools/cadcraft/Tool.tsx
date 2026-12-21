import { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, DraftingCompass, Eye, EyeOff, Grid3x3, Lock, LockOpen, Magnet, MousePointer2, Move, Plus, Redo2, Ruler, Slash, Spline, Square, Trash2, Type, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { saveFile } from '@/lib/jobs';
import { CraftApp, MenuBar, Sep, ToolBtn, type Menu } from '@/design/craft';
import { cx, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { angleDeg, arc3, bbox, dist, eid, fromDxf, hitDist, mid, moveEnt, newDrawing, parseInput, snapPoints, toDxf, toSvg, type Drawing, type Ent, type P } from './cad';

const TEMPLATES = [
  { id: 'blank', name: { tr: 'Boş çizim (mm)', en: 'Blank drawing (mm)' }, make: newDrawing },
  {
    id: 'a4',
    name: { tr: 'A4 pafta çerçevesi', en: 'A4 sheet frame' },
    make: (): Drawing => {
      const d = newDrawing();
      d.ents = [
        { id: eid(), layer: '0', type: 'poly', pts: [[0, 0], [297, 0], [297, 210], [0, 210]], closed: true },
        { id: eid(), layer: '0', type: 'poly', pts: [[10, 10], [287, 10], [287, 200], [10, 200]], closed: true },
        { id: eid(), layer: '0', type: 'poly', pts: [[187, 10], [287, 10], [287, 40], [187, 40]], closed: true },
        { id: eid(), layer: 'text', type: 'text', at: [192, 30], h: 5, text: 'Başlık / Title' },
        { id: eid(), layer: 'text', type: 'text', at: [192, 18], h: 3.5, text: 'Ölçek 1:1 · mm' },
      ];
      return d;
    },
  },
];

/** an entity before it gets an id (distributes over the union, unlike plain Omit) */
type NewEnt = Ent extends infer E ? (E extends Ent ? Omit<E, 'id' | 'layer'> & { layer?: string } : never) : never;

type Tool = 'select' | 'line' | 'poly' | 'rect' | 'circle' | 'arc' | 'text' | 'dim' | 'measure' | 'move';

export default function CadCraft({ input }: ToolProps) {
  const incoming = useMemo(() => input?.files, [input]);
  return (
    <ToolBody>
      <CraftApp<Drawing>
        app="cadcraft"
        icon={<DraftingCompass size={16} />}
        name="CadCraft"
        templates={TEMPLATES}
        accept=".dxf"
        incoming={incoming}
        importFile={async (f) => (/\.dxf$/i.test(f.name) ? { title: f.name.replace(/\.[^.]+$/, ''), doc: fromDxf(await f.text()) } : null)}
      >
        {({ doc, setDoc, title }) => <CadEditor d={doc} setD={setDoc} title={title} />}
      </CraftApp>
    </ToolBody>
  );
}

function CadEditor({ d, setD, title }: { d: Drawing; setD: (x: Drawing | ((p: Drawing) => Drawing)) => void; title: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [tool, setTool] = useState<Tool>('line');
  const [view, setView] = useState({ x: -20, y: -20, s: 3 }); // world origin offset (mm) and pixels per mm
  const [cursor, setCursor] = useState<P>([0, 0]);
  const [snapHit, setSnapHit] = useState<{ p: P; kind: string } | null>(null);
  const [pts, setPts] = useState<P[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [box, setBox] = useState<[P, P] | null>(null);
  const [ortho, setOrtho] = useState(false);
  const [snapOn, setSnapOn] = useState(true);
  const [gridOn, setGridOn] = useState(true);
  const [cmd, setCmd] = useState('');
  const [past, setPast] = useState<Drawing[]>([]);
  const [future, setFuture] = useState<Drawing[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const panning = useRef<{ x: number; y: number } | null>(null);
  const moving = useRef<{ from: P; before: Drawing } | null>(null);

  useEffect(() => {
    const el = svg.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // open zoomed to the drawing
  const fitted = useRef(false);
  useEffect(() => {
    if (!fitted.current && size.w > 100 && d.ents.length) {
      fitted.current = true;
      fitAll();
    }
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (next: Drawing) => {
    setPast((p) => [...p.slice(-80), d]);
    setFuture([]);
    setD(next);
  };
  const add = (e: NewEnt) => commit({ ...d, ents: [...d.ents, { ...e, id: eid(), layer: e.layer ?? d.active } as Ent] });
  const layerOf = (e: Ent) => d.layers.find((l) => l.id === e.layer);
  const visible = d.ents.filter((e) => layerOf(e)?.visible !== false);

  // world ↔ screen (y up)
  const sx = (x: number) => (x - view.x) * view.s;
  const sy = (y: number) => size.h - (y - view.y) * view.s;
  const toWorld = (cx: number, cy: number): P => [cx / view.s + view.x, (size.h - cy) / view.s + view.y];

  const snapped = (raw: P): { p: P; hit: { p: P; kind: string } | null } => {
    const last = pts.at(-1);
    let p = raw;
    if (snapOn) {
      const tol = 10 / view.s;
      let best: { p: P; kind: string } | null = null;
      let bd = tol;
      for (const e of visible) for (const s of snapPoints(e)) {
        const dd = dist(s.p, raw);
        if (dd < bd) {
          bd = dd;
          best = s;
        }
      }
      if (best) return { p: best.p, hit: best };
      if (gridOn) p = [Math.round(raw[0] / d.grid) * d.grid, Math.round(raw[1] / d.grid) * d.grid];
    }
    if (ortho && last) p = Math.abs(p[0] - last[0]) > Math.abs(p[1] - last[1]) ? [p[0], last[1]] : [last[0], p[1]];
    return { p, hit: null };
  };

  const place = (p: P) => {
    const next = [...pts, p];
    switch (tool) {
      case 'line':
        if (next.length === 2) {
          add({ type: 'line', a: next[0], b: next[1] });
          setPts([next[1]]); // keep chaining from the end point
        } else setPts(next);
        break;
      case 'poly':
        setPts(next);
        break;
      case 'rect':
        if (next.length === 2) {
          const [a, b] = next;
          add({ type: 'poly', pts: [a, [b[0], a[1]], b, [a[0], b[1]]], closed: true });
          setPts([]);
        } else setPts(next);
        break;
      case 'circle':
        if (next.length === 2) {
          add({ type: 'circle', c: next[0], r: dist(next[0], next[1]) });
          setPts([]);
        } else setPts(next);
        break;
      case 'arc':
        if (next.length === 3) {
          const a = arc3(next[0], next[1], next[2]);
          if (a) add({ type: 'arc', ...a });
          setPts([]);
        } else setPts(next);
        break;
      case 'dim':
        if (next.length === 3) {
          const [a, b, o] = next;
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
          const off = -(o[0] - a[0]) * Math.sin(ang) + (o[1] - a[1]) * Math.cos(ang);
          add({ type: 'dim', a, b, off, layer: d.layers.find((l) => l.id === 'dims') ? 'dims' : d.active });
          setPts([]);
        } else setPts(next);
        break;
      case 'measure':
        setPts(next.length === 2 ? next : [p]);
        break;
      case 'text': {
        const t = prompt(tr ? 'Metin' : 'Text');
        if (t) add({ type: 'text', at: p, h: Math.max(2.5, Math.round(20 / view.s)), text: t, layer: d.layers.find((l) => l.id === 'text') ? 'text' : d.active });
        break;
      }
    }
  };
  const finishPoly = (closed = false) => {
    if (tool === 'poly' && pts.length > 1) add({ type: 'poly', pts, closed });
    setPts([]);
  };

  const onDown = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const raw = toWorld(e.clientX - r.left, e.clientY - r.top);
    (e.target as Element).setPointerCapture(e.pointerId);
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
      panning.current = { x: e.clientX, y: e.clientY };
      return;
    }
    const { p } = snapped(raw);
    if (tool === 'select') {
      const tol = 6 / view.s;
      const hit = visible.filter((x) => !layerOf(x)?.locked).find((x) => hitDist(x, raw) < tol);
      if (hit) setSel((s) => (e.shiftKey ? new Set(s.has(hit.id) ? [...s].filter((i) => i !== hit.id) : [...s, hit.id]) : new Set([hit.id])));
      else {
        if (!e.shiftKey) setSel(new Set());
        setBox([raw, raw]);
      }
      return;
    }
    if (tool === 'move') {
      if (sel.size) moving.current = { from: p, before: d };
      return;
    }
    place(p);
  };
  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    if (panning.current) {
      setView((v) => ({ ...v, x: v.x - (e.clientX - panning.current!.x) / v.s, y: v.y + (e.clientY - panning.current!.y) / v.s }));
      panning.current = { x: e.clientX, y: e.clientY };
      return;
    }
    const raw = toWorld(e.clientX - r.left, e.clientY - r.top);
    const { p, hit } = snapped(raw);
    setCursor(p);
    setSnapHit(hit);
    if (box) setBox([box[0], raw]);
    if (moving.current) {
      const dd: P = [p[0] - moving.current.from[0], p[1] - moving.current.from[1]];
      const b = moving.current.before;
      setD({ ...b, ents: b.ents.map((x) => (sel.has(x.id) ? moveEnt(x, dd) : x)) });
    }
  };
  const onUp = () => {
    panning.current = null;
    if (box) {
      const [a, b] = box;
      const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
      const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      if (x1 - x0 > 1 / view.s) {
        const inside = visible.filter((x) => {
          const bb = bbox([x])!;
          return bb[0] >= x0 && bb[2] <= x1 && bb[1] >= y0 && bb[3] <= y1;
        });
        setSel((s) => new Set([...s, ...inside.map((x) => x.id)]));
      }
      setBox(null);
    }
    if (moving.current) {
      setPast((p) => [...p.slice(-80), moving.current!.before]);
      setFuture([]);
      moving.current = null;
    }
  };
  const onWheel = (e: React.WheelEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const before = toWorld(e.clientX - r.left, e.clientY - r.top);
    const s = Math.max(0.02, Math.min(200, view.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    // keep the point under the cursor fixed while zooming
    setView({ s, x: before[0] - (e.clientX - r.left) / s, y: before[1] - (size.h - (e.clientY - r.top)) / s });
  };
  const fitAll = () => {
    const b = bbox(visible);
    if (!b) return setView({ x: -20, y: -20, s: 3 });
    const s = Math.min(size.w / (b[2] - b[0] + 20), size.h / (b[3] - b[1] + 20));
    setView({ s, x: b[0] - 10 - (size.w / s - (b[2] - b[0] + 20)) / 2, y: b[1] - 10 - (size.h / s - (b[3] - b[1] + 20)) / 2 });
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
  const del = () => sel.size && (commit({ ...d, ents: d.ents.filter((x) => !sel.has(x.id)) }), setSel(new Set()));

  const submitCmd = () => {
    const last = pts.at(-1) ?? null;
    const dir: P | null = last ? [cursor[0] - last[0], cursor[1] - last[1]] : null;
    if (tool === 'circle' && pts.length === 1 && /^\d+([.,]\d+)?$/.test(cmd.trim())) {
      add({ type: 'circle', c: pts[0], r: parseFloat(cmd.replace(',', '.')) });
      setPts([]);
    } else {
      const p = parseInput(cmd, last, dir);
      if (p) place(p);
    }
    setCmd('');
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea');
      if (e.key === 'Escape') (setPts([]), setSel(new Set()), setTool('select'));
      if (typing) return;
      if (e.key === 'Enter') return tool === 'poly' ? finishPoly(false) : setPts([]);
      if (e.key === 'F8') return e.preventDefault(), setOrtho((o) => !o);
      if (e.key === 'F3') return e.preventDefault(), setSnapOn((o) => !o);
      if (e.key === 'F7') return e.preventDefault(), setGridOn((o) => !o);
      if (e.key === 'Delete') return del();
      if (e.ctrlKey && e.key.toLowerCase() === 'z') return e.preventDefault(), undo();
      if (e.ctrlKey && e.key.toLowerCase() === 'y') return e.preventDefault(), redo();
      if (e.ctrlKey && e.key.toLowerCase() === 'a') return e.preventDefault(), setSel(new Set(visible.map((x) => x.id)));
      const map: Record<string, Tool> = { l: 'line', p: 'poly', r: 'rect', c: 'circle', a: 'arc', t: 'text', d: 'dim', m: 'move', s: 'select', i: 'measure' };
      if (!e.ctrlKey && map[e.key.toLowerCase()]) (setTool(map[e.key.toLowerCase()]), setPts([]));
      else if (/^[\d@\-.,<]$/.test(e.key)) document.getElementById('cad-cmd')?.focus();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const exportSvg = () => saveFile(new Blob([toSvg(d)], { type: 'image/svg+xml' }), `${title || 'drawing'}.svg`);
  const exportDxf = () => saveFile(new Blob([toDxf(d)], { type: 'application/dxf' }), `${title || 'drawing'}.dxf`);

  const tools: [Tool, typeof Slash, string, string][] = [
    ['select', MousePointer2, tr ? 'Seç' : 'Select', 'S'],
    ['move', Move, tr ? 'Taşı' : 'Move', 'M'],
    ['line', Slash, tr ? 'Çizgi' : 'Line', 'L'],
    ['poly', Spline, tr ? 'Çoklu çizgi' : 'Polyline', 'P'],
    ['rect', Square, tr ? 'Dikdörtgen' : 'Rectangle', 'R'],
    ['circle', Circle, tr ? 'Çember' : 'Circle', 'C'],
    ['arc', DraftingCompass, tr ? 'Yay (3 nokta)' : 'Arc (3 points)', 'A'],
    ['dim', Ruler, tr ? 'Ölçü' : 'Dimension', 'D'],
    ['text', Type, tr ? 'Metin' : 'Text', 'T'],
    ['measure', Ruler, tr ? 'Mesafe ölç' : 'Measure', 'I'],
  ];
  const hint: Record<Tool, string> = {
    select: tr ? 'Tıkla veya kutu çiz · Shift ile ekle · Del sil' : 'Click or drag a box · Shift adds · Del deletes',
    move: tr ? 'Seçili öğeleri sürükleyin' : 'Drag the selected items',
    line: tr ? 'Başlangıç ve bitiş noktası · uzunluk yazıp Enter · Esc bitir' : 'Start and end points · type a length + Enter · Esc to stop',
    poly: tr ? 'Noktaları tıklayın · Enter bitir · C ile kapat' : 'Click points · Enter to finish',
    rect: tr ? 'İki köşe' : 'Two corners',
    circle: tr ? 'Merkez, sonra yarıçap (veya yazın)' : 'Centre, then radius (or type it)',
    arc: tr ? 'Başlangıç, yay üzerinde bir nokta, bitiş' : 'Start, a point on the arc, end',
    dim: tr ? 'İki nokta, sonra ölçü çizgisinin yeri' : 'Two points, then where the dimension line goes',
    text: tr ? 'Metnin yerini tıklayın' : 'Click where the text goes',
    measure: tr ? 'İki nokta: mesafe ve açı' : 'Two points: distance and angle',
  };

  const menus: Menu[] = [
    {
      label: tr ? 'Dosya' : 'File',
      items: [
        { label: tr ? 'DXF olarak kaydet (AutoCAD)' : 'Save as DXF (AutoCAD)', run: () => void exportDxf() },
        { label: tr ? 'SVG olarak kaydet (ölçekli mm)' : 'Save as SVG (to scale, mm)', run: () => void exportSvg() },
      ],
    },
    {
      label: tr ? 'Düzen' : 'Edit',
      items: [
        { label: tr ? 'Geri al' : 'Undo', keys: 'Ctrl Z', run: undo, disabled: !past.length },
        { label: tr ? 'Yinele' : 'Redo', keys: 'Ctrl Y', run: redo, disabled: !future.length },
        'sep',
        { label: tr ? 'Tümünü seç' : 'Select all', keys: 'Ctrl A', run: () => setSel(new Set(visible.map((x) => x.id))) },
        { label: tr ? 'Sil' : 'Delete', keys: 'Del', run: del, disabled: !sel.size },
      ],
    },
    {
      label: tr ? 'Görünüm' : 'View',
      items: [
        { label: tr ? 'Tümünü sığdır' : 'Zoom to fit', keys: 'F', run: fitAll },
        { label: tr ? 'Izgara' : 'Grid', keys: 'F7', checked: gridOn, run: () => setGridOn(!gridOn) },
        { label: tr ? 'Nesne yakalama' : 'Object snap', keys: 'F3', checked: snapOn, run: () => setSnapOn(!snapOn) },
        { label: 'Ortho', keys: 'F8', checked: ortho, run: () => setOrtho(!ortho) },
        'sep',
        ...[1, 5, 10, 25].map((g) => ({ label: `${tr ? 'Izgara' : 'Grid'} ${g} mm`, checked: d.grid === g, run: () => setD({ ...d, grid: g }) })),
      ],
    },
  ];

  // rubber band preview
  const last = pts.at(-1);
  const preview: React.ReactNode[] = [];
  const stroke = 'var(--accent)';
  if (last && ['line', 'poly', 'measure', 'dim'].includes(tool) && !(tool === 'dim' && pts.length === 2)) preview.push(<line key="l" x1={sx(last[0])} y1={sy(last[1])} x2={sx(cursor[0])} y2={sy(cursor[1])} stroke={stroke} strokeDasharray="4 3" />);
  if (tool === 'poly' && pts.length > 1) preview.push(<polyline key="p" points={pts.map((q) => `${sx(q[0])},${sy(q[1])}`).join(' ')} fill="none" stroke={stroke} />);
  if (tool === 'rect' && last) preview.push(<rect key="r" x={Math.min(sx(last[0]), sx(cursor[0]))} y={Math.min(sy(last[1]), sy(cursor[1]))} width={Math.abs(sx(cursor[0]) - sx(last[0]))} height={Math.abs(sy(cursor[1]) - sy(last[1]))} fill="none" stroke={stroke} strokeDasharray="4 3" />);
  if (tool === 'circle' && last) preview.push(<circle key="c" cx={sx(last[0])} cy={sy(last[1])} r={dist(last, cursor) * view.s} fill="none" stroke={stroke} strokeDasharray="4 3" />);
  if (tool === 'arc' && pts.length === 2) {
    const a = arc3(pts[0], pts[1], cursor);
    if (a) preview.push(<Draw key="a" e={{ id: 'pv', layer: '', type: 'arc', ...a }} sx={sx} sy={sy} s={view.s} color={stroke} />);
  }
  if (tool === 'dim' && pts.length === 2) {
    const [a, b] = pts;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const off = -(cursor[0] - a[0]) * Math.sin(ang) + (cursor[1] - a[1]) * Math.cos(ang);
    preview.push(<Draw key="d" e={{ id: 'pv', layer: '', type: 'dim', a, b, off }} sx={sx} sy={sy} s={view.s} color={stroke} />);
  }

  // grid lines (only when they're far enough apart)
  const gridLines: React.ReactNode[] = [];
  if (gridOn && d.grid * view.s >= 6) {
    const [wx0, wy0] = toWorld(0, size.h);
    const [wx1, wy1] = toWorld(size.w, 0);
    for (let x = Math.ceil(wx0 / d.grid) * d.grid; x <= wx1; x += d.grid) gridLines.push(<line key={`x${x}`} x1={sx(x)} y1={0} x2={sx(x)} y2={size.h} stroke={Math.abs(x) < 1e-9 ? 'var(--line-strong)' : 'var(--line)'} strokeWidth={Math.round(x / d.grid) % 10 === 0 ? 1 : 0.4} />);
    for (let y = Math.ceil(wy0 / d.grid) * d.grid; y <= wy1; y += d.grid) gridLines.push(<line key={`y${y}`} x1={0} y1={sy(y)} x2={size.w} y2={sy(y)} stroke={Math.abs(y) < 1e-9 ? 'var(--line-strong)' : 'var(--line)'} strokeWidth={Math.round(y / d.grid) % 10 === 0 ? 1 : 0.4} />);
  }

  const one = sel.size === 1 ? d.ents.find((x) => sel.has(x.id)) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MenuBar menus={menus} />
      <div className="flex flex-wrap items-center gap-0.5 border-y border-line bg-sunken px-1 py-1">
        {tools.map(([id, Icon, label, key]) => (
          <ToolBtn key={id} label={`${label} (${key})`} active={tool === id} onClick={() => (setTool(id), setPts([]))}>
            <Icon size={15} />
          </ToolBtn>
        ))}
        <Sep />
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} onClick={undo} disabled={!past.length}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} onClick={redo} disabled={!future.length}>
          <Redo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Sil' : 'Delete'} onClick={del} disabled={!sel.size}>
          <Trash2 size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Izgara (F7)' : 'Grid (F7)'} active={gridOn} onClick={() => setGridOn(!gridOn)}>
          <Grid3x3 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Nesne yakalama (F3)' : 'Object snap (F3)'} active={snapOn} onClick={() => setSnapOn(!snapOn)}>
          <Magnet size={15} />
        </ToolBtn>
        <button type="button" onClick={() => setOrtho(!ortho)} className={cx('h-8 rounded-md px-2 font-mono text-2xs', ortho ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2')}>
          ORTHO
        </button>
        <button type="button" onClick={fitAll} className="ml-auto h-8 rounded-md px-2 text-2xs text-muted hover:bg-surface-2">
          {tr ? 'Sığdır' : 'Fit'}
        </button>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="relative min-h-0 min-w-0 flex-1 bg-[#0d0f12]" onContextMenu={(e) => e.preventDefault()} data-native-menu>
          <svg
            ref={svg}
            width={size.w}
            height={size.h}
            className="absolute inset-0 cursor-crosshair touch-none select-none"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onWheel={onWheel}
            onDoubleClick={() => tool === 'poly' && finishPoly(false)}
          >
            <defs>
              <marker id="cad-tick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto">
                <path d="M2 8 L8 2" stroke="context-stroke" strokeWidth="1.5" />
              </marker>
            </defs>
            {gridLines}
            {visible.map((e) => (
              <Draw key={e.id} e={e} sx={sx} sy={sy} s={view.s} color={sel.has(e.id) ? '#facc15' : (layerOf(e)?.color ?? '#e5e7eb')} dashed={sel.has(e.id)} />
            ))}
            {preview}
            {tool === 'measure' && pts.length === 2 && (
              <text x={sx(mid(pts[0], pts[1])[0])} y={sy(mid(pts[0], pts[1])[1]) - 8} fill="var(--accent)" fontSize="12" textAnchor="middle" fontFamily="monospace">
                {dist(pts[0], pts[1]).toFixed(2)} mm · {angleDeg(pts[0], pts[1]).toFixed(1)}°
              </text>
            )}
            {box && <rect x={Math.min(sx(box[0][0]), sx(box[1][0]))} y={Math.min(sy(box[0][1]), sy(box[1][1]))} width={Math.abs(sx(box[1][0]) - sx(box[0][0]))} height={Math.abs(sy(box[1][1]) - sy(box[0][1]))} fill="#60a5fa22" stroke="#60a5fa" strokeDasharray="3 2" />}
            {/* crosshair + snap marker */}
            <line x1={sx(cursor[0]) - 12} y1={sy(cursor[1])} x2={sx(cursor[0]) + 12} y2={sy(cursor[1])} stroke="#fff" strokeOpacity={0.6} />
            <line x1={sx(cursor[0])} y1={sy(cursor[1]) - 12} x2={sx(cursor[0])} y2={sy(cursor[1]) + 12} stroke="#fff" strokeOpacity={0.6} />
            {snapHit && <rect x={sx(snapHit.p[0]) - 6} y={sy(snapHit.p[1]) - 6} width={12} height={12} fill="none" stroke="#22c55e" strokeWidth={2} transform={snapHit.kind === 'mid' ? `rotate(45 ${sx(snapHit.p[0])} ${sy(snapHit.p[1])})` : undefined} />}
          </svg>
          <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 font-mono text-2xs text-white/80">
            X {cursor[0].toFixed(2)} · Y {cursor[1].toFixed(2)}
            {last && ` · L ${dist(last, cursor).toFixed(2)} · ∠ ${angleDeg(last, cursor).toFixed(1)}°`}
            {snapHit && ` · ${snapHit.kind}`}
          </div>
        </div>
        <div className="flex w-56 shrink-0 flex-col gap-2 overflow-auto border-l border-line bg-sunken p-2 text-xs">
          <div className="flex items-center text-xs font-medium text-muted">
            {tr ? 'Katmanlar' : 'Layers'}
            <button
              type="button"
              className="ml-auto rounded p-0.5 hover:bg-surface-2"
              onClick={() => {
                const name = prompt(tr ? 'Katman adı' : 'Layer name');
                if (name) commit({ ...d, layers: [...d.layers, { id: eid(), name, color: '#a3e635', visible: true, locked: false }] });
              }}
            >
              <Plus size={13} />
            </button>
          </div>
          {d.layers.map((l) => (
            <div key={l.id} onClick={() => setD({ ...d, active: l.id })} className={cx('flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1', d.active === l.id ? 'bg-accent-soft' : 'hover:bg-surface-2')}>
              <label className="size-3.5 cursor-pointer rounded-sm border border-line" style={{ background: l.color }} onClick={(e) => e.stopPropagation()}>
                <input type="color" value={l.color} onChange={(e) => setD({ ...d, layers: d.layers.map((x) => (x.id === l.id ? { ...x, color: e.target.value } : x)) })} className="sr-only" />
              </label>
              <span className="flex-1 truncate">{l.name}</span>
              <button type="button" onClick={(e) => (e.stopPropagation(), setD({ ...d, layers: d.layers.map((x) => (x.id === l.id ? { ...x, visible: !x.visible } : x)) }))} className="text-faint hover:text-fg">
                {l.visible ? <Eye size={12} /> : <EyeOff size={12} />}
              </button>
              <button type="button" onClick={(e) => (e.stopPropagation(), setD({ ...d, layers: d.layers.map((x) => (x.id === l.id ? { ...x, locked: !x.locked } : x)) }))} className="text-faint hover:text-fg">
                {l.locked ? <Lock size={12} /> : <LockOpen size={12} />}
              </button>
            </div>
          ))}
          <div className="mt-2 border-t border-line pt-2 text-xs font-medium text-muted">{tr ? 'Özellikler' : 'Properties'}</div>
          {!sel.size ? (
            <p className="text-2xs text-faint">{hint[tool]}</p>
          ) : one ? (
            <Props e={one} tr={tr} layers={d.layers} onChange={(e) => commit({ ...d, ents: d.ents.map((x) => (x.id === e.id ? e : x)) })} />
          ) : (
            <p className="text-2xs text-muted">
              {sel.size} {tr ? 'öğe seçili' : 'items selected'}
            </p>
          )}
          {sel.size > 0 && (
            <select
              className="h-7 rounded-md border border-line bg-surface px-2 text-2xs"
              value=""
              onChange={(e) => commit({ ...d, ents: d.ents.map((x) => (sel.has(x.id) ? { ...x, layer: e.target.value } : x)) })}
            >
              <option value="">{tr ? 'Katmana taşı…' : 'Move to layer…'}</option>
              {d.layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          )}
          <div className="mt-auto flex flex-col gap-1 border-t border-line pt-2">
            <span className="text-2xs text-faint">{hint[tool]}</span>
            <input
              id="cad-cmd"
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.preventDefault(), submitCmd());
                if (e.key === 'Escape') (setCmd(''), (e.target as HTMLInputElement).blur());
              }}
              placeholder={tr ? 'x,y · @dx,dy · @uzunluk<açı · uzunluk' : 'x,y · @dx,dy · @len<angle · length'}
              className="h-7 rounded-md border border-line bg-surface px-2 font-mono text-2xs outline-none focus:border-accent"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Draw({ e, sx, sy, s, color, dashed }: { e: Ent; sx: (x: number) => number; sy: (y: number) => number; s: number; color: string; dashed?: boolean }) {
  const st = { stroke: color, fill: 'none', strokeWidth: 1.3, strokeDasharray: dashed ? '6 3' : undefined };
  switch (e.type) {
    case 'line':
      return <line x1={sx(e.a[0])} y1={sy(e.a[1])} x2={sx(e.b[0])} y2={sy(e.b[1])} {...st} />;
    case 'poly':
      return e.closed ? <polygon points={e.pts.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ')} {...st} /> : <polyline points={e.pts.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ')} {...st} />;
    case 'circle':
      return <circle cx={sx(e.c[0])} cy={sy(e.c[1])} r={e.r * s} {...st} />;
    case 'arc': {
      const at = (a: number) => [sx(e.c[0] + e.r * Math.cos((a * Math.PI) / 180)), sy(e.c[1] + e.r * Math.sin((a * Math.PI) / 180))];
      const [x0, y0] = at(e.a0);
      const [x1, y1] = at(e.a1);
      const large = ((e.a1 - e.a0 + 360) % 360) > 180 ? 1 : 0;
      return <path d={`M${x0},${y0} A${e.r * s},${e.r * s} 0 ${large} 0 ${x1},${y1}`} {...st} />;
    }
    case 'text':
      return (
        <text x={sx(e.at[0])} y={sy(e.at[1])} fill={color} fontSize={e.h * s} fontFamily="Arial">
          {e.text}
        </text>
      );
    case 'dim': {
      const ang = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
      const o: P = [-Math.sin(ang) * e.off, Math.cos(ang) * e.off];
      const a2: P = [e.a[0] + o[0], e.a[1] + o[1]];
      const b2: P = [e.b[0] + o[0], e.b[1] + o[1]];
      const m = mid(a2, b2);
      const deg = (-ang * 180) / Math.PI;
      const flip = deg > 90 || deg < -90 ? 180 : 0;
      return (
        <g>
          <line x1={sx(e.a[0])} y1={sy(e.a[1])} x2={sx(a2[0])} y2={sy(a2[1])} {...st} strokeWidth={0.8} />
          <line x1={sx(e.b[0])} y1={sy(e.b[1])} x2={sx(b2[0])} y2={sy(b2[1])} {...st} strokeWidth={0.8} />
          <line x1={sx(a2[0])} y1={sy(a2[1])} x2={sx(b2[0])} y2={sy(b2[1])} {...st} markerStart="url(#cad-tick)" markerEnd="url(#cad-tick)" />
          <text x={sx(m[0])} y={sy(m[1]) - 4} fill={color} fontSize={12} textAnchor="middle" fontFamily="monospace" transform={`rotate(${deg + flip} ${sx(m[0])} ${sy(m[1])})`}>
            {dist(e.a, e.b).toFixed(dist(e.a, e.b) % 1 ? 2 : 0)}
          </text>
        </g>
      );
    }
  }
}

function Props({ e, tr, onChange }: { e: Ent; tr: boolean; layers: Drawing['layers']; onChange: (e: Ent) => void }) {
  const N = ({ label, v, set }: { label: string; v: number; set: (n: number) => void }) => (
    <label className="flex items-center gap-2 text-2xs text-muted">
      <span className="w-14">{label}</span>
      <input type="number" defaultValue={Math.round(v * 1000) / 1000} key={v} onBlur={(ev) => Number.isFinite(+ev.target.value) && +ev.target.value !== v && set(+ev.target.value)} className="h-6 min-w-0 flex-1 rounded border border-line bg-surface px-1.5 font-mono text-2xs" />
    </label>
  );
  switch (e.type) {
    case 'line':
      return (
        <div className="flex flex-col gap-1">
          <N label="X1" v={e.a[0]} set={(n) => onChange({ ...e, a: [n, e.a[1]] })} />
          <N label="Y1" v={e.a[1]} set={(n) => onChange({ ...e, a: [e.a[0], n] })} />
          <N label="X2" v={e.b[0]} set={(n) => onChange({ ...e, b: [n, e.b[1]] })} />
          <N label="Y2" v={e.b[1]} set={(n) => onChange({ ...e, b: [e.b[0], n] })} />
          <N
            label={tr ? 'Uzunluk' : 'Length'}
            v={dist(e.a, e.b)}
            set={(n) => {
              const l = dist(e.a, e.b) || 1;
              onChange({ ...e, b: [e.a[0] + ((e.b[0] - e.a[0]) / l) * n, e.a[1] + ((e.b[1] - e.a[1]) / l) * n] });
            }}
          />
          <span className="font-mono text-2xs text-faint">∠ {angleDeg(e.a, e.b).toFixed(2)}°</span>
        </div>
      );
    case 'circle':
      return (
        <div className="flex flex-col gap-1">
          <N label="X" v={e.c[0]} set={(n) => onChange({ ...e, c: [n, e.c[1]] })} />
          <N label="Y" v={e.c[1]} set={(n) => onChange({ ...e, c: [e.c[0], n] })} />
          <N label={tr ? 'Yarıçap' : 'Radius'} v={e.r} set={(n) => onChange({ ...e, r: Math.max(0.01, n) })} />
          <span className="font-mono text-2xs text-faint">
            Ø {(e.r * 2).toFixed(2)} · {tr ? 'alan' : 'area'} {(Math.PI * e.r * e.r).toFixed(1)} mm²
          </span>
        </div>
      );
    case 'poly': {
      let len = 0;
      for (let i = 1; i < e.pts.length; i++) len += dist(e.pts[i - 1], e.pts[i]);
      if (e.closed) len += dist(e.pts[e.pts.length - 1], e.pts[0]);
      let area = 0;
      if (e.closed) for (let i = 0; i < e.pts.length; i++) area += e.pts[i][0] * e.pts[(i + 1) % e.pts.length][1] - e.pts[(i + 1) % e.pts.length][0] * e.pts[i][1];
      return (
        <div className="flex flex-col gap-1 font-mono text-2xs text-muted">
          <span>
            {e.pts.length} {tr ? 'köşe' : 'vertices'} · {tr ? 'çevre' : 'length'} {len.toFixed(2)}
          </span>
          {e.closed && (
            <span>
              {tr ? 'alan' : 'area'} {Math.abs(area / 2).toFixed(2)} mm²
            </span>
          )}
          <button type="button" className="self-start rounded border border-line px-2 py-0.5 hover:bg-surface-2" onClick={() => onChange({ ...e, closed: !e.closed })}>
            {e.closed ? (tr ? 'Aç' : 'Open') : tr ? 'Kapat' : 'Close'}
          </button>
        </div>
      );
    }
    case 'text':
      return (
        <div className="flex flex-col gap-1">
          <input defaultValue={e.text} key={e.text} onBlur={(ev) => onChange({ ...e, text: ev.target.value })} className="h-6 rounded border border-line bg-surface px-1.5 text-2xs" />
          <N label={tr ? 'Yükseklik' : 'Height'} v={e.h} set={(n) => onChange({ ...e, h: Math.max(0.5, n) })} />
        </div>
      );
    case 'arc':
      return (
        <div className="flex flex-col gap-1">
          <N label={tr ? 'Yarıçap' : 'Radius'} v={e.r} set={(n) => onChange({ ...e, r: Math.max(0.01, n) })} />
          <N label={tr ? 'Başl. açı' : 'Start°'} v={e.a0} set={(n) => onChange({ ...e, a0: n })} />
          <N label={tr ? 'Bitiş açı' : 'End°'} v={e.a1} set={(n) => onChange({ ...e, a1: n })} />
        </div>
      );
    case 'dim':
      return <span className="font-mono text-2xs text-muted">{dist(e.a, e.b).toFixed(2)} mm</span>;
  }
}

