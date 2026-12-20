import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Check, Pipette, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, cx, Input, KVList, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { contrast, dominant, formats, harmony, mix, parseColor, scale, simulate, toHex, wcag, type Cvd, type Harmony, type RGB } from './core';

const DEFAULT = '#b4e33d';

function useColor(initial: string, input: ToolProps['input']) {
  const [text, setText] = useState(initial);
  useEffect(() => {
    if (input?.text && parseColor(input.text)) setText(input.text.trim());
  }, [input]);
  const color = useMemo(() => parseColor(text), [text]);
  return [text, setText, color] as const;
}

const hasEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;
async function pick(): Promise<string | null> {
  try {
    // @ts-expect-error EyeDropper is Chromium-only and missing from lib.dom
    const r = await new window.EyeDropper().open();
    return r.sRGBHex as string;
  } catch {
    return null;
  }
}

function ColorInput({ text, setText, color }: { text: string; setText: (s: string) => void; color: RGB | null }) {
  return (
    <div className="flex items-center gap-2">
      <label className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-line" style={{ background: color ? toHex(color) : 'transparent' }}>
        <input type="color" value={color ? toHex({ ...color, a: 1 }) : '#000000'} onChange={(e) => setText(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <Input value={text} onChange={(e) => setText(e.target.value)} className={cx('h-8 w-56 font-mono', !color && 'border-err')} spellCheck={false} />
      {hasEyeDropper && (
        <Button variant="ghost" onClick={() => void pick().then((c) => c && setText(c))} aria-label="Eyedropper">
          <Pipette size={14} />
        </Button>
      )}
    </div>
  );
}

const Swatch = ({ c, label, big }: { c: RGB; label?: string; big?: boolean }) => {
  const hex = toHex(c);
  const dark = contrast(c, { r: 0, g: 0, b: 0, a: 1 }) > 7;
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(hex)}
      title={hex}
      className={cx('flex min-w-0 flex-1 flex-col justify-end rounded-md p-2 text-left font-mono text-2xs transition-transform active:scale-[0.98]', big ? 'h-24' : 'h-16')}
      style={{ background: hex, color: dark ? '#000' : '#fff' }}
    >
      {label && <span className="opacity-70">{label}</span>}
      <span>{hex}</span>
    </button>
  );
};

export default function ColorToolkit({ input, section = 'convert' }: ToolProps) {
  if (section === 'contrast') return <ContrastTab input={input} />;
  if (section === 'palette') return <PaletteTab input={input} />;
  if (section === 'vision') return <VisionTab input={input} />;
  return <ConvertTab input={input} />;
}

function ConvertTab({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const [text, setText, color] = useColor(DEFAULT, input);
  const f = color && formats(color);
  return (
    <ToolBody>
      <Toolbar>
        <ColorInput text={text} setText={setText} color={color} />
        <Status tone={color ? 'ok' : 'err'} items={[color ? (lang === 'tr' ? 'Geçerli renk' : 'Valid colour') : lang === 'tr' ? 'Tanınmadı' : 'Not recognised']} />
      </Toolbar>
      {f && color && (
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <Panel bodyClassName="p-3">
            <div className="h-40 rounded-md border border-line" style={{ background: f.hex }} />
          </Panel>
          <Panel label={lang === 'tr' ? 'Biçimler' : 'Formats'}>
            <KVList
              rows={[
                ['HEX', f.hex, f.hex],
                ['RGB', f.rgb, f.rgb],
                ['HSL', f.hsl, f.hsl],
                ['OKLCH', f.oklch, f.oklch],
                ['Int', f.int, f.int],
                ['CSS var', `--color: ${f.hex};`, `--color: ${f.hex};`],
              ]}
            />
          </Panel>
          <Panel label={lang === 'tr' ? 'Tonlar' : 'Tints & shades'} className="lg:col-span-2" bodyClassName="flex gap-1 p-3">
            {[0.9, 0.7, 0.5, 0.3, 0.15].map((t) => (
              <Swatch key={'w' + t} c={mix(color, { r: 1, g: 1, b: 1, a: 1 }, t)} />
            ))}
            <Swatch c={color} />
            {[0.15, 0.3, 0.5, 0.7, 0.9].map((t) => (
              <Swatch key={'b' + t} c={mix(color, { r: 0, g: 0, b: 0, a: 1 }, t)} />
            ))}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}

function ContrastTab({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [fgT, setFg, fg] = useColor('#1a1a1a', input);
  const [bgT, setBg, bg] = useColor('#b4e33d', null);
  const ratio = fg && bg ? contrast(fg, bg) : null;
  const w = ratio ? wcag(ratio) : null;
  const pass = (ok: boolean, label: string) => (
    <div className={cx('flex items-center justify-between rounded-md border px-3 py-2 text-xs', ok ? 'border-ok/40 text-ok' : 'border-err/40 text-err')}>
      <span>{label}</span>
      <span className="flex items-center gap-1 font-mono">
        {ok ? <Check size={12} /> : <X size={12} />}
        {ok ? (tr ? 'Geçti' : 'Pass') : tr ? 'Kaldı' : 'Fail'}
      </span>
    </div>
  );
  return (
    <ToolBody>
      <Toolbar>
        <span className="w-16 text-2xs text-faint">{tr ? 'Yazı' : 'Text'}</span>
        <ColorInput text={fgT} setText={setFg} color={fg} />
        <Button variant="ghost" onClick={() => { setFg(bgT); setBg(fgT); }}>
          <ArrowUpDown size={13} /> {tr ? 'Değiştir' : 'Swap'}
        </Button>
      </Toolbar>
      <Toolbar>
        <span className="w-16 text-2xs text-faint">{tr ? 'Arka plan' : 'Background'}</span>
        <ColorInput text={bgT} setText={setBg} color={bg} />
      </Toolbar>
      {fg && bg && ratio && w && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel bodyClassName="flex flex-col gap-2 p-6" className="overflow-hidden">
            <div className="-m-6 flex flex-col gap-2 p-6" style={{ background: toHex(bg), color: toHex(fg) }}>
              <p className="text-2xl font-semibold">{tr ? 'Büyük başlık' : 'Large heading'}</p>
              <p className="text-sm">{tr ? 'Normal gövde metni böyle görünür. Pijamalı hasta yağız şoföre çabucak güvendi.' : 'Body text looks like this. The quick brown fox jumps over the lazy dog.'}</p>
              <p className="text-2xs">{tr ? 'Küçük yazı 11px' : 'Small text 11px'}</p>
            </div>
          </Panel>
          <Panel label="WCAG 2.2" bodyClassName="flex flex-col gap-2 p-3">
            <p className="font-mono text-3xl font-semibold">
              {ratio.toFixed(2)}
              <span className="text-faint">:1</span>
            </p>
            {pass(w.aaNormal, tr ? 'AA normal metin (4.5)' : 'AA normal text (4.5)')}
            {pass(w.aaLarge, tr ? 'AA büyük metin / arayüz (3)' : 'AA large text / UI (3)')}
            {pass(w.aaaNormal, tr ? 'AAA normal metin (7)' : 'AAA normal text (7)')}
            {pass(w.aaaLarge, tr ? 'AAA büyük metin (4.5)' : 'AAA large text (4.5)')}
          </Panel>
        </div>
      )}
    </ToolBody>
  );
}

const HARMONIES: { v: Harmony; tr: string; en: string }[] = [
  { v: 'complementary', tr: 'Tamamlayıcı', en: 'Complementary' },
  { v: 'analogous', tr: 'Komşu', en: 'Analogous' },
  { v: 'triadic', tr: 'Üçlü', en: 'Triadic' },
  { v: 'split', tr: 'Bölünmüş', en: 'Split' },
  { v: 'tetradic', tr: 'Dörtlü', en: 'Tetradic' },
  { v: 'mono', tr: 'Tek renk', en: 'Mono' },
];

function PaletteTab({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText, color] = useColor('#3b82f6', input);
  const [kind, setKind] = useState<Harmony>('analogous');
  const [name, setName] = useState('brand');
  const [fromImg, setFromImg] = useState<{ hex: string; share: number }[]>([]);
  const extract = async (f: File) => {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, bmp.width * k);
    c.height = Math.max(1, bmp.height * k);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const d = dominant(ctx.getImageData(0, 0, c.width, c.height).data, 6);
    setFromImg(d);
    if (d[0]) setText(d[0].hex);
  };
  const steps = color ? scale(color) : [];
  const css = steps.map((s) => `  --color-${name}-${s.step}: ${formats(s.color).oklch};`).join('\n');
  const tw = `@theme {\n${css}\n}`;
  const twObj = `${name}: {\n${steps.map((s) => `  ${s.step}: '${toHex(s.color)}',`).join('\n')}\n}`;
  return (
    <ToolBody>
      <Toolbar>
        <ColorInput text={text} setText={setText} color={color} />
        <Input value={name} onChange={(e) => setName(e.target.value.replace(/[^\w-]/g, '') || 'brand')} className="h-8 w-28 font-mono" aria-label={tr ? 'Renk adı' : 'Colour name'} />
        <label className="cursor-pointer text-xs text-muted hover:text-fg">
          {tr ? 'Görselden palet çıkar' : 'Palette from image'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void extract(e.target.files[0])} />
        </label>
      </Toolbar>
      {fromImg.length > 0 && (
        <Panel label={tr ? 'Görseldeki baskın renkler' : 'Dominant colours in the image'} actions={<CopyButton text={fromImg.map((d) => d.hex).join(', ')} />} bodyClassName="flex gap-1 p-3">
          {fromImg.map((d) => (
            <div key={d.hex} className="flex min-w-0 flex-col gap-1" style={{ flex: Math.max(0.6, d.share * 6) }}>
              <button type="button" onClick={() => setText(d.hex)} className="h-14 rounded-md" style={{ background: d.hex }} aria-label={d.hex} />
              <span className="truncate font-mono text-2xs text-faint">{d.hex} · {Math.round(d.share * 100)}%</span>
            </div>
          ))}
        </Panel>
      )}
      {color && (
        <>
          <Panel
            label={tr ? 'Tailwind ölçeği (OKLCH)' : 'Tailwind scale (OKLCH)'}
            actions={
              <>
                <CopyButton text={tw} />
                <CopyButton text={twObj} />
              </>
            }
            bodyClassName="flex gap-1 p-3"
          >
            {steps.map((s) => (
              <Swatch key={s.step} c={s.color} label={String(s.step)} big />
            ))}
          </Panel>
          <Panel
            label={tr ? 'Uyum' : 'Harmony'}
            actions={<Segmented id="harm" value={kind} onChange={setKind} options={HARMONIES.map((h) => ({ value: h.v, label: tr ? h.tr : h.en }))} />}
            bodyClassName="flex gap-1 p-3"
          >
            {harmony(color, kind).map((c, i) => (
              <Swatch key={i} c={c} big />
            ))}
          </Panel>
          <p className="text-2xs text-faint">{tr ? 'Bir renge tıklayınca HEX kopyalanır. Üstteki kopyala düğmeleri: Tailwind v4 @theme ve v3 config nesnesi.' : 'Click a swatch to copy its HEX. The copy buttons above give a Tailwind v4 @theme block and a v3 config object.'}</p>
        </>
      )}
    </ToolBody>
  );
}

const CVDS: { v: Cvd; tr: string; en: string }[] = [
  { v: 'protanopia', tr: 'Protanopi (kırmızı)', en: 'Protanopia (red)' },
  { v: 'deuteranopia', tr: 'Döteranopi (yeşil)', en: 'Deuteranopia (green)' },
  { v: 'tritanopia', tr: 'Tritanopi (mavi)', en: 'Tritanopia (blue)' },
  { v: 'achromatopsia', tr: 'Akromatopsi (renksiz)', en: 'Achromatopsia (no colour)' },
];

function VisionTab({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [list, setList] = useState(input?.text ?? '#e5484d, #30a46c, #f5a623, #3b82f6, #8e4ec6');
  const colors = list
    .split(/[\s,;]+(?![^(]*\))/)
    .map((s) => parseColor(s))
    .filter((c): c is RGB => !!c);
  return (
    <ToolBody>
      <Input value={list} onChange={(e) => setList(e.target.value)} className="h-8 font-mono" placeholder="#e5484d, #30a46c, …" />
      <Panel bodyClassName="flex flex-col gap-3 p-3">
        <Row label={tr ? 'Normal görüş' : 'Normal vision'} colors={colors} />
        {CVDS.map((k) => (
          <Row key={k.v} label={tr ? k.tr : k.en} colors={colors.map((c) => simulate(c, k.v))} />
        ))}
      </Panel>
      <p className="text-2xs text-faint">{tr ? 'Simülasyon: Machado vd. (2009), tam şiddet. Yan yana benzer görünen renkler bu kişiler için ayırt edilemez.' : 'Simulation: Machado et al. (2009), full severity. Swatches that look alike in a row are hard to tell apart for those viewers.'}</p>
    </ToolBody>
  );
}

const Row = ({ label, colors }: { label: string; colors: RGB[] }) => (
  <div className="flex flex-col gap-1">
    <span className="text-2xs text-faint">{label}</span>
    <div className="flex gap-1">
      {colors.map((c, i) => (
        <Swatch key={i} c={c} />
      ))}
    </div>
  </div>
);
