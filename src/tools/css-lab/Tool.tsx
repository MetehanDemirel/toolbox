import { useState } from 'react';
import { Plus, Shuffle, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, CopyButton, IconButton, NumField, Panel, Segmented, Split, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { fluid, gradientCss, layered, shadowCss, type GradKind, type Shadow, type Stop } from './core';

export default function CssLab({ section = 'gradient' }: ToolProps) {
  if (section === 'shadow') return <ShadowTab />;
  if (section === 'shape') return <ShapeTab />;
  if (section === 'fluid') return <FluidTab />;
  return <GradientTab />;
}

function Range({ label, value, onChange, min, max, step = 1, unit = '' }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-(--accent)" />
      <span className="w-14 text-right font-mono text-2xs text-faint">
        {value}
        {unit}
      </span>
    </label>
  );
}

function Code({ css }: { css: string }) {
  return (
    <Panel label="CSS" actions={<CopyButton text={css} />}>
      <pre className="overflow-auto whitespace-pre-wrap p-3 font-mono text-(length:--code-size)">{css}</pre>
    </Panel>
  );
}

const rndHex = () => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');

function GradientTab() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [kind, setKind] = useState<GradKind>('linear');
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState<Stop[]>([
    { color: '#b4e33d', pos: 0 },
    { color: '#1f8a70', pos: 55 },
    { color: '#0b2447', pos: 100 },
  ]);
  const value = gradientCss(kind, angle, stops);
  const upd = (i: number, p: Partial<Stop>) => setStops(stops.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <ToolBody>
      <Split>
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <Toolbar>
            <Segmented id="gk" value={kind} onChange={setKind} options={[{ value: 'linear', label: tr ? 'Doğrusal' : 'Linear' }, { value: 'radial', label: tr ? 'Dairesel' : 'Radial' }, { value: 'conic', label: tr ? 'Konik' : 'Conic' }]} />
            <Button variant="ghost" onClick={() => setStops(stops.map((s) => ({ ...s, color: rndHex() })))}>
              <Shuffle size={13} /> {tr ? 'Rastgele' : 'Random'}
            </Button>
          </Toolbar>
          {kind !== 'radial' && <Range label={tr ? 'Açı' : 'Angle'} value={angle} onChange={setAngle} min={0} max={360} unit="°" />}
          {stops.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <ColorSwatch value={s.color} onChange={(color) => upd(i, { color })} />
              <div className="flex-1">
                <Range label={`${tr ? 'Durak' : 'Stop'} ${i + 1}`} value={s.pos} onChange={(pos) => upd(i, { pos })} min={0} max={100} unit="%" />
              </div>
              <IconButton label={tr ? 'Sil' : 'Remove'} disabled={stops.length <= 2} onClick={() => setStops(stops.filter((_, j) => j !== i))}>
                <Trash2 size={13} />
              </IconButton>
            </div>
          ))}
          <Button variant="ghost" className="self-start" onClick={() => setStops([...stops, { color: rndHex(), pos: 50 }])}>
            <Plus size={13} /> {tr ? 'Durak ekle' : 'Add stop'}
          </Button>
        </Panel>
        <div className="flex flex-col gap-3">
          <div className="h-56 rounded-lg border border-line" style={{ background: value }} />
          <Code css={`background: ${value};`} />
        </div>
      </Split>
    </ToolBody>
  );
}

function ShadowTab() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [list, setList] = useState<Shadow[]>(layered(4));
  const [sel, setSel] = useState(0);
  const [radius, setRadius] = useState(12);
  const s = list[Math.min(sel, list.length - 1)];
  const upd = (p: Partial<Shadow>) => setList(list.map((x, j) => (j === sel ? { ...x, ...p } : x)));
  const value = shadowCss(list);
  return (
    <ToolBody>
      <Split>
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <Toolbar>
            <span className="text-2xs text-faint">{tr ? 'Hazır' : 'Presets'}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <Button key={n} variant="ghost" onClick={() => { setList(layered(n)); setSel(0); }}>
                {tr ? 'Yükseklik' : 'Elevation'} {n}
              </Button>
            ))}
          </Toolbar>
          <Toolbar>
            {list.map((_, i) => (
              <Button key={i} variant={i === sel ? 'solid' : 'ghost'} onClick={() => setSel(i)}>
                {tr ? 'Katman' : 'Layer'} {i + 1}
              </Button>
            ))}
            <IconButton label={tr ? 'Katman ekle' : 'Add layer'} onClick={() => { setList([...list, { x: 0, y: 4, blur: 12, spread: 0, color: '#000000', alpha: 0.15, inset: false }]); setSel(list.length); }}>
              <Plus size={13} />
            </IconButton>
            <IconButton label={tr ? 'Katmanı sil' : 'Remove layer'} disabled={list.length < 2} onClick={() => { setList(list.filter((_, j) => j !== sel)); setSel(0); }}>
              <Trash2 size={13} />
            </IconButton>
          </Toolbar>
          {s && (
            <>
              <Range label="X" value={s.x} onChange={(x) => upd({ x })} min={-50} max={50} unit="px" />
              <Range label="Y" value={s.y} onChange={(y) => upd({ y })} min={-50} max={50} unit="px" />
              <Range label={tr ? 'Bulanıklık' : 'Blur'} value={s.blur} onChange={(blur) => upd({ blur })} min={0} max={100} unit="px" />
              <Range label={tr ? 'Yayılma' : 'Spread'} value={s.spread} onChange={(spread) => upd({ spread })} min={-30} max={30} unit="px" />
              <Range label={tr ? 'Opaklık' : 'Opacity'} value={s.alpha} onChange={(alpha) => upd({ alpha })} min={0} max={1} step={0.01} />
              <Toolbar>
                <ColorSwatch value={s.color} onChange={(color) => upd({ color })} label={tr ? 'Renk' : 'Colour'} />
                <Toggle checked={s.inset} onChange={(inset) => upd({ inset })} label="inset" />
              </Toolbar>
            </>
          )}
          <Range label={tr ? 'Köşe' : 'Radius'} value={radius} onChange={setRadius} min={0} max={48} unit="px" />
        </Panel>
        <div className="flex flex-col gap-3">
          <div className="grid h-56 place-items-center rounded-lg border border-line bg-[#f4f5f7]">
            <div className="size-32 bg-white" style={{ boxShadow: value.replace(/\n\s*/g, ' '), borderRadius: radius }} />
          </div>
          <Code css={`border-radius: ${radius}px;\nbox-shadow:\n  ${value};`} />
        </div>
      </Split>
    </ToolBody>
  );
}

function ShapeTab() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [v, setV] = useState([30, 70, 70, 30, 30, 30, 70, 70]);
  const value = `${v[0]}% ${100 - v[0]}% ${100 - v[1]}% ${v[1]}% / ${v[4]}% ${v[5]}% ${100 - v[5]}% ${100 - v[4]}%`;
  const labels = tr ? ['Üst', 'Alt', '', '', 'Sol', 'Sağ'] : ['Top', 'Bottom', '', '', 'Left', 'Right'];
  return (
    <ToolBody>
      <Split>
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          {[0, 1, 4, 5].map((i) => (
            <Range key={i} label={labels[i]} value={v[i]} onChange={(n) => setV(v.map((x, j) => (j === i ? n : x)))} min={0} max={100} unit="%" />
          ))}
          <Button variant="ghost" className="self-start" onClick={() => setV(v.map(() => 15 + Math.round(Math.random() * 70)))}>
            <Shuffle size={13} /> {tr ? 'Rastgele blob' : 'Random blob'}
          </Button>
        </Panel>
        <div className="flex flex-col gap-3">
          <div className="grid h-64 place-items-center rounded-lg border border-line bg-sunken">
            <div className="size-48 bg-accent transition-[border-radius] duration-300" style={{ borderRadius: value }} />
          </div>
          <Code css={`border-radius: ${value};`} />
        </div>
      </Split>
    </ToolBody>
  );
}

function FluidTab() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [minPx, setMinPx] = useState(16);
  const [maxPx, setMaxPx] = useState(24);
  const [minVw, setMinVw] = useState(360);
  const [maxVw, setMaxVw] = useState(1280);
  const [prop, setProp] = useState<'font-size' | 'padding' | 'gap'>('font-size');
  const ok = maxVw > minVw;
  const value = ok ? fluid(minPx, maxPx, minVw, maxVw) : '';
  const [vw, setVw] = useState(800);
  const at = Math.min(maxPx, Math.max(minPx, minPx + ((maxPx - minPx) * (vw - minVw)) / (maxVw - minVw)));
  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-wrap items-end gap-3 p-3">
        <NumField lang={lang} label={tr ? 'En küçük (px)' : 'Min size (px)'} value={minPx} onChange={setMinPx} className="w-20" />
        <NumField lang={lang} label={tr ? 'En büyük (px)' : 'Max size (px)'} value={maxPx} onChange={setMaxPx} className="w-20" />
        <NumField lang={lang} label={tr ? 'Dar ekran (px)' : 'Min viewport (px)'} value={minVw} onChange={setMinVw} className="w-20" />
        <NumField lang={lang} label={tr ? 'Geniş ekran (px)' : 'Max viewport (px)'} value={maxVw} onChange={setMaxVw} className="w-20" />
        <Segmented id="fprop" value={prop} onChange={setProp} options={['font-size', 'padding', 'gap'].map((p) => ({ value: p as 'gap', label: p }))} />
      </Panel>
      {ok && (
        <>
          <Code css={`${prop}: ${value};`} />
          <Panel label={tr ? 'Önizleme' : 'Preview'} bodyClassName="flex flex-col gap-3 p-3">
            <Range label={tr ? 'Ekran' : 'Viewport'} value={vw} onChange={setVw} min={Math.min(320, minVw)} max={Math.max(1920, maxVw)} unit="px" />
            <p className="font-mono text-2xs text-faint">
              {vw}px → {at.toFixed(1)}px
            </p>
            <p style={{ fontSize: at }} className="font-semibold">
              {tr ? 'Pijamalı hasta yağız şoföre çabucak güvendi' : 'The quick brown fox jumps over the lazy dog'}
            </p>
          </Panel>
        </>
      )}
    </ToolBody>
  );
}
