import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, DropZone, Panel, Segmented, Status, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, useJob, useMedia } from '@/design/media-ui';
import { ext } from '@/lib/ffmpeg';
import type { ToolProps } from '@/lib/types';

type Mode = 'karaoke' | 'vocals' | 'bass';

/**
 * Classic stereo tricks rather than a neural model: vocals are usually mixed dead-centre, so
 * subtracting one channel from the other cancels them (and anything else in the centre).
 */
export const FILTERS: Record<Mode, string> = {
  karaoke: 'pan=stereo|c0=c0-c1|c1=c1-c0,highpass=f=60,volume=1.6',
  vocals: 'pan=mono|c0=0.5*c0+0.5*c1,highpass=f=150,lowpass=f=6000,afftdn=nf=-25',
  bass: 'lowpass=f=180,volume=1.4',
};

export default function VocalRemover({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { file, add } = useMedia(input);
  const [mode, setMode] = useState<Mode>('karaoke');
  const job = useJob();
  const run = () => {
    if (!file) return;
    const e = ext(file.file.name);
    void job.run({ inputs: [{ name: `in.${e}`, data: file.file }], args: ['-y', '-i', `in.${e}`, '-vn', '-af', FILTERS[mode], '-c:a', 'libmp3lame', '-b:a', '192k', 'out.mp3'], output: 'out.mp3' }, `${file.file.name.replace(/\.\w+$/, '')}-${mode}.mp3`, 'audio/mpeg');
  };
  return (
    <ToolBody>
      <DropZone accept="audio/*,video/*" onFiles={(f) => void add(f)} hint={tr ? 'Şarkı bırak (stereo MP3/WAV/M4A)' : 'Drop a song (stereo MP3/WAV/M4A)'} className="py-6" />
      {file && (
        <Panel label={file.file.name} bodyClassName="flex flex-col gap-3 p-3">
          {file.url && <audio src={file.url} controls className="w-full" />}
          <Segmented id="vmode" value={mode} onChange={setMode} options={[{ value: 'karaoke', label: tr ? 'Karaoke (vokali azalt)' : 'Karaoke (reduce vocals)' }, { value: 'vocals', label: tr ? 'Vokali öne çıkar' : 'Emphasise vocals' }, { value: 'bass', label: tr ? 'Yalnız bas' : 'Bass only' }]} />
          <Toolbar>
            <Button variant="accent" disabled={job.progress !== null} onClick={run}>{tr ? 'Uygula' : 'Apply'}</Button>
            <Status items={[tr ? 'Model gerektirmeyen klasik yöntem: ortaya miksajlanmış vokallerde iyi çalışır, mono kayıtlarda çalışmaz.' : 'Classic, model-free method: works on centre-mixed vocals, not on mono recordings.']} />
          </Toolbar>
          <JobBar job={job} port="audio" from="vocal-remover" />
          {job.result && <audio src={URL.createObjectURL(job.result)} controls className="w-full" />}
        </Panel>
      )}
    </ToolBody>
  );
}
