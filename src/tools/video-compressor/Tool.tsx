import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, DropZone, formatBytes, NumField, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, useJob, useMedia } from '@/design/media-ui';
import { bitrateFor, ext, hms } from '@/lib/ffmpeg';
import { compressArgs } from '@/lib/video-args';
import type { ToolProps } from '@/lib/types';

const TARGETS = [
  { id: 'discord', label: 'Discord', mb: 10 },
  { id: 'whatsapp', label: 'WhatsApp', mb: 16 },
  { id: 'email', label: 'E-posta / Gmail', mb: 25 },
  { id: 'custom', label: '', mb: 0 },
  { id: 'quality', label: '', mb: 0 },
] as const;
type Target = (typeof TARGETS)[number]['id'];

export default function VideoCompressor({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { file: m, add, error } = useMedia(input);
  const job = useJob();
  const [target, setTarget] = useState<Target>('whatsapp');
  const [custom, setCustom] = useState(50);
  const [crf, setCrf] = useState(26);
  const [height, setHeight] = useState<'0' | '1080' | '720' | '480'>('720');
  const [audio, setAudio] = useState<'0' | '64' | '96' | '128'>('96');
  const [speed, setSpeed] = useState<'ultrafast' | 'veryfast' | 'medium'>('veryfast');

  const mb = target === 'custom' ? custom : TARGETS.find((t) => t.id === target)!.mb;
  const dur = m?.duration || 0;
  const vk = target !== 'quality' && dur ? bitrateFor(mb, dur, Number(audio)) : undefined;
  const tooSmall = vk !== undefined && vk < 200;

  const run = () => {
    if (!m) return;
    const e = ext(m.file.name);
    void job.run(
      { inputs: [{ name: `in.${e}`, data: m.file }], args: compressArgs({ input: `in.${e}`, output: 'out.mp4', targetMB: mb, crf, duration: dur, maxHeight: Number(height), audioKbps: Number(audio), preset: speed }, vk), output: 'out.mp4' },
      `${m.file.name.replace(/\.[^.]+$/, '')}-${target === 'quality' ? 'compressed' : `${mb}mb`}.mp4`,
      'video/mp4',
    );
  };

  return (
    <ToolBody>
      <DropZone accept="video/*,.mkv,.avi,.mov" onFiles={(f) => void add(f)} hint={tr ? 'Küçültülecek videoyu bırak' : 'Drop the video to shrink'} className="py-6" />
      {error && <Status tone="err" items={[tr ? 'Desteklenmeyen dosya' : 'Unsupported file']} />}
      {m && (
        <Panel label={`${m.file.name} · ${formatBytes(m.file.size)}${dur ? ` · ${hms(dur)}` : ''}${m.width ? ` · ${m.width}×${m.height}` : ''}`} bodyClassName="flex flex-col gap-3 p-3">
          <Segmented id="vtgt" value={target} onChange={setTarget} options={TARGETS.map((t) => ({ value: t.id, label: t.id === 'custom' ? (tr ? 'Özel boyut' : 'Custom size') : t.id === 'quality' ? (tr ? 'Kaliteye göre' : 'By quality') : `${t.label} (${t.mb} MB)` }))} />
          <Toolbar>
            {target === 'custom' && <NumField lang={lang} label={tr ? 'Hedef (MB)' : 'Target (MB)'} value={custom} onChange={setCustom} className="w-20" />}
            {target === 'quality' && <NumField lang={lang} label={tr ? 'CRF (18 iyi · 28 küçük)' : 'CRF (18 good · 28 small)'} value={crf} onChange={(n) => setCrf(Math.max(16, Math.min(40, Math.round(n))))} className="w-16" />}
            <Segmented id="vh" value={height} onChange={setHeight} options={[{ value: '0', label: tr ? 'Aynı çözünürlük' : 'Keep size' }, { value: '1080', label: '1080p' }, { value: '720', label: '720p' }, { value: '480', label: '480p' }]} />
            <Segmented id="va" value={audio} onChange={setAudio} options={[{ value: '0', label: tr ? 'Sessiz' : 'No audio' }, { value: '64', label: '64k' }, { value: '96', label: '96k' }, { value: '128', label: '128k' }]} />
            <Segmented id="vs" value={speed} onChange={setSpeed} options={[{ value: 'ultrafast', label: tr ? 'Çok hızlı' : 'Fastest' }, { value: 'veryfast', label: tr ? 'Dengeli' : 'Balanced' }, { value: 'medium', label: tr ? 'En küçük' : 'Smallest' }]} />
          </Toolbar>
          <Status tone={tooSmall ? 'warn' : undefined} items={[vk && `${tr ? 'Video bit hızı' : 'Video bitrate'} ${vk} kbps`, m.file.size / 1048576 <= mb && target !== 'quality' && (tr ? 'Dosya zaten hedeften küçük' : 'Already under the target'), tooSmall && (tr ? 'Hedef çok küçük; görüntü bozulabilir, çözünürlüğü düşürün' : 'Target is very small; lower the resolution')]} />
          <Toolbar>
            <Button variant="accent" disabled={job.progress !== null || (!dur && target !== 'quality')} onClick={run}>{tr ? 'Sıkıştır' : 'Compress'}</Button>
            {!dur && target !== 'quality' && <Status tone="warn" items={[tr ? 'Süre okunamadı; “Kaliteye göre” modunu kullanın' : 'Duration unknown; use “By quality”']} />}
          </Toolbar>
          <JobBar job={job} from="video-compressor" />
          {job.result && <Status tone={job.result.size <= mb * 1048576 || target === 'quality' ? 'ok' : 'warn'} items={[`${formatBytes(m.file.size)} → ${formatBytes(job.result.size)}`]} />}
        </Panel>
      )}
    </ToolBody>
  );
}
