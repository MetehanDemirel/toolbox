import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, DropZone, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { canvasOf, loadBitmap } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

type Mode = 'slider' | 'side' | 'diff';

const toUrl = (bmp: ImageBitmap | null) => {
  if (!bmp) return '';
  const [c, ctx] = canvasOf(bmp.width, bmp.height);
  ctx.drawImage(bmp, 0, 0);
  return c.toDataURL('image/jpeg', 0.92);
};

export default function BeforeAfter({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [a, setA] = useState<ImageBitmap | null>(null);
  const [b, setB] = useState<ImageBitmap | null>(null);
  const [mode, setMode] = useState<Mode>('slider');
  const [pos, setPos] = useState(50);
  const [diffPct, setDiffPct] = useState<number | null>(null);
  const diffRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const f = input?.files?.filter((x) => x.type.startsWith('image/'));
    if (f?.[0]) void loadBitmap(f[0]).then(setA);
    if (f?.[1]) void loadBitmap(f[1]).then(setB);
  }, [input]);

  const take = (files: File[]) => {
    if (files.length >= 2) {
      void loadBitmap(files[0]).then(setA);
      void loadBitmap(files[1]).then(setB);
    } else if (!a) void loadBitmap(files[0]).then(setA);
    else void loadBitmap(files[0]).then(setB);
  };

  const W = a?.width ?? 0;
  const H = a?.height ?? 0;
  const ua = useMemoUrl(a);
  const ub = useMemoUrl(b);

  useEffect(() => {
    if (mode !== 'diff' || !a || !b || !diffRef.current) return;
    const [ca, xa] = canvasOf(W, H);
    xa.drawImage(a, 0, 0);
    const [, xb] = canvasOf(W, H);
    xb.drawImage(b, 0, 0, W, H);
    const da = xa.getImageData(0, 0, W, H);
    const db = xb.getImageData(0, 0, W, H);
    let changed = 0;
    for (let i = 0; i < da.data.length; i += 4) {
      const d = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
      if (d > 24) {
        changed++;
        da.data[i] = 255;
        da.data[i + 1] = 40;
        da.data[i + 2] = 90;
      } else {
        const grey = (da.data[i] + da.data[i + 1] + da.data[i + 2]) / 12;
        da.data[i] = da.data[i + 1] = da.data[i + 2] = grey;
      }
    }
    xa.putImageData(da, 0, 0);
    const v = diffRef.current;
    v.width = W;
    v.height = H;
    v.getContext('2d')!.drawImage(ca, 0, 0);
    setDiffPct((changed / (W * H)) * 100);
  }, [mode, a, b, W, H]);

  const exportSide = () => {
    if (!a || !b) return;
    const h = Math.max(a.height, b.height);
    const bw = b.width * (h / b.height);
    const [c, ctx] = canvasOf(a.width + bw + 16, h);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(a, 0, 0);
    ctx.drawImage(b, a.width + 16, 0, bw, h);
    c.toBlob((bl) => bl && downloadBlob(bl, 'before-after.png', 'image/png'));
  };

  return (
    <ToolBody>
      <DropZone multiple accept="image/*" onFiles={take} hint={tr ? 'İki görsel bırak: önce ve sonra' : 'Drop two images: before and after'} className="py-6" />
      <Toolbar>
        <Segmented id="bam" value={mode} onChange={setMode} options={[{ value: 'slider', label: tr ? 'Kaydırıcı' : 'Slider' }, { value: 'side', label: tr ? 'Yan yana' : 'Side by side' }, { value: 'diff', label: tr ? 'Fark' : 'Difference' }]} />
        <Button variant="ghost" onClick={() => { setA(b); setB(a); }} disabled={!a || !b}>{tr ? 'Yer değiştir' : 'Swap'}</Button>
        <Button variant="ghost" onClick={exportSide} disabled={!a || !b}>{tr ? 'Yan yana PNG indir' : 'Download side-by-side PNG'}</Button>
        <Status items={[a && `A ${a.width}×${a.height}`, b && `B ${b.width}×${b.height}`, mode === 'diff' && diffPct !== null && `${diffPct.toFixed(2)}% ${tr ? 'farklı piksel' : 'pixels differ'}`]} />
      </Toolbar>
      {a && b && ua && ub && (
        <Panel bodyClassName="grid place-items-center p-3">
          {mode === 'slider' && (
            <div className="relative max-w-full select-none overflow-hidden">
              <img src={ub} alt="after" className="block max-h-[70vh] max-w-full" style={{ aspectRatio: `${W}/${H}` }} />
              <img src={ua} alt="before" className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
              <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${pos}%` }} />
              <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 text-2xs text-white">{tr ? 'Önce' : 'Before'}</span>
              <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 text-2xs text-white">{tr ? 'Sonra' : 'After'}</span>
              <input type="range" min={0} max={100} step={0.1} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label={tr ? 'Karşılaştırma' : 'Compare'} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
            </div>
          )}
          {mode === 'side' && (
            <div className="grid w-full grid-cols-2 gap-2">
              <img src={ua} alt="before" className="w-full" />
              <img src={ub} alt="after" className="w-full" />
            </div>
          )}
          {mode === 'diff' && <canvas ref={diffRef} className="max-h-[70vh] max-w-full" />}
        </Panel>
      )}
    </ToolBody>
  );
}

function useMemoUrl(bmp: ImageBitmap | null) {
  const [u, setU] = useState('');
  useEffect(() => setU(toUrl(bmp)), [bmp]);
  return u;
}
