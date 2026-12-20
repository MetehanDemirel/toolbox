import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, DropZone, NumField, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, RangeBar, useJob, useMedia, type MediaFile } from '@/design/media-ui';
import { ext, hms } from '@/lib/ffmpeg';
import { trimArgs } from '@/lib/video-args';
import { canvasOf, encode } from '@/lib/image';
import type { ToolProps } from '@/lib/types';

export default function VideoTrimmer({ input, section = 'trim' }: ToolProps) {
  const { lang } = useI18n();
  const { file, add, error } = useMedia(input);
  return (
    <ToolBody>
      <DropZone accept="video/*,.mkv,.avi,.mov" onFiles={(f) => void add(f)} hint={lang === 'tr' ? 'Video bırak' : 'Drop a video'} className="py-6" />
      {error && <Status tone="err" items={[lang === 'tr' ? 'Desteklenmeyen dosya' : 'Unsupported file']} />}
      {file && (file.url ? <Editor key={file.url} m={file} frames={section === 'frames'} /> : <Status tone="warn" items={[lang === 'tr' ? 'Bu biçim önizlenemiyor; önce Video Sıkıştırıcı ile MP4’e çevirin.' : 'This format can’t be previewed; convert it to MP4 with the compressor first.']} />)}
    </ToolBody>
  );
}

function Editor({ m, frames }: { m: MediaFile; frames: boolean }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const v = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);
  const [range, setRange] = useState<[number, number]>([0, m.duration]);
  const [accurate, setAccurate] = useState<'fast' | 'exact'>('fast');
  const [count, setCount] = useState(12);
  const [shots, setShots] = useState<{ t: number; url: string; file: File }[]>([]);
  const job = useJob();

  useEffect(() => {
    const el = v.current!;
    const t = () => setNow(el.currentTime);
    el.addEventListener('timeupdate', t);
    return () => el.removeEventListener('timeupdate', t);
  }, []);

  const seek = (t: number) =>
    new Promise<void>((res) => {
      const el = v.current!;
      el.addEventListener('seeked', () => res(), { once: true });
      el.currentTime = t;
    });

  const grab = async (t?: number) => {
    const el = v.current!;
    if (t !== undefined) await seek(t);
    const [c, ctx] = canvasOf(el.videoWidth, el.videoHeight);
    ctx.drawImage(el, 0, 0);
    const b = await encode(c, 'image/png');
    const name = `frame-${hms(el.currentTime).replace(/[:.]/g, '-')}.png`;
    const file = new File([b], name, { type: 'image/png' });
    setShots((s) => [...s, { t: el.currentTime, url: URL.createObjectURL(b), file }]);
  };

  const grabMany = async () => {
    const [s, e] = range;
    for (let i = 0; i < count; i++) await grab(s + ((e - s) * (i + 0.5)) / count);
  };

  const zipShots = async () => {
    const { zipSync } = await import('fflate');
    const files: Record<string, Uint8Array> = {};
    for (const s of shots) files[s.file.name] = new Uint8Array(await s.file.arrayBuffer());
    downloadBlob(new Blob([zipSync(files, { level: 0 })]), 'frames.zip', 'application/zip');
  };

  const trim = () => {
    const e = ext(m.file.name);
    const out = `${m.file.name.replace(/\.[^.]+$/, '')}-trim.${accurate === 'exact' ? 'mp4' : e}`;
    void job.run({ inputs: [{ name: `in.${e}`, data: m.file }], args: trimArgs(`in.${e}`, `out.${accurate === 'exact' ? 'mp4' : e}`, range[0], range[1], accurate === 'exact'), output: `out.${accurate === 'exact' ? 'mp4' : e}` }, out, accurate === 'exact' ? 'video/mp4' : m.file.type || 'video/mp4');
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
      <Panel label={`${m.file.name} · ${m.width}×${m.height} · ${hms(m.duration)}`} bodyClassName="flex flex-col gap-2 p-3">
        <video ref={v} src={m.url} controls className="max-h-[52vh] w-full rounded bg-black" />
        <RangeBar duration={m.duration} start={range[0]} end={range[1]} current={now} onChange={(s, e) => setRange([s, e])} />
        <Toolbar>
          <span className="font-mono text-2xs text-muted">{hms(now)}</span>
          <Button variant="ghost" onClick={() => setRange([Math.min(now, range[1] - 0.1), range[1]])}>{tr ? 'Başlangıç = şimdi' : 'In = now'}</Button>
          <Button variant="ghost" onClick={() => setRange([range[0], Math.max(now, range[0] + 0.1)])}>{tr ? 'Bitiş = şimdi' : 'Out = now'}</Button>
          <span className="font-mono text-2xs text-faint">{hms(range[0])} → {hms(range[1])} ({hms(range[1] - range[0])})</span>
        </Toolbar>
      </Panel>
      <div className="flex flex-col gap-3">
        {frames ? (
          <Panel label={tr ? 'Kare yakala' : 'Grab frames'} bodyClassName="flex flex-col gap-3 p-3">
            <Toolbar>
              <Button variant="accent" onClick={() => void grab()}><Camera size={13} /> {tr ? 'Bu kareyi al' : 'Grab this frame'}</Button>
            </Toolbar>
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Aralıktan kare sayısı' : 'Frames from range'} value={count} onChange={(n) => setCount(Math.max(1, Math.min(200, Math.round(n))))} className="w-16" />
              <Button onClick={() => void grabMany()}>{tr ? 'Eşit aralıklarla al' : 'Grab evenly'}</Button>
            </Toolbar>
            {shots.length > 0 && (
              <>
                <div className="grid max-h-80 grid-cols-3 gap-1 overflow-auto">
                  {shots.map((s, i) => (
                    <button key={i} type="button" onClick={() => downloadBlob(s.file, s.file.name, s.file.type)} title={hms(s.t)} className="overflow-hidden rounded border border-line">
                      <img src={s.url} alt="" className="w-full" />
                    </button>
                  ))}
                </div>
                <Toolbar>
                  <Button onClick={() => void zipShots()}>ZIP ({shots.length})</Button>
                  <SendTo payload={() => ({ type: 'image', files: shots.map((s) => s.file), from: 'video-trimmer' })} />
                  <Button variant="ghost" onClick={() => setShots([])}>{tr ? 'Temizle' : 'Clear'}</Button>
                </Toolbar>
              </>
            )}
          </Panel>
        ) : (
          <Panel label={tr ? 'Kırp' : 'Trim'} bodyClassName="flex flex-col gap-3 p-3">
            <Segmented id="tacc" value={accurate} onChange={setAccurate} options={[{ value: 'fast', label: tr ? 'Hızlı (kayıpsız)' : 'Fast (lossless)' }, { value: 'exact', label: tr ? 'Tam kare (yeniden kodla)' : 'Frame-exact (re-encode)' }]} />
            <p className="text-2xs text-faint">{accurate === 'fast' ? (tr ? 'Anında biter, kalite değişmez; kesim en yakın anahtar kareye kayabilir.' : 'Instant and lossless; the cut may snap to the nearest keyframe.') : tr ? 'Tam istediğiniz karede keser; daha yavaştır.' : 'Cuts exactly where you set it; slower.'}</p>
            <Button variant="accent" disabled={job.progress !== null} onClick={trim}>{tr ? 'Kırp ve kaydet' : 'Trim & save'}</Button>
            <JobBar job={job} from="video-trimmer" />
          </Panel>
        )}
      </div>
    </div>
  );
}
