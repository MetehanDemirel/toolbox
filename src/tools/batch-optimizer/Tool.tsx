import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, cx, downloadBlob, DropZone, formatBytes, IconButton, NumField, Panel, Segmented, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { baseName, canvasOf, encode, EXT, fitSize, loadBitmap, optimizePng, type ImgFormat } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

type Target = 'keep' | ImgFormat;
interface Item {
  file: File;
  out?: File;
  error?: string;
  state: 'wait' | 'work' | 'done' | 'err';
}

const isImg = (f: File) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name);

export default function BatchOptimizer({ input, section = 'optimize' }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const heic = section === 'heic';
  const [items, setItems] = useState<Item[]>([]);
  const [target, setTarget] = useState<Target>(heic ? 'image/jpeg' : 'image/webp');
  const [q, setQ] = useState(heic ? 90 : 80);
  const [maxSide, setMaxSide] = useState(heic ? 0 : 2560);
  const [png, setPng] = useState(true);
  const [running, setRunning] = useState(false);
  const cancel = useRef(false);

  const add = (files: File[]) => setItems((xs) => [...xs, ...files.filter(isImg).map((file) => ({ file, state: 'wait' as const }))]);
  useEffect(() => {
    if (input?.files) add(input.files);
  }, [input]);

  const run = async () => {
    setRunning(true);
    cancel.current = false;
    for (let i = 0; i < items.length; i++) {
      if (cancel.current) break;
      if (items[i].state === 'done') continue;
      setItems((xs) => xs.map((x, j) => (j === i ? { ...x, state: 'work' } : x)));
      try {
        const f = items[i].file;
        const bmp = await loadBitmap(f);
        const { w, h } = maxSide > 0 ? fitSize(bmp.width, bmp.height, maxSide, maxSide) : { w: bmp.width, h: bmp.height };
        const type: ImgFormat = target === 'keep' ? ((['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(f.type) ? f.type : 'image/jpeg') as ImgFormat) : target;
        const [c, ctx] = canvasOf(w, h);
        if (type === 'image/jpeg') {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(bmp, 0, 0, w, h);
        let blob = await encode(c, type, q / 100);
        if (type === 'image/png' && png) blob = await optimizePng(blob);
        const out = new File([blob], `${baseName(f.name)}.${EXT[type]}`, { type });
        setItems((xs) => xs.map((x, j) => (j === i ? { ...x, out, state: 'done' } : x)));
      } catch (e) {
        setItems((xs) => xs.map((x, j) => (j === i ? { ...x, state: 'err', error: e instanceof Error ? e.message : String(e) } : x)));
      }
    }
    setRunning(false);
  };

  const done = items.filter((x) => x.out);
  const before = done.reduce((a, x) => a + x.file.size, 0);
  const after = done.reduce((a, x) => a + x.out!.size, 0);

  const zip = async () => {
    const { zipSync } = await import('fflate');
    const used = new Set<string>();
    const entries: Record<string, Uint8Array> = {};
    for (const x of done) {
      let n = x.out!.name;
      for (let k = 2; used.has(n); k++) n = `${baseName(x.out!.name)}-${k}.${n.split('.').pop()}`;
      used.add(n);
      entries[n] = new Uint8Array(await x.out!.arrayBuffer());
    }
    // Already-compressed images gain nothing from deflate; store them.
    downloadBlob(new Blob([zipSync(entries, { level: 0 })]), heic ? 'converted.zip' : 'optimized.zip', 'application/zip');
  };

  const targets: { value: Target; label: string }[] = [
    ...(heic ? [] : [{ value: 'keep' as Target, label: tr ? 'Aynı biçim' : 'Same format' }]),
    { value: 'image/jpeg', label: 'JPG' },
    { value: 'image/webp', label: 'WebP' },
    { value: 'image/avif', label: 'AVIF' },
    { value: 'image/png', label: 'PNG' },
  ];

  return (
    <ToolBody>
      <DropZone multiple accept={heic ? '.heic,.heif,image/heic,image/heif' : 'image/*,.heic,.heif'} onFiles={add} hint={heic ? (tr ? 'iPhone HEIC fotoğraflarını bırak' : 'Drop iPhone HEIC photos') : tr ? 'Görselleri bırak (toplu)' : 'Drop images (batch)'} className="py-8" />
      <Panel bodyClassName="flex flex-col gap-3 p-3">
        <Toolbar>
          <Segmented id="tgt" value={target} onChange={setTarget} options={targets} />
          {target !== 'image/png' && (
            <label className="flex items-center gap-2 text-xs text-muted">
              {tr ? 'Kalite' : 'Quality'}
              <input type="range" min={30} max={100} value={q} onChange={(e) => setQ(+e.target.value)} className="w-32 accent-(--accent)" />
              <span className="w-8 font-mono text-2xs">{q}</span>
            </label>
          )}
          <NumField lang={lang} label={tr ? 'En uzun kenar (0 = aynı)' : 'Longest side (0 = keep)'} value={maxSide} onChange={setMaxSide} suffix="px" className="w-28" />
          {(target === 'image/png' || target === 'keep') && <Toggle checked={png} onChange={setPng} label={tr ? 'PNG kayıpsız sıkıştır (oxipng)' : 'Lossless PNG squeeze (oxipng)'} />}
        </Toolbar>
        <Toolbar>
          {running ? (
            <Button onClick={() => (cancel.current = true)}>{tr ? 'Durdur' : 'Stop'}</Button>
          ) : (
            <Button variant="accent" disabled={!items.some((x) => x.state !== 'done')} onClick={() => void run()}>
              {heic ? (tr ? 'Dönüştür' : 'Convert') : tr ? 'Optimize et' : 'Optimise'} ({items.filter((x) => x.state !== 'done').length})
            </Button>
          )}
          <Button disabled={!done.length} onClick={() => void zip()}>
            <Download size={13} /> ZIP
          </Button>
          {done.length > 0 && <SendTo payload={() => ({ type: 'image', files: done.map((x) => x.out!), from: 'batch-optimizer' })} />}
          <Button variant="ghost" disabled={running || !items.length} onClick={() => setItems([])}>{tr ? 'Temizle' : 'Clear'}</Button>
          {done.length > 0 && (
            <Status tone="ok" items={[`${formatBytes(before)} → ${formatBytes(after)}`, `${before ? Math.round((1 - after / before) * 100) : 0}% ${tr ? 'küçüldü' : 'smaller'}`, `${done.length}/${items.length}`]} />
          )}
        </Toolbar>
        <p className="text-2xs text-faint">{tr ? 'Yeniden kodlama EXIF/GPS bilgilerini de siler.' : 'Re-encoding also strips EXIF/GPS metadata.'}</p>
      </Panel>
      {items.length > 0 && (
        <Panel bodyClassName="overflow-auto">
          <table className="w-full text-xs">
            <tbody className="divide-y divide-line">
              {items.map((x, i) => {
                const pct = x.out ? Math.round((1 - x.out.size / x.file.size) * 100) : null;
                return (
                  <tr key={i} className={cx(x.state === 'work' && 'bg-accent-soft')}>
                    <td className="max-w-0 truncate px-3 py-1.5">{x.file.name}</td>
                    <td className="px-3 font-mono text-2xs text-muted">{formatBytes(x.file.size)}</td>
                    <td className="px-3 font-mono text-2xs">{x.out ? formatBytes(x.out.size) : x.state === 'work' ? '…' : ''}</td>
                    <td className={cx('px-3 font-mono text-2xs', pct !== null && (pct >= 0 ? 'text-ok' : 'text-warn'))}>{pct !== null ? `${pct > 0 ? '−' : '+'}${Math.abs(pct)}%` : x.error ? <span className="text-err">{x.error}</span> : ''}</td>
                    <td className="w-16 px-1 text-right">
                      {x.out && (
                        <IconButton label={tr ? 'İndir' : 'Download'} onClick={() => downloadBlob(x.out!, x.out!.name, x.out!.type)}>
                          <Download size={13} />
                        </IconButton>
                      )}
                      <IconButton label={tr ? 'Kaldır' : 'Remove'} disabled={running} onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}>
                        <X size={13} />
                      </IconButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      )}
    </ToolBody>
  );
}
