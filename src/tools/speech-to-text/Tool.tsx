import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, CodeArea, CopyButton, downloadBlob, DropZone, Panel, Segmented, SendTo, Status, ToolBody, Toolbar } from '@/design/ui';
import { ModelGate } from '@/design/ai-ui';
import { useModel } from '@/lib/ai';
import { hms } from '@/lib/ffmpeg';
import { toSrt, toVtt, type Cue } from '@/tools/subtitle-studio/core';
import type { ToolProps } from '@/lib/types';

type Lang = 'turkish' | 'english' | 'auto';

/** Decode any audio/video the browser understands to 16 kHz mono, as Whisper expects. */
async function toPcm16k(file: Blob) {
  const buf = await file.arrayBuffer();
  const tmp = new AudioContext();
  const decoded = await tmp.decodeAudioData(buf);
  void tmp.close();
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}

export default function SpeechToText({ input }: ToolProps) {
  const { lang: ui } = useI18n();
  const tr = ui === 'tr';
  const [size, setSize] = useState<'whisper-base' | 'whisper-tiny'>('whisper-base');
  const m = useModel(size);
  const [file, setFile] = useState<File | null>(input?.files?.[0] ?? null);
  const [lang, setLang] = useState<Lang>('turkish');
  const [cues, setCues] = useState<Cue[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const run = async () => {
    if (!file || !m.pipe) return;
    setError('');
    setBusy(tr ? 'Ses hazırlanıyor…' : 'Preparing audio…');
    try {
      const pcm = await toPcm16k(file);
      setBusy(tr ? `Yazıya dökülüyor… (~${hms(pcm.length / 16000 / 3, false)} sürebilir)` : `Transcribing… (may take ~${hms(pcm.length / 16000 / 3, false)})`);
      const t0 = performance.now();
      const out = (await m.pipe(pcm, { language: lang === 'auto' ? undefined : lang, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true })) as { text: string; chunks?: { timestamp: [number, number | null]; text: string }[] };
      const cs = (out.chunks ?? []).map((c) => ({ start: c.timestamp[0] * 1000, end: (c.timestamp[1] ?? c.timestamp[0] + 3) * 1000, text: c.text.trim() })).filter((c) => c.text);
      setCues(cs);
      setText(out.text.trim());
      setBusy(`${tr ? 'Bitti' : 'Done'} · ${((performance.now() - t0) / 1000).toFixed(0)} sn`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy('');
    }
  };

  const base = file?.name.replace(/\.\w+$/, '') ?? 'transcript';
  return (
    <ToolBody>
      <Toolbar>
        <Segmented id="wsize" value={size} onChange={setSize} options={[{ value: 'whisper-base', label: tr ? 'Doğru (base, 80 MB)' : 'Accurate (base, 80 MB)' }, { value: 'whisper-tiny', label: tr ? 'Hızlı (tiny, 42 MB)' : 'Fast (tiny, 42 MB)' }]} />
        <Segmented id="wlang" value={lang} onChange={setLang} options={[{ value: 'turkish', label: tr ? 'Türkçe' : 'Turkish' }, { value: 'english', label: tr ? 'İngilizce' : 'English' }, { value: 'auto', label: tr ? 'Otomatik' : 'Auto' }]} />
      </Toolbar>
      <ModelGate m={m} />
      <DropZone accept="audio/*,video/*" onFiles={(f) => setFile(f[0])} hint={tr ? 'Ses kaydı, toplantı, video veya sesli mesaj bırak' : 'Drop a recording, meeting, video or voice note'} className="py-6" />
      {file && m.pipe && (
        <Toolbar>
          <Button variant="accent" disabled={!!busy && !busy.includes('·')} onClick={() => void run()}>{tr ? 'Yazıya dök' : 'Transcribe'}</Button>
          <Status tone={error ? 'err' : undefined} items={[file.name, busy, error]} />
        </Toolbar>
      )}
      {text && (
        <Panel
          label={tr ? 'Metin' : 'Transcript'}
          actions={
            <>
              <CopyButton text={text} />
              <Button variant="ghost" onClick={() => downloadBlob(text, `${base}.txt`)}>TXT</Button>
              {cues.length > 0 && <Button variant="ghost" onClick={() => downloadBlob(toSrt(cues), `${base}.srt`)}>SRT</Button>}
              {cues.length > 0 && <Button variant="ghost" onClick={() => downloadBlob(toVtt(cues), `${base}.vtt`, 'text/vtt')}>VTT</Button>}
              <SendTo payload={() => ({ type: 'text', text, from: 'speech-to-text' })} />
            </>
          }
          className="flex-1"
        >
          <CodeArea value={cues.length ? cues.map((c) => `[${hms(c.start / 1000, false)}] ${c.text}`).join('\n') : text} readOnly className="font-sans" />
        </Panel>
      )}
    </ToolBody>
  );
}
