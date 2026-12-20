import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, DropZone, IconButton, Input, NumField, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, useJob } from '@/design/media-ui';
import { ext } from '@/lib/ffmpeg';
import fontUrl from '@/assets/fonts/NotoSans-Bold-tr.ttf?url';
import type { ToolProps } from '@/lib/types';
import { decode, fixOverlaps, fmtTime, parse, parseTime, scale, shift, toSrt, toVtt, type Cue } from './core';

const FPS: [string, number][] = [['23.976 → 25', 23.976 / 25], ['25 → 23.976', 25 / 23.976], ['24 → 25', 24 / 25], ['25 → 24', 25 / 24], ['29.97 → 25', 29.97 / 25]];

export default function SubtitleStudio({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [cues, setCues] = useState<Cue[]>([]);
  const [name, setName] = useState('subtitles');
  const [encoding, setEncoding] = useState('');
  const [video, setVideo] = useState<{ file: File; url: string } | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(0);
  const [size, setSize] = useState<'20' | '24' | '30'>('24');
  const v = useRef<HTMLVideoElement>(null);
  const job = useJob();

  const take = async (files: File[]) => {
    for (const f of files) {
      if (/\.(srt|vtt|sub|txt)$/i.test(f.name)) {
        const d = decode(new Uint8Array(await f.arrayBuffer()));
        setCues(parse(d.text));
        setEncoding(d.encoding);
        setName(f.name.replace(/\.[^.]+$/, ''));
      } else if (f.type.startsWith('video/') || /\.(mkv|mp4|mov|webm)$/i.test(f.name)) setVideo({ file: f, url: URL.createObjectURL(f) });
    }
  };
  useEffect(() => {
    if (input?.files) void take(input.files);
    else if (input?.text) setCues(parse(input.text));
  }, [input]);

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const t = () => setNow(el.currentTime * 1000);
    el.addEventListener('timeupdate', t);
    return () => el.removeEventListener('timeupdate', t);
  }, [video]);

  // Live captions on the preview video.
  const vtt = useMemo(() => URL.createObjectURL(new Blob([toVtt(cues)], { type: 'text/vtt' })), [cues]);
  const active = cues.findIndex((c) => now >= c.start && now <= c.end);
  const set = (i: number, p: Partial<Cue>) => setCues((cs) => cs.map((c, j) => (j === i ? { ...c, ...p } : c)));

  const burn = async () => {
    if (!video) return;
    const font = new Uint8Array(await (await fetch(fontUrl)).arrayBuffer());
    const e = ext(video.file.name);
    const style = `FontName=Noto Sans,FontSize=${size},Bold=1,Outline=2,Shadow=0,MarginV=24`;
    // The fonts directory goes into ffmpeg's virtual FS so libass can render Turkish glyphs.
    void job.run(
      {
        inputs: [{ name: `in.${e}`, data: video.file }, { name: 'sub.srt', data: new TextEncoder().encode(toSrt(cues)) }, { name: 'NotoSans-Bold.ttf', data: font }],
        args: ['-hide_banner', '-y', '-i', `in.${e}`, '-vf', `subtitles=sub.srt:fontsdir=.:force_style='${style}'`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-c:a', 'copy', '-movflags', '+faststart', 'out.mp4'],
        output: 'out.mp4',
      },
      `${video.file.name.replace(/\.[^.]+$/, '')}-subbed.mp4`,
      'video/mp4',
    );
  };

  return (
    <ToolBody>
      <DropZone multiple accept=".srt,.vtt,.txt,video/*,.mkv" onFiles={(f) => void take(f)} hint={tr ? 'Altyazı (.srt/.vtt) ve isteğe bağlı videoyu bırak' : 'Drop a subtitle (.srt/.vtt) and optionally the video'} className="py-6" />
      {cues.length > 0 && (
        <>
          <Toolbar>
            <NumField lang={lang} label={tr ? 'Kaydır (ms, − erkene)' : 'Shift (ms, − earlier)'} value={offset} onChange={setOffset} className="w-24" />
            <Button onClick={() => { setCues(shift(cues, offset)); setOffset(0); }} disabled={!offset}>{tr ? 'Uygula' : 'Apply'}</Button>
            {FPS.map(([l, k]) => (
              <Button key={l} variant="ghost" onClick={() => setCues(scale(cues, k))}>{l} fps</Button>
            ))}
            <Button variant="ghost" onClick={() => setCues(fixOverlaps(cues))}>{tr ? 'Çakışmaları düzelt' : 'Fix overlaps'}</Button>
          </Toolbar>
          <Toolbar>
            <Button variant="accent" onClick={() => downloadBlob(toSrt(cues), `${name}.srt`, 'application/x-subrip')}>SRT</Button>
            <Button onClick={() => downloadBlob(toVtt(cues), `${name}.vtt`, 'text/vtt')}>VTT</Button>
            <Status items={[`${cues.length} ${tr ? 'satır' : 'cues'}`, encoding && `${tr ? 'Kodlama' : 'Encoding'}: ${encoding} → UTF-8`]} />
          </Toolbar>
        </>
      )}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_1fr]">
        {cues.length > 0 && (
          <Panel label={tr ? 'Satırlar' : 'Cues'} actions={<IconButton label="+" onClick={() => setCues([...cues, { start: (cues.at(-1)?.end ?? 0) + 500, end: (cues.at(-1)?.end ?? 0) + 2500, text: '' }])}><Plus size={14} /></IconButton>} bodyClassName="overflow-auto">
            <div className="divide-y divide-line">
              {cues.map((c, i) => (
                <div key={i} className={`grid grid-cols-[28px_96px_96px_1fr_auto] items-start gap-1.5 px-2 py-1.5 ${i === active ? 'bg-accent-soft' : ''}`}>
                  <button type="button" onClick={() => v.current && (v.current.currentTime = c.start / 1000)} className="pt-1.5 text-left font-mono text-2xs text-faint hover:text-accent">{i + 1}</button>
                  <Input defaultValue={fmtTime(c.start, ',')} key={`s${c.start}`} onBlur={(e) => { const t = parseTime(e.target.value); if (!Number.isNaN(t)) set(i, { start: t }); }} className="font-mono text-2xs" />
                  <Input defaultValue={fmtTime(c.end, ',')} key={`e${c.end}`} onBlur={(e) => { const t = parseTime(e.target.value); if (!Number.isNaN(t)) set(i, { end: t }); }} className="font-mono text-2xs" />
                  <textarea value={c.text} onChange={(e) => set(i, { text: e.target.value })} rows={Math.max(1, c.text.split('\n').length)} className="resize-none rounded-md border border-line bg-sunken px-2 py-1 text-xs outline-none focus:border-accent" />
                  <IconButton label={tr ? 'Sil' : 'Delete'} onClick={() => setCues(cues.filter((_, j) => j !== i))}><Trash2 size={12} /></IconButton>
                </div>
              ))}
            </div>
          </Panel>
        )}
        {video && (
          <Panel label={video.file.name} bodyClassName="flex flex-col gap-3 p-3">
            <video ref={v} src={video.url} controls className="w-full rounded bg-black">
              <track kind="subtitles" src={vtt} default srcLang={lang} label="sub" />
            </video>
            {cues.length > 0 && (
              <>
                <Toolbar>
                  <Segmented id="ssz" value={size} onChange={setSize} options={[{ value: '20', label: tr ? 'Küçük' : 'Small' }, { value: '24', label: tr ? 'Orta' : 'Medium' }, { value: '30', label: tr ? 'Büyük' : 'Large' }]} />
                  <Button variant="accent" disabled={job.progress !== null} onClick={() => void burn()}>{tr ? 'Altyazıyı videoya göm' : 'Burn subtitles into video'}</Button>
                </Toolbar>
                <JobBar job={job} from="subtitle-studio" />
              </>
            )}
          </Panel>
        )}
      </div>
    </ToolBody>
  );
}
