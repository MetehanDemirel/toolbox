import { useEffect, useState } from 'react';
import { MapPin, ShieldAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, CopyButton, downloadBlob, DropZone, Empty, formatBytes, KVList, Panel, SendTo, Split, Status, ToolBody, Toolbar } from '@/design/ui';
import { baseName, canvasOf, loadBitmap } from '@/lib/image';
import type { ToolProps } from '@/lib/types';
import { SENSITIVE, show, stripJpeg, stripPng } from './core';

type Meta = Record<string, unknown>;

export default function ExifTool({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [files, setFiles] = useState<File[]>([]);
  const [sel, setSel] = useState(0);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [out, setOut] = useState<File[]>([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (input?.files?.length) setFiles(input.files.filter((f) => f.type.startsWith('image/')));
  }, [input]);

  const file = files[sel];
  useEffect(() => {
    setMeta(null);
    if (!file) return;
    void import('exifr').then(async ({ default: exifr }) => {
      try {
        const m = await exifr.parse(file, { tiff: true, exif: true, gps: true, iptc: true, xmp: true, icc: false, interop: true, ifd1: false, mergeOutput: true, translateValues: true });
        setMeta(m ?? {});
      } catch {
        setMeta({});
      }
    });
  }, [file]);

  const strip = async () => {
    const res: File[] = [];
    let lossy = 0;
    for (const f of files) {
      const buf = new Uint8Array(await f.arrayBuffer());
      let data: Uint8Array;
      try {
        if (f.type === 'image/jpeg') data = stripJpeg(buf);
        else if (f.type === 'image/png') data = stripPng(buf);
        else throw new Error('re-encode');
      } catch {
        // Formats without a lossless path (WebP, HEIC…) are re-encoded at high quality.
        lossy++;
        const bmp = await loadBitmap(f);
        const [c, ctx] = canvasOf(bmp.width, bmp.height);
        ctx.drawImage(bmp, 0, 0);
        const b = await new Promise<Blob>((r) => c.toBlob((x) => r(x!), 'image/jpeg', 0.95));
        res.push(new File([b], `${baseName(f.name)}-clean.jpg`, { type: 'image/jpeg' }));
        continue;
      }
      res.push(new File([data as BlobPart], `${baseName(f.name)}-clean.${f.name.split('.').pop()}`, { type: f.type }));
    }
    setOut(res);
    setMsg(tr ? `${res.length} dosya temizlendi${lossy ? `, ${lossy} tanesi yeniden kodlandı` : ', piksel verisine dokunulmadı'}` : `${res.length} cleaned${lossy ? `, ${lossy} re-encoded` : ', pixels untouched'}`);
  };

  const entries = meta ? Object.entries(meta).filter(([k, v]) => v !== undefined && !['latitude', 'longitude'].includes(k)) : [];
  const gps = meta && typeof meta.latitude === 'number' ? { lat: meta.latitude as number, lon: meta.longitude as number } : null;
  const risky = meta ? SENSITIVE.filter((k) => meta[k] !== undefined) : [];

  return (
    <ToolBody>
      <DropZone multiple accept="image/*" onFiles={(f) => { setFiles(f); setSel(0); setOut([]); setMsg(''); }} hint={tr ? 'Fotoğraf(lar) bırak' : 'Drop photo(s)'} className="py-8" />
      {file && (
        <Split>
          <div className="flex flex-col gap-3">
            {files.length > 1 && (
              <Toolbar>
                {files.map((f, i) => (
                  <Button key={i} variant={i === sel ? 'solid' : 'ghost'} onClick={() => setSel(i)} className="max-w-40 truncate">{f.name}</Button>
                ))}
              </Toolbar>
            )}
            {risky.length > 0 || gps ? (
              <div className="flex items-start gap-2 rounded-lg border border-warn/40 p-3 text-xs text-warn">
                <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">{tr ? 'Bu fotoğraf kişisel bilgi içeriyor' : 'This photo carries personal data'}</p>
                  <p className="text-muted">{[gps && (tr ? 'GPS konumu' : 'GPS location'), ...risky.filter((k) => !k.startsWith('GPS') && !['latitude', 'longitude'].includes(k))].filter(Boolean).join(', ')}</p>
                </div>
              </div>
            ) : meta ? (
              <Status tone="ok" items={[tr ? 'Konum veya seri numarası yok' : 'No location or serial numbers']} />
            ) : null}
            {gps && (
              <Panel label={tr ? 'Konum' : 'Location'} bodyClassName="flex items-center gap-2 p-3 font-mono text-xs">
                <MapPin size={14} className="text-warn" />
                {gps.lat.toFixed(6)}, {gps.lon.toFixed(6)}
                <CopyButton text={`${gps.lat}, ${gps.lon}`} compact />
              </Panel>
            )}
            <Panel label={tr ? 'Temizle' : 'Clean'} bodyClassName="flex flex-col gap-2 p-3">
              <p className="text-xs text-muted">{tr ? 'JPEG ve PNG için yalnızca meta veri bölümleri silinir; görüntü kalitesi değişmez. Renk profili korunur.' : 'For JPEG and PNG only the metadata segments are removed; image quality is unchanged. The colour profile is kept.'}</p>
              <Toolbar>
                <Button variant="accent" onClick={() => void strip()}>{tr ? `Tümünü temizle (${files.length})` : `Strip all (${files.length})`}</Button>
                {out.map((f) => (
                  <Button key={f.name} variant="ghost" onClick={() => downloadBlob(f, f.name, f.type)}>{f.name} · {formatBytes(f.size)}</Button>
                ))}
                {out.length > 0 && <SendTo payload={() => ({ type: 'image', files: out, from: 'exif-tool' })} />}
              </Toolbar>
              {msg && <Status tone="ok" items={[msg]} />}
            </Panel>
          </div>
          <Panel label={`${file.name} · ${formatBytes(file.size)} · ${entries.length} ${tr ? 'alan' : 'fields'}`} bodyClassName="overflow-auto">
            {meta === null ? <Empty>{tr ? 'Okunuyor…' : 'Reading…'}</Empty> : entries.length ? <KVList rows={entries.map(([k, v]) => [k, show(v), show(v)])} /> : <Empty>{tr ? 'Meta veri yok' : 'No metadata'}</Empty>}
          </Panel>
        </Split>
      )}
    </ToolBody>
  );
}
