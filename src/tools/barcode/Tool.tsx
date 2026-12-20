import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, downloadBlob, NumField, Panel, Select, Split, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { eanCheckDigit } from './core';

const FORMATS = ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF14', 'ITF', 'MSI', 'codabar', 'pharmacode'] as const;
type Format = (typeof FORMATS)[number];

function Code({ value, format, opts, onValid }: { value: string; format: Format; opts: { height: number; width: number; text: boolean }; onValid: (ok: boolean) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    let ok = true;
    void import('jsbarcode').then(({ default: JsBarcode }) => {
      if (!ref.current) return;
      try {
        JsBarcode(ref.current, value, { format, height: opts.height, width: opts.width, displayValue: opts.text, margin: 10, background: '#ffffff', lineColor: '#000000', font: 'monospace', valid: (v: boolean) => (ok = v) });
      } catch {
        ok = false;
      }
      onValid(ok);
    });
  }, [value, format, opts.height, opts.width, opts.text, onValid]);

  const save = (kind: 'svg' | 'png') => {
    const svg = new XMLSerializer().serializeToString(ref.current!);
    if (kind === 'svg') return downloadBlob(svg, `${value}.svg`, 'image/svg+xml');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width * 3;
      c.height = img.height * 3;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => b && downloadBlob(b, `${value}.png`, 'image/png'));
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  return (
    <div className="group flex flex-col items-center gap-1 rounded-md border border-line bg-white p-2">
      <svg ref={ref} className="max-w-full" />
      <div className="flex gap-1 opacity-60 transition-opacity group-hover:opacity-100">
        <Button variant="ghost" className="text-black/70 hover:bg-black/5 hover:text-black" onClick={() => save('png')}>PNG</Button>
        <Button variant="ghost" className="text-black/70 hover:bg-black/5 hover:text-black" onClick={() => save('svg')}>SVG</Button>
      </div>
    </div>
  );
}

export default function Barcode({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [text, setText] = useState('869000000000\nTOOLBOX-0042');
  const [format, setFormat] = useState<Format>('CODE128');
  const [height, setHeight] = useState(80);
  const [width, setWidth] = useState(2);
  const [showText, setShowText] = useState(true);
  const [bad, setBad] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (input?.text) setText(input.text);
  }, [input]);

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 50);
  const badCount = Object.entries(bad).filter(([i, b]) => b && +i < lines.length).length;
  const hint =
    format === 'EAN13' || format === 'EAN8' || format === 'UPC'
      ? tr
        ? 'Kontrol hanesi eksikse otomatik eklenir (12 hane → EAN‑13).'
        : 'The check digit is added if missing (12 digits → EAN‑13).'
      : null;
  // EAN/UPC without the check digit: complete it so a pasted 12-digit code just works.
  const fix = (v: string) => {
    const need = format === 'EAN13' ? 12 : format === 'EAN8' ? 7 : format === 'UPC' ? 11 : 0;
    return need && /^\d+$/.test(v) && v.length === need ? v + eanCheckDigit(v) : v;
  };

  return (
    <ToolBody>
      <Toolbar>
        <Select value={format} onChange={setFormat} options={FORMATS.map((f) => ({ value: f, label: f === 'CODE128' ? 'Code 128 (auto)' : f }))} />
        <NumField lang={lang} label={tr ? 'Yükseklik' : 'Height'} value={height} onChange={setHeight} className="w-16" />
        <NumField lang={lang} label={tr ? 'Çizgi' : 'Bar width'} value={width} onChange={(n) => setWidth(Math.min(6, Math.max(1, n)))} className="w-12" />
        <Toggle checked={showText} onChange={setShowText} label={tr ? 'Yazıyı göster' : 'Show text'} />
      </Toolbar>
      <Split>
        <Panel label={tr ? 'Değerler (satır başına bir)' : 'Values (one per line)'}>
          <CodeArea value={text} onChange={(e) => setText(e.target.value)} />
        </Panel>
        <Panel label={tr ? 'Barkodlar' : 'Barcodes'} bodyClassName="flex flex-col gap-2 overflow-auto p-3">
          <Status tone={badCount ? 'err' : 'ok'} items={[`${lines.length} ${tr ? 'kod' : 'codes'}`, badCount > 0 && `${badCount} ${tr ? 'geçersiz' : 'invalid'}`, hint]} />
          {lines.map((l, i) => (
            <div key={i} className={bad[i] ? 'opacity-40' : ''}>
              <Code value={fix(l)} format={format} opts={{ height, width, text: showText }} onValid={(ok) => setBad((b) => (b[i] === !ok ? b : { ...b, [i]: !ok }))} />
            </div>
          ))}
        </Panel>
      </Split>
    </ToolBody>
  );
}
