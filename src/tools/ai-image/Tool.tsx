import { useBusy } from '@/design/useBusy';
import { useEffect, useRef, useState } from 'react';
import { Download, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, ColorSwatch, downloadBlob, DropZone, Panel, Segmented, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import { useImage, type LoadedImage } from '@/design/useImage';
import { ModelGate } from '@/design/ai-ui';
import { allow, consent, useModel } from '@/lib/ai';
import { canvasOf, encode, fitSize } from '@/lib/image';
import faceModelUrl from '@/../assets/blaze_face_short_range.tflite?url';
import type { ToolProps } from '@/lib/types';
import { inpaint } from './inpaint';

const MP_VERSION = '1.5.0';

export default function AiImage({ input, section = 'remove-bg' }: ToolProps) {
  const { lang } = useI18n();
  const { img, load } = useImage(input);
  return (
    <ToolBody>
      <DropZone accept="image/*,.heic" onFiles={(f) => void load(f[0])} hint={lang === 'tr' ? 'Görsel bırak veya yapıştır' : 'Drop or paste an image'} className="py-5" />
      {section === 'upscale' ? <Upscale img={img} /> : section === 'faces' ? <Faces img={img} /> : section === 'erase' ? <Erase key={img?.url} img={img} /> : <RemoveBg img={img} />}
    </ToolBody>
  );
}

/** Shared result pane: preview on a checkerboard, PNG download, Send-to. */
function Result({ canvas, name, from }: { canvas: HTMLCanvasElement | null; name: string; from: string }) {
  const { lang } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    setFile(null);
    if (!canvas) return setUrl('');
    void encode(canvas, 'image/png').then((b) => {
      const f = new File([b], name, { type: 'image/png' });
      setFile(f);
      setUrl(URL.createObjectURL(b));
    });
  }, [canvas, name]);
  return (
    <Panel
      label={canvas ? `${canvas.width}×${canvas.height}` : lang === 'tr' ? 'Sonuç' : 'Result'}
      actions={file && <><Button variant="ghost" onClick={() => downloadBlob(file, file.name, file.type)}><Download size={13} /> PNG</Button><SendTo payload={() => ({ type: 'image', files: [file], from })} /></>}
      bodyClassName="grid place-items-center bg-[repeating-conic-gradient(var(--surface-2)_0_25%,var(--surface)_0_50%)] bg-[length:16px_16px] p-3"
    >
      {url && <img src={url} alt="" className="max-h-[60vh] max-w-full" />}
    </Panel>
  );
}

const toCanvas = (raw: { toCanvas: () => HTMLCanvasElement | OffscreenCanvas }) => {
  const c = raw.toCanvas();
  if (c instanceof HTMLCanvasElement) return c;
  const [hc, ctx] = canvasOf(c.width, c.height);
  ctx.drawImage(c, 0, 0);
  return hc;
};

function srcCanvas(img: LoadedImage, max: number) {
  const { w, h } = fitSize(img.bmp.width, img.bmp.height, max, max);
  const [c, ctx] = canvasOf(w, h);
  ctx.drawImage(img.bmp, 0, 0, w, h);
  return c;
}

function RemoveBg({ img }: { img: LoadedImage | null }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const m = useModel('modnet');
  const [out, setOut] = useState<HTMLCanvasElement | null>(null);
  const [bg, setBg] = useState<'none' | 'color' | 'blur'>('none');
  const [color, setColor] = useState('#ffffff');
  const [cut, setCut] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useBusy();

  useEffect(() => {
    if (!img || !m.pipe) return;
    setBusy(true);
    void (async () => {
      const src = srcCanvas(img, 2048);
      const res = (await m.pipe!(src.toDataURL('image/png'))) as { toCanvas: () => HTMLCanvasElement }[];
      setCut(toCanvas(res[0]));
      setBusy(false);
    })();
  }, [img, m.pipe]);

  useEffect(() => {
    if (!cut || !img) return setOut(null);
    const [c, ctx] = canvasOf(cut.width, cut.height);
    if (bg === 'color') {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, c.width, c.height);
    } else if (bg === 'blur') {
      ctx.filter = 'blur(18px)';
      ctx.drawImage(img.bmp, 0, 0, c.width, c.height);
      ctx.filter = 'none';
    }
    ctx.drawImage(cut, 0, 0);
    setOut(c);
  }, [cut, bg, color, img]);

  return (
    <>
      <ModelGate m={m} />
      {m.pipe && (
        <Toolbar>
          <Segmented id="rbg" value={bg} onChange={setBg} options={[{ value: 'none', label: tr ? 'Saydam' : 'Transparent' }, { value: 'color', label: tr ? 'Düz renk' : 'Solid colour' }, { value: 'blur', label: tr ? 'Bulanık arka' : 'Blurred' }]} />
          {bg === 'color' && <ColorSwatch value={color} onChange={setColor} />}
          {busy && <Status items={[tr ? 'Arka plan siliniyor…' : 'Removing background…']} />}
          <Status items={[tr ? 'En iyi sonuç: insan/portre fotoğrafları' : 'Works best on people and portraits']} />
        </Toolbar>
      )}
      {img && <Split><Panel bodyClassName="grid place-items-center p-3"><img src={img.url} alt="" className="max-h-[60vh] max-w-full" /></Panel><Result canvas={out} name={`${img.file.name.replace(/\.\w+$/, '')}-nobg.png`} from="ai-image" /></Split>}
    </>
  );
}

function Upscale({ img }: { img: LoadedImage | null }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const m = useModel('upscale-x2');
  const [out, setOut] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState('');
  const run = async () => {
    if (!img || !m.pipe) return;
    // The model runs on 64px windows internally; very large inputs are slow, so cap and tile.
    const src = srcCanvas(img, 1024);
    const T = 256;
    const [dst, dctx] = canvasOf(src.width * 2, src.height * 2);
    const tiles = Math.ceil(src.width / T) * Math.ceil(src.height / T);
    let n = 0;
    for (let y = 0; y < src.height; y += T)
      for (let x = 0; x < src.width; x += T) {
        setBusy(`${++n}/${tiles}`);
        const w = Math.min(T, src.width - x);
        const h = Math.min(T, src.height - y);
        const [t, tctx] = canvasOf(w, h);
        tctx.drawImage(src, x, y, w, h, 0, 0, w, h);
        const r = (await m.pipe(t.toDataURL('image/png'))) as { toCanvas: () => HTMLCanvasElement };
        dctx.drawImage(toCanvas(r), 0, 0, w * 2, h * 2, x * 2, y * 2, w * 2, h * 2);
      }
    setOut(dst);
    setBusy('');
  };
  return (
    <>
      <ModelGate m={m} />
      {m.pipe && img && (
        <Toolbar>
          <Button variant="accent" disabled={!!busy} onClick={() => void run()}>{busy ? `${tr ? 'Büyütülüyor' : 'Upscaling'} ${busy}` : tr ? '2× büyüt' : 'Upscale 2×'}</Button>
          <Status items={[`${img.bmp.width}×${img.bmp.height} → ${Math.min(img.bmp.width, 1024) * 2}px`, tr ? 'Büyük görseller önce 1024 px’e indirilir' : 'Large images are first reduced to 1024 px']} />
        </Toolbar>
      )}
      {img && <Split><Panel bodyClassName="grid place-items-center p-3"><img src={img.url} alt="" className="max-h-[60vh] max-w-full [image-rendering:pixelated]" /></Panel><Result canvas={out} name={`${img.file.name.replace(/\.\w+$/, '')}-2x.png`} from="ai-image" /></Split>}
    </>
  );
}

interface Box { x: number; y: number; w: number; h: number }

function Faces({ img }: { img: LoadedImage | null }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const agreed = consent.use().includes('faces');
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [mode, setMode] = useState<'pixel' | 'blur' | 'box'>('blur');
  const [out, setOut] = useState<HTMLCanvasElement | null>(null);
  const [state, setState] = useState('');

  useEffect(() => {
    if (!img || !agreed) return;
    setState(tr ? 'Yüzler aranıyor…' : 'Finding faces…');
    void (async () => {
      try {
        const { FaceDetector, FilesetResolver } = await import('@mediapipe/tasks-vision');
        const files = await FilesetResolver.forVisionTasks(`${location.origin}/api/models/cdn/@mediapipe/tasks-vision@${MP_VERSION}/wasm`);
        const det = await FaceDetector.createFromOptions(files, { baseOptions: { modelAssetPath: faceModelUrl }, runningMode: 'IMAGE', minDetectionConfidence: 0.35 });
        // The short-range model likes faces that fill a good part of the frame, so scan in tiles too.
        const src = srcCanvas(img, 2048);
        const k = img.bmp.width / src.width;
        const found: Box[] = [];
        const scan = (c: HTMLCanvasElement, ox: number, oy: number) => {
          for (const d of det.detect(c).detections) {
            const b = d.boundingBox!;
            found.push({ x: (b.originX + ox) * k, y: (b.originY + oy) * k, w: b.width * k, h: b.height * k });
          }
        };
        scan(src, 0, 0);
        const T = 512;
        if (src.width > T * 1.5 || src.height > T * 1.5)
          for (let y = 0; y < src.height; y += T * 0.75)
            for (let x = 0; x < src.width; x += T * 0.75) {
              const [t, tctx] = canvasOf(Math.min(T, src.width - x), Math.min(T, src.height - y));
              tctx.drawImage(src, x, y, t.width, t.height, 0, 0, t.width, t.height);
              scan(t, x, y);
            }
        det.close();
        // Merge overlapping detections from the tiles.
        const merged: Box[] = [];
        for (const b of found.sort((a, c) => c.w * c.h - a.w * a.h)) {
          if (!merged.some((m) => b.x < m.x + m.w && b.x + b.w > m.x && b.y < m.y + m.h && b.y + b.h > m.y)) merged.push(b);
        }
        setBoxes(merged);
        setState('');
      } catch (e) {
        setState(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [img, agreed, tr]);

  useEffect(() => {
    if (!img) return;
    const [c, ctx] = canvasOf(img.bmp.width, img.bmp.height);
    ctx.drawImage(img.bmp, 0, 0);
    for (const b0 of boxes) {
      // Grow the box a little so hair line and chin are covered.
      const b = { x: b0.x - b0.w * 0.15, y: b0.y - b0.h * 0.25, w: b0.w * 1.3, h: b0.h * 1.4 };
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      ctx.clip();
      if (mode === 'box') {
        ctx.fillStyle = '#000';
        ctx.fill();
      } else if (mode === 'blur') {
        ctx.filter = `blur(${Math.max(8, b.w / 6)}px)`;
        ctx.drawImage(img.bmp, 0, 0);
      } else {
        const s = Math.max(6, b.w / 10);
        const [t, tctx] = canvasOf(b.w / s, b.h / s);
        tctx.drawImage(img.bmp, b.x, b.y, b.w, b.h, 0, 0, t.width, t.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(t, b.x, b.y, b.w, b.h);
      }
      ctx.restore();
    }
    setOut(c);
  }, [img, boxes, mode]);

  return (
    <>
      {!agreed && (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
          <p className="text-xs text-muted">{tr ? 'Yüz bulma için küçük bir model yerleşiktir; çalıştırma bileşeni (~9 MB) bir kez indirilir ve sonra çevrimdışı çalışır.' : 'The face model is built in; its runtime (~9 MB) is downloaded once and then works offline.'}</p>
          <Button variant="accent" className="self-start" onClick={() => allow('faces')}><Download size={13} /> {tr ? 'İndir ve kullan' : 'Download & use'}</Button>
        </div>
      )}
      {agreed && img && (
        <Toolbar>
          <Segmented id="fmode" value={mode} onChange={setMode} options={[{ value: 'blur', label: tr ? 'Bulanık' : 'Blur' }, { value: 'pixel', label: tr ? 'Piksel' : 'Pixelate' }, { value: 'box', label: tr ? 'Siyah' : 'Black' }]} />
          <Status tone={state && !state.endsWith('…') ? 'err' : undefined} items={[state || `${boxes.length} ${tr ? 'yüz bulundu' : 'faces found'}`, tr ? 'Kaçırılan yüz için Sansür aracını kullanın' : 'Missed one? Use the Redact tool']} />
        </Toolbar>
      )}
      {img && agreed && <Result canvas={out} name={`${img.file.name.replace(/\.\w+$/, '')}-faces.png`} from="ai-image" />}
    </>
  );
}

function Erase({ img }: { img: LoadedImage | null }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const view = useRef<HTMLCanvasElement>(null);
  const [work, setWork] = useState<HTMLCanvasElement | null>(null);
  const [history, setHistory] = useState<HTMLCanvasElement[]>([]);
  const [brush, setBrush] = useState(24);
  const [k, setK] = useState(1);
  const mask = useRef<Uint8Array | null>(null);

  useEffect(() => {
    if (!img) return;
    const c = srcCanvas(img, 2400);
    setWork(c);
    setHistory([]);
  }, [img]);

  useEffect(() => {
    if (!work || !view.current) return;
    const v = view.current;
    const kk = Math.min(1, (v.parentElement!.clientWidth - 24) / work.width, 640 / work.height);
    v.width = work.width * kk;
    v.height = work.height * kk;
    v.getContext('2d')!.drawImage(work, 0, 0, v.width, v.height);
    mask.current = new Uint8Array(work.width * work.height);
    setK(kk);
  }, [work]);

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!work) return;
    const v = e.currentTarget;
    const r = v.getBoundingClientRect();
    const ctx = v.getContext('2d')!;
    ctx.fillStyle = 'rgb(255 60 90 / 0.5)';
    const paint = (cx: number, cy: number) => {
      const x = (cx - r.left) / k;
      const y = (cy - r.top) / k;
      const rad = brush / 2;
      ctx.beginPath();
      ctx.arc(x * k, y * k, rad * k, 0, Math.PI * 2);
      ctx.fill();
      const m = mask.current!;
      for (let yy = Math.max(0, Math.floor(y - rad)); yy < Math.min(work.height, y + rad); yy++)
        for (let xx = Math.max(0, Math.floor(x - rad)); xx < Math.min(work.width, x + rad); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= rad * rad) m[yy * work.width + xx] = 1;
    };
    paint(e.clientX, e.clientY);
    const mv = (ev: PointerEvent) => paint(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      // Fill as soon as the stroke ends.
      const m = mask.current!;
      const wctx = work.getContext('2d')!;
      const data = wctx.getImageData(0, 0, work.width, work.height);
      // Grow the mask by 2px so edges of the object don't bleed back in.
      const grown = new Uint8Array(m);
      for (let i = 0; i < m.length; i++) if (m[i]) for (const d of [-2, -1, 1, 2, -2 * work.width, -work.width, work.width, 2 * work.width]) if (i + d >= 0 && i + d < m.length) grown[i + d] = 1;
      const out = inpaint(data.data, work.width, work.height, grown);
      const [next, nctx] = canvasOf(work.width, work.height);
      nctx.putImageData(new ImageData(out as Uint8ClampedArray<ArrayBuffer>, work.width, work.height), 0, 0);
      setHistory((h) => [...h, work]);
      setWork(next);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  return (
    <>
      {img && (
        <Toolbar>
          <span className="text-2xs text-faint">{tr ? 'Silmek istediğin nesnenin üzerini boya' : 'Paint over the object to remove'}</span>
          <Segmented id="brush" value={String(brush) as '24'} onChange={(v) => setBrush(Number(v))} options={['12', '24', '48', '96'].map((v) => ({ value: v as '24', label: `${v}px` }))} />
          <Button variant="ghost" disabled={!history.length} onClick={() => { setWork(history.at(-1)!); setHistory((h) => h.slice(0, -1)); }}><Undo2 size={13} /> {tr ? 'Geri al' : 'Undo'}</Button>
          <Status items={[tr ? 'Model gerektirmez; küçük nesneler ve sade arka planlarda en iyisi' : 'No model needed; best for small objects and simple backgrounds']} />
        </Toolbar>
      )}
      {img && (
        <Split>
          <Panel bodyClassName="grid place-items-center p-3"><canvas ref={view} onPointerDown={down} className="cursor-crosshair touch-none shadow" /></Panel>
          <Result canvas={history.length ? work : null} name={`${img.file.name.replace(/\.\w+$/, '')}-erased.png`} from="ai-image" />
        </Split>
      )}
    </>
  );
}
