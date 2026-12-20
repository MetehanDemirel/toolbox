import { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Square } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, downloadBlob, formatBytes, Panel, Segmented, SendTo, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { JobBar, useJob } from '@/design/media-ui';
import { hms } from '@/lib/ffmpeg';
import type { ToolProps } from '@/lib/types';

type Src = 'screen' | 'camera' | 'mic';

const pickMime = (audioOnly: boolean) =>
  (audioOnly ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'] : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']).find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

export default function Recorder({ section }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [src, setSrc] = useState<Src>((section as Src) ?? 'screen');
  const [mic, setMic] = useState(true);
  const [sysAudio, setSysAudio] = useState(false);
  const [state, setState] = useState<'idle' | 'rec' | 'done'>('idle');
  const [secs, setSecs] = useState(0);
  const [result, setResult] = useState<File | null>(null);
  const [error, setError] = useState('');
  const live = useRef<HTMLVideoElement>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const streams = useRef<MediaStream[]>([]);
  const job = useJob();

  useEffect(() => {
    if (section) setSrc(section as Src);
  }, [section]);
  useEffect(() => {
    if (state !== 'rec') return;
    const t0 = Date.now();
    const id = setInterval(() => setSecs((Date.now() - t0) / 1000), 250);
    return () => clearInterval(id);
  }, [state]);
  useEffect(() => () => streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop())), []);

  const start = async () => {
    setError('');
    setResult(null);
    try {
      const parts: MediaStream[] = [];
      if (src === 'screen') parts.push(await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: sysAudio }));
      if (src === 'camera') parts.push(await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false }));
      if (src === 'mic' || mic) parts.push(await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }));
      streams.current = parts;
      // Mix every audio track into one so the file has a single audio stream.
      const tracks: MediaStreamTrack[] = parts.flatMap((p) => p.getVideoTracks());
      const audios = parts.filter((p) => p.getAudioTracks().length);
      if (audios.length > 1) {
        const ctx = new AudioContext();
        const dest = ctx.createMediaStreamDestination();
        audios.forEach((a) => ctx.createMediaStreamSource(a).connect(dest));
        tracks.push(...dest.stream.getAudioTracks());
      } else if (audios.length) tracks.push(...audios[0].getAudioTracks());
      const stream = new MediaStream(tracks);
      if (live.current && src !== 'mic') {
        live.current.srcObject = stream;
        void live.current.play();
      }
      const audioOnly = src === 'mic';
      const mime = pickMime(audioOnly);
      const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const type = mime.split(';')[0];
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        setResult(new File(chunks, `${src}-${stamp}.${type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type }));
        streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        setState('done');
      };
      // Stopping the browser's own "stop sharing" button ends the recording too.
      parts[0].getVideoTracks()[0]?.addEventListener('ended', () => r.state === 'recording' && r.stop());
      r.start(1000);
      rec.current = r;
      setSecs(0);
      setState('rec');
    } catch (e) {
      setError((e as Error).name === 'NotAllowedError' ? (tr ? 'İzin verilmedi' : 'Permission denied') : (e as Error).message);
      streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    }
  };

  const convert = () => {
    if (!result) return;
    const audio = src === 'mic';
    const out = audio ? 'out.mp3' : 'out.mp4';
    void job.run(
      { inputs: [{ name: 'in.webm', data: result }], args: audio ? ['-hide_banner', '-y', '-i', 'in.webm', '-c:a', 'libmp3lame', '-b:a', '160k', out] : ['-hide_banner', '-y', '-i', 'in.webm', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out], output: out },
      result.name.replace(/\.\w+$/, audio ? '.mp3' : '.mp4'),
      audio ? 'audio/mpeg' : 'video/mp4',
    );
  };

  const url = useMemo(() => (result ? URL.createObjectURL(result) : ''), [result]);
  return (
    <ToolBody>
      <Panel bodyClassName="flex flex-col gap-3 p-3">
        <Toolbar>
          <Segmented id="rsrc" value={src} onChange={(v) => state !== 'rec' && setSrc(v)} options={[{ value: 'screen', label: tr ? 'Ekran' : 'Screen' }, { value: 'camera', label: tr ? 'Kamera' : 'Camera' }, { value: 'mic', label: tr ? 'Yalnızca ses' : 'Audio only' }]} />
          {src !== 'mic' && <Toggle checked={mic} onChange={setMic} label={tr ? 'Mikrofon' : 'Microphone'} />}
          {src === 'screen' && <Toggle checked={sysAudio} onChange={setSysAudio} label={tr ? 'Sistem/sekme sesi' : 'System/tab audio'} />}
        </Toolbar>
        <Toolbar>
          {state === 'rec' ? (
            <Button variant="accent" onClick={() => rec.current?.stop()}><Square size={13} /> {tr ? 'Durdur' : 'Stop'}</Button>
          ) : (
            <Button variant="accent" onClick={() => void start()}><Circle size={13} className="fill-current text-err" /> {tr ? 'Kaydı başlat' : 'Start recording'}</Button>
          )}
          {state === 'rec' && (
            <span className="flex items-center gap-1.5 font-mono text-xs text-err">
              <span className="size-2 animate-pulse rounded-full bg-err" /> {hms(secs, false)}
            </span>
          )}
          {error && <Status tone="err" items={[error]} />}
        </Toolbar>
        <p className="text-2xs text-faint">{tr ? 'Kayıt yalnızca bu cihazda tutulur. Ekran paylaşımında hangi pencerenin kaydedileceğini tarayıcı sorar.' : 'Recordings stay on this device. For screen capture the browser asks which window to share.'}</p>
      </Panel>
      {state === 'rec' && src !== 'mic' && <video ref={live} muted className="max-h-[50vh] rounded-lg border border-line bg-black" />}
      {state !== 'rec' && src !== 'mic' && <video ref={live} muted className="hidden" />}
      {result && (
        <Panel label={`${result.name} · ${formatBytes(result.size)}`} bodyClassName="flex flex-col gap-3 p-3">
          {src === 'mic' ? <audio src={url} controls className="w-full" /> : <video src={url} controls className="max-h-[50vh] rounded bg-black" />}
          <Toolbar>
            <Button onClick={() => downloadBlob(result, result.name, result.type)}>{tr ? 'WebM indir' : 'Download WebM'}</Button>
            <Button variant="accent" disabled={job.progress !== null} onClick={convert}>{src === 'mic' ? (tr ? 'MP3’e çevir' : 'Convert to MP3') : tr ? 'MP4’e çevir' : 'Convert to MP4'}</Button>
            <SendTo payload={() => ({ type: src === 'mic' ? 'audio' : 'video', files: [result], from: 'recorder' })} />
          </Toolbar>
          <JobBar job={job} port={src === 'mic' ? 'audio' : 'video'} from="recorder" />
        </Panel>
      )}
    </ToolBody>
  );
}
