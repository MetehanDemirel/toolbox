import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, CopyButton, downloadBlob, Input, NumField, Panel, Segmented, ToolBody, Toolbar } from '@/design/ui';
import { placeholderSvg, PRESETS } from './core';

type Fmt = 'png' | 'jpeg' | 'webp' | 'svg';

export default function PlaceholderImage() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [w, setW] = useState(1200);
  const [h, setH] = useState(630);
  const [bg, setBg] = useState('#2a2f36');
  const [fg, setFg] = useState('#9aa3ad');
  const [text, setText] = useState('');
  const [fmt, setFmt] = useState<Fmt>('png');
  const W = Math.min(8000, Math.max(1, Math.round(w)));
  const H = Math.min(8000, Math.max(1, Math.round(h)));
  const svg = placeholderSvg({ w: W, h: H, bg, fg, text });

  const save = async () => {
    const name = `placeholder-${W}x${H}.${fmt === 'jpeg' ? 'jpg' : fmt}`;
    if (fmt === 'svg') return downloadBlob(svg, name, 'image/svg+xml');
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    c.getContext('2d')!.drawImage(img, 0, 0);
    c.toBlob((b) => b && downloadBlob(b, name, `image/${fmt}`), `image/${fmt}`, 0.92);
  };

  return (
    <ToolBody>
      <Toolbar>
        <NumField lang={lang} label={tr ? 'Genişlik' : 'Width'} value={w} onChange={setW} className="w-20" />
        <NumField lang={lang} label={tr ? 'Yükseklik' : 'Height'} value={h} onChange={setH} className="w-20" />
        <ColorSwatch value={bg} onChange={setBg} label={tr ? 'Arka' : 'Back'} />
        <ColorSwatch value={fg} onChange={setFg} label={tr ? 'Yazı' : 'Text'} />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={`${W} × ${H}`} className="w-48" />
      </Toolbar>
      <Toolbar>
        {PRESETS.map(([n, pw, ph]) => (
          <Button key={n} variant="ghost" onClick={() => { setW(pw); setH(ph); }}>
            {n} <span className="font-mono text-faint">{pw}×{ph}</span>
          </Button>
        ))}
      </Toolbar>
      <Panel
        label={`${W} × ${H}`}
        actions={
          <>
            <Segmented id="fmt" value={fmt} onChange={setFmt} options={(['png', 'jpeg', 'webp', 'svg'] as Fmt[]).map((v) => ({ value: v, label: v.toUpperCase() }))} />
            <Button variant="accent" onClick={() => void save()}>{tr ? 'İndir' : 'Download'}</Button>
            <CopyButton text={'data:image/svg+xml;utf8,' + encodeURIComponent(svg)} compact />
          </>
        }
        bodyClassName="grid place-items-center p-6"
      >
        <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} alt="" className="max-h-[60vh] max-w-full rounded-md border border-line" />
      </Panel>
    </ToolBody>
  );
}
