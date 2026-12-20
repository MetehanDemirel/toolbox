import { useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, DropZone, IconButton, Panel, Segmented, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, useJob, useMedia } from '@/design/media-ui';
import { ext, hms } from '@/lib/ffmpeg';
import { mergeArgs, speedArgs } from '@/lib/video-args';
import type { ToolProps } from '@/lib/types';

export default function VideoEdit({ input, section = 'merge' }: ToolProps) {
  return section === 'speed' ? <Speed input={input} /> : <Merge input={input} />;
}

function Merge({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { items, setItems, add } = useMedia(input, true);
  const [audio, setAudio] = useState(true);
  const job = useJob();
  const first = items[0];

  const run = () => {
    const names = items.map((m, i) => `in${i}.${ext(m.file.name)}`);
    const w = first?.width || 1280;
    const h = first?.height || 720;
    void job.run({ inputs: items.map((m, i) => ({ name: names[i], data: m.file })), args: mergeArgs(names, 'out.mp4', w, h, audio), output: 'out.mp4' }, 'merged.mp4', 'video/mp4');
  };
  const move = (i: number, d: number) => setItems((x) => {
    const a = [...x];
    const j = i + d;
    if (j < 0 || j >= a.length) return a;
    [a[i], a[j]] = [a[j], a[i]];
    return a;
  });
  const total = items.reduce((a, m) => a + (m.duration || 0), 0);

  return (
    <ToolBody>
      <DropZone multiple accept="video/*,.mkv,.mov" onFiles={(f) => void add(f)} hint={tr ? 'Birleştirilecek videoları sırayla bırak' : 'Drop the clips to join, in order'} className="py-6" />
      {items.length > 0 && (
        <Panel bodyClassName="flex flex-col gap-3 p-3">
          <div className="flex flex-col divide-y divide-line">
            {items.map((m, i) => (
              <div key={m.url + i} className="flex items-center gap-2 py-1.5 text-xs">
                <span className="w-6 font-mono text-2xs text-faint">{i + 1}</span>
                <span className="flex-1 truncate">{m.file.name}</span>
                <span className="font-mono text-2xs text-faint">{m.width ? `${m.width}×${m.height} · ` : ''}{hms(m.duration || 0)}</span>
                <IconButton label="↑" onClick={() => move(i, -1)}><ArrowUp size={12} /></IconButton>
                <IconButton label="↓" onClick={() => move(i, 1)}><ArrowDown size={12} /></IconButton>
                <IconButton label={tr ? 'Kaldır' : 'Remove'} onClick={() => setItems((x) => x.filter((_, j) => j !== i))}><X size={12} /></IconButton>
              </div>
            ))}
          </div>
          <Toolbar>
            <Toggle checked={audio} onChange={setAudio} label={tr ? 'Sesi koru (tüm kliplerde ses olmalı)' : 'Keep audio (all clips need an audio track)'} />
            <Button variant="accent" disabled={items.length < 2 || job.progress !== null} onClick={run}>{tr ? `Birleştir (${items.length})` : `Join (${items.length})`}</Button>
            <Status items={[`${tr ? 'Toplam' : 'Total'} ${hms(total)}`, first?.width && `${tr ? 'Çıktı' : 'Output'} ${first.width}×${first.height}`]} />
          </Toolbar>
          <JobBar job={job} from="video-edit" />
        </Panel>
      )}
    </ToolBody>
  );
}

function Speed({ input }: { input: ToolProps['input'] }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { file: m, add } = useMedia(input);
  const [speed, setSpeed] = useState<'0.25' | '0.5' | '0.75' | '1' | '1.25' | '1.5' | '2' | '4' | '8'>('2');
  const [mute, setMute] = useState(false);
  const [rotate, setRotate] = useState<'0' | '90' | '180' | '270'>('0');
  const [reverse, setReverse] = useState(false);
  const job = useJob();

  const run = () => {
    if (!m) return;
    const e = ext(m.file.name);
    void job.run({ inputs: [{ name: `in.${e}`, data: m.file }], args: speedArgs(`in.${e}`, 'out.mp4', { speed: Number(speed), mute, rotate: Number(rotate) as 0, reverse, hasAudio: true }), output: 'out.mp4' }, `${m.file.name.replace(/\.[^.]+$/, '')}-${speed}x.mp4`, 'video/mp4');
  };

  return (
    <ToolBody>
      <DropZone accept="video/*,.mkv,.mov" onFiles={(f) => void add(f)} hint={tr ? 'Video bırak' : 'Drop a video'} className="py-6" />
      {m && (
        <Panel label={`${m.file.name} · ${hms(m.duration || 0)}`} bodyClassName="flex flex-col gap-3 p-3">
          <Toolbar>
            <span className="text-2xs text-faint">{tr ? 'Hız' : 'Speed'}</span>
            <Segmented id="vsp" value={speed} onChange={setSpeed} options={(['0.25', '0.5', '0.75', '1', '1.25', '1.5', '2', '4', '8'] as const).map((s) => ({ value: s, label: `${s}×` }))} />
          </Toolbar>
          <Toolbar>
            <span className="text-2xs text-faint">{tr ? 'Döndür' : 'Rotate'}</span>
            <Segmented id="vrot" value={rotate} onChange={setRotate} options={(['0', '90', '180', '270'] as const).map((r) => ({ value: r, label: `${r}°` }))} />
            <Toggle checked={mute} onChange={setMute} label={tr ? 'Sesi kaldır' : 'Remove audio'} />
            <Toggle checked={reverse} onChange={setReverse} label={tr ? 'Tersten oynat (kısa kliplerde)' : 'Reverse (short clips)'} />
          </Toolbar>
          <Toolbar>
            <Button variant="accent" disabled={job.progress !== null} onClick={run}>{tr ? 'Uygula' : 'Apply'}</Button>
            {m.duration > 0 && <Status items={[`${tr ? 'Yeni süre' : 'New length'} ${hms(m.duration / Number(speed))}`]} />}
          </Toolbar>
          <JobBar job={job} from="video-edit" />
        </Panel>
      )}
    </ToolBody>
  );
}
