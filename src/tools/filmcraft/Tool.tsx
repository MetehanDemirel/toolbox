import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clapperboard, Download, Eye, EyeOff, Film, Magnet, Music, Pause, Play, Plus, Redo2, Scissors, SkipBack, Trash2, Type, Undo2, Upload, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { saveFile, startJob } from '@/lib/jobs';
import { runFFmpeg } from '@/lib/ffmpeg';
import { CraftApp, docStore, MenuBar, Sep, ToolBtn, type Menu } from '@/design/craft';
import { Button, cx, Input, Select, ToolBody } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { clipDefaults, clipsAt, fadeAt, projectEnd, rippleDelete, snap, splitClip, timecode, trimClip, type Clip, type Media, type Project, type TextStyle } from './timeline';

const MEDIA_APP = 'filmcraft-media';
const TRACK_H = 46;
const HEAD_W = 120;

const newProject = (w: number, h: number): Project => ({
  w,
  h,
  fps: 30,
  bg: '#000000',
  tracks: [
    { kind: 'text', name: 'T1' },
    { kind: 'video', name: 'V2' },
    { kind: 'video', name: 'V1' },
    { kind: 'audio', name: 'A1' },
    { kind: 'audio', name: 'A2' },
  ],
  clips: [],
  media: [],
});

const TEMPLATES = [
  { id: 'blank', name: { tr: 'Yatay video 1920×1080', en: 'Landscape 1920×1080' }, make: () => newProject(1920, 1080) },
  { id: 'vertical', name: { tr: 'Dikey (Reels/TikTok) 1080×1920', en: 'Vertical (Reels/TikTok) 1080×1920' }, make: () => newProject(1080, 1920) },
  { id: 'square', name: { tr: 'Kare 1080×1080', en: 'Square 1080×1080' }, make: () => newProject(1080, 1080) },
  { id: 'hd', name: { tr: 'HD 1280×720', en: 'HD 1280×720' }, make: () => newProject(1280, 720) },
];

/* ── media cache: object URLs for media blobs kept in the docs store ── */
const urls = new Map<string, string>();
async function mediaUrl(id: string): Promise<string | null> {
  if (urls.has(id)) return urls.get(id)!;
  const b = await docStore.readBlob(MEDIA_APP, id);
  if (!b) return null;
  const u = URL.createObjectURL(b);
  urls.set(id, u);
  return u;
}
const probe = (url: string, kind: Media['kind']) =>
  new Promise<{ duration: number; w?: number; h?: number }>((res) => {
    if (kind === 'image') {
      const i = new Image();
      i.onload = () => res({ duration: 5, w: i.naturalWidth, h: i.naturalHeight });
      i.onerror = () => res({ duration: 5 });
      i.src = url;
      return;
    }
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    el.onloadedmetadata = () => res({ duration: Number.isFinite(el.duration) ? el.duration : 10, w: (el as HTMLVideoElement).videoWidth, h: (el as HTMLVideoElement).videoHeight });
    el.onerror = () => res({ duration: 10 });
    el.src = url;
  });

async function addMedia(files: File[]): Promise<Media[]> {
  const out: Media[] = [];
  for (const f of files) {
    const kind: Media['kind'] | null = f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : f.type.startsWith('image/') ? 'image' : null;
    if (!kind) continue;
    const id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const url = URL.createObjectURL(f);
    urls.set(id, url);
    const meta = await probe(url, kind);
    await docStore.writeBlob(MEDIA_APP, id, f.name, f).catch(() => {});
    out.push({ id, name: f.name, kind, ...meta });
  }
  return out;
}

async function importFile(f: File): Promise<{ title: string; doc: Project } | null> {
  const m = await addMedia([f]);
  if (!m.length) return null;
  const p = newProject(m[0].w && m[0].h && m[0].h > m[0].w ? 1080 : 1920, m[0].w && m[0].h && m[0].h > m[0].w ? 1920 : 1080);
  p.media = m;
  const track = m[0].kind === 'audio' ? 3 : 2;
  p.clips = [clipDefaults({ track, start: 0, dur: m[0].duration, media: m[0].id })];
  return { title: f.name.replace(/\.[^.]+$/, ''), doc: p };
}

export default function FilmCraft({ input }: ToolProps) {
  const incoming = useMemo(() => input?.files, [input]);
  return (
    <ToolBody>
      <CraftApp<Project> app="filmcraft" icon={<Film size={16} />} name="FilmCraft" templates={TEMPLATES} accept="video/*,audio/*,image/*" importFile={importFile} incoming={incoming}>
        {({ doc, setDoc, title }) => <FilmEditor p={doc} setP={setDoc} title={title} />}
      </CraftApp>
    </ToolBody>
  );
}

/* ── editor ────────────────────────────────────────────────── */

function FilmEditor({ p, setP, title }: { p: Project; setP: (d: Project | ((x: Project) => Project)) => void; title: string }) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [pps, setPps] = useState(60); // pixels per second
  const [snapOn, setSnapOn] = useState(true);
  const [past, setPast] = useState<Project[]>([]);
  const [future, setFuture] = useState<Project[]>([]);
  const [exporting, setExporting] = useState(false);
  const [ready, setReady] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const els = useRef(new Map<string, HTMLMediaElement | HTMLImageElement>());
  const audio = useRef<{ ctx: AudioContext; out: GainNode; rec: MediaStreamAudioDestinationNode; gains: Map<string, GainNode> } | null>(null);
  const clock = useRef({ t0: 0, wall: 0 });
  const tRef = useRef(0);
  tRef.current = t;
  const end = Math.max(projectEnd(p), 1);
  const selClip = p.clips.find((c) => c.id === sel) ?? null;

  const commit = (next: Project) => {
    setPast((x) => [...x.slice(-60), p]);
    setFuture([]);
    setP(next);
  };
  const patchClip = (id: string, patch: Partial<Clip>, record = true) => {
    const next = { ...p, clips: p.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)) };
    if (record) commit(next);
    else setP(next);
  };

  // media elements per clip (one per clip so overlapping uses of the same file each play)
  useEffect(() => {
    let alive = true;
    const keep = new Set(p.clips.map((c) => c.id));
    for (const [id, el] of els.current) if (!keep.has(id)) (el instanceof HTMLMediaElement && el.pause(), els.current.delete(id));
    void (async () => {
      for (const c of p.clips) {
        if (!c.media || els.current.has(c.id)) continue;
        const m = p.media.find((x) => x.id === c.media);
        const url = await mediaUrl(c.media);
        if (!m || !url || !alive) continue;
        let el: HTMLMediaElement | HTMLImageElement;
        if (m.kind === 'image') {
          el = new Image();
          el.src = url;
        } else {
          el = document.createElement(m.kind === 'video' ? 'video' : 'audio');
          el.src = url;
          el.preload = 'auto';
          el.crossOrigin = 'anonymous';
          (el as HTMLVideoElement).playsInline = true;
          el.addEventListener('seeked', () => setReady((n) => n + 1));
          el.addEventListener('loadeddata', () => setReady((n) => n + 1));
          if (audio.current) connect(el, c.id);
        }
        els.current.set(c.id, el);
      }
      setReady((n) => n + 1);
    })();
    return () => {
      alive = false;
    };
  }, [p.clips, p.media]); // eslint-disable-line react-hooks/exhaustive-deps

  const connect = (el: HTMLMediaElement, id: string) => {
    const a = audio.current!;
    if (a.gains.has(id)) return;
    const src = a.ctx.createMediaElementSource(el);
    const g = a.ctx.createGain();
    src.connect(g).connect(a.out);
    a.gains.set(id, g);
  };
  const ensureAudio = () => {
    if (audio.current) return audio.current;
    const ctx = new AudioContext();
    const out = ctx.createGain();
    const rec = ctx.createMediaStreamDestination();
    out.connect(ctx.destination);
    out.connect(rec);
    audio.current = { ctx, out, rec, gains: new Map() };
    for (const [id, el] of els.current) if (el instanceof HTMLMediaElement) connect(el, id);
    return audio.current;
  };

  /** Draw the frame at time `at`; while playing, keep media elements in sync. */
  const draw = useCallback(
    (at: number, live: boolean) => {
      const cv = canvas.current;
      if (!cv) return;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, p.w, p.h);
      const active = new Set(clipsAt(p, at).map((c) => c.id));
      for (const c of p.clips) {
        const el = els.current.get(c.id);
        if (el instanceof HTMLMediaElement) {
          const want = c.in + (at - c.start);
          const on = active.has(c.id);
          const muted = p.tracks[c.track]?.muted;
          const g = audio.current?.gains.get(c.id);
          if (g) g.gain.value = on && !muted ? c.volume * fadeAt(c, at) : 0;
          if (live && on) {
            if (el.paused) void el.play().catch(() => {});
            if (Math.abs(el.currentTime - want) > 0.3) el.currentTime = want;
          } else {
            if (!el.paused) el.pause();
            if (on && Math.abs(el.currentTime - want) > 0.04) el.currentTime = want;
          }
        }
      }
      for (const c of clipsAt(p, at)) {
        const tk = p.tracks[c.track];
        if (tk?.kind === 'audio') continue;
        const a = fadeAt(c, at) * c.opacity;
        ctx.save();
        ctx.globalAlpha = a;
        if (c.text) drawText(ctx, c.text, p.w, p.h);
        else {
          const el = els.current.get(c.id);
          const src = el as HTMLVideoElement | HTMLImageElement | undefined;
          const sw = src instanceof HTMLVideoElement ? src.videoWidth : src?.naturalWidth;
          const sh = src instanceof HTMLVideoElement ? src.videoHeight : src?.naturalHeight;
          if (src && sw && sh) {
            // fit inside the frame, then apply the clip's scale/position
            const k = Math.min(p.w / sw, p.h / sh) * c.scale;
            const w = sw * k;
            const h = sh * k;
            ctx.drawImage(src, (p.w - w) / 2 + c.x * p.w, (p.h - h) / 2 + c.y * p.h, w, h);
          }
        }
        ctx.restore();
      }
    },
    [p],
  );

  // playback loop
  useEffect(() => {
    if (!playing) return draw(t, false);
    let raf = 0;
    const tick = () => {
      const now = clock.current.t0 + (performance.now() - clock.current.wall) / 1000;
      if (now >= end) {
        setPlaying(false);
        setT(end);
        draw(end, false);
        return;
      }
      setT(now);
      draw(now, true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, draw, end]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing) draw(t, false);
  }, [t, ready, draw, playing]);

  const play = () => {
    ensureAudio();
    void audio.current!.ctx.resume();
    clock.current = { t0: t >= end ? 0 : t, wall: performance.now() };
    if (t >= end) setT(0);
    setPlaying(true);
  };
  const pause = () => {
    setPlaying(false);
    for (const el of els.current.values()) if (el instanceof HTMLMediaElement) el.pause();
  };
  const seek = (x: number) => {
    const v = Math.max(0, Math.min(end, x));
    if (playing) clock.current = { t0: v, wall: performance.now() };
    setT(v);
  };

  const undo = () => {
    const prev = past.at(-1);
    if (!prev) return;
    setFuture((f) => [...f, p]);
    setPast((x) => x.slice(0, -1));
    setP(prev);
  };
  const redo = () => {
    const nx = future.at(-1);
    if (!nx) return;
    setPast((x) => [...x, p]);
    setFuture((f) => f.slice(0, -1));
    setP(nx);
  };
  const split = () => {
    const targets = selClip ? [selClip] : clipsAt(p, t);
    let clips = p.clips;
    for (const c of targets) {
      const r = splitClip(c, t);
      if (r) clips = clips.flatMap((x) => (x.id === c.id ? r : [x]));
    }
    if (clips !== p.clips) commit({ ...p, clips });
  };
  const del = (ripple = false) => sel && (commit({ ...p, clips: ripple ? rippleDelete(p, sel) : p.clips.filter((c) => c.id !== sel) }), setSel(null));
  const placeMedia = (m: Media, at = t) => {
    const want = m.kind === 'audio' ? 'audio' : 'video';
    // first track of the right kind that is free at the playhead
    const tracks = p.tracks.map((tk, i) => ({ tk, i })).filter((x) => x.tk.kind === want);
    const free = tracks.find(({ i }) => !p.clips.some((c) => c.track === i && at < c.start + c.dur && at + m.duration > c.start)) ?? tracks[tracks.length - 1];
    const c = clipDefaults({ track: free.i, start: at, dur: m.duration, media: m.id });
    commit({ ...p, clips: [...p.clips, c] });
    setSel(c.id);
  };
  const addTitle = (style: Partial<TextStyle> = {}) => {
    const track = p.tracks.findIndex((x) => x.kind === 'text');
    const c = clipDefaults({ track, start: t, dur: 3, fadeIn: 0.3, fadeOut: 0.3, text: { text: tr ? 'Başlık' : 'Title', size: Math.round(p.h / 12), color: '#ffffff', bg: '', font: 'Geist, Arial, sans-serif', pos: 'center', bold: true, ...style } });
    commit({ ...p, clips: [...p.clips, c] });
    setSel(c.id);
  };
  const importMedia = () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*,audio/*,image/*', multiple: true });
    i.onchange = async () => {
      const m = await addMedia([...(i.files ?? [])]);
      if (m.length) commit({ ...p, media: [...p.media, ...m] });
    };
    i.click();
  };

  const exportVideo = async (mp4: boolean) => {
    if (!canvas.current || !p.clips.length) return;
    pause();
    setExporting(true);
    const a = ensureAudio();
    await a.ctx.resume();
    a.out.disconnect(a.ctx.destination); // render silently
    const stream = new MediaStream([...canvas.current.captureStream(p.fps).getVideoTracks(), ...a.rec.stream.getAudioTracks()]);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: p.w * p.h * 4 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const job = startJob(tr ? 'Video oluşturuluyor' : 'Rendering video', { cancel: () => rec.state !== 'inactive' && rec.stop(), progress: 0 });
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    // render in real time from the start
    for (const el of els.current.values()) if (el instanceof HTMLMediaElement) el.currentTime = 0;
    rec.start(250);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const step = () => {
        const now = (performance.now() - t0) / 1000;
        if (now >= end || rec.state === 'inactive') return resolve();
        setT(now);
        draw(now, true);
        job.update(now / end, `${timecode(now)} / ${timecode(end)}`);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    if (rec.state !== 'inactive') rec.stop();
    await done;
    pause();
    a.out.connect(a.ctx.destination);
    let blob = new Blob(chunks, { type: 'video/webm' });
    try {
      if (mp4) {
        job.update(null, tr ? 'MP4’e dönüştürülüyor…' : 'Converting to MP4…');
        const out = await runFFmpeg({
          inputs: [{ name: 'in.webm', data: blob }],
          args: ['-i', 'in.webm', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'out.mp4'],
          output: 'out.mp4',
          onProgress: (x) => job.update(x, 'MP4'),
        });
        blob = new Blob([out as BlobPart], { type: 'video/mp4' });
      }
      job.done();
      await saveFile(blob, `${title || 'video'}.${mp4 ? 'mp4' : 'webm'}`);
    } catch (e) {
      job.fail(e);
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === ' ') (e.preventDefault(), playing ? pause() : play());
      else if (e.key.toLowerCase() === 's' && !e.ctrlKey) split();
      else if (e.key === 'Delete') del(e.shiftKey);
      else if (e.key === 'ArrowLeft') seek(t - (e.shiftKey ? 1 : 1 / p.fps));
      else if (e.key === 'ArrowRight') seek(t + (e.shiftKey ? 1 : 1 / p.fps));
      else if (e.key === 'Home') seek(0);
      else if (e.ctrlKey && e.key.toLowerCase() === 'z') (e.preventDefault(), undo());
      else if (e.ctrlKey && e.key.toLowerCase() === 'y') (e.preventDefault(), redo());
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => () => pause(), []); // eslint-disable-line react-hooks/exhaustive-deps

  /* timeline drag */
  const drag = (e: React.PointerEvent, c: Clip, mode: 'move' | 'start' | 'end') => {
    e.stopPropagation();
    setSel(c.id);
    const x0 = e.clientX;
    const y0 = e.clientY;
    const orig = { ...c };
    const media = p.media.find((m) => m.id === c.media);
    const before = p;
    let moved = false;
    const mv = (ev: PointerEvent) => {
      moved = true;
      const dt = (ev.clientX - x0) / pps;
      const tol = 8 / pps;
      let next: Clip;
      if (mode === 'move') {
        let start = Math.max(0, orig.start + dt);
        if (snapOn) {
          const s1 = snap(start, p, t, tol, c.id);
          const s2 = snap(start + orig.dur, p, t, tol, c.id) - orig.dur;
          start = Math.abs(s1 - start) <= Math.abs(s2 - start) ? s1 : s2;
        }
        const kind = p.tracks[orig.track].kind;
        let track = orig.track + Math.round((ev.clientY - y0) / TRACK_H);
        if (!p.tracks[track] || p.tracks[track].kind !== kind) track = orig.track;
        next = { ...orig, start: Math.max(0, start), track };
      } else {
        const edgeT = (mode === 'end' ? orig.start + orig.dur : orig.start) + dt;
        next = trimClip(orig, mode, snapOn ? snap(edgeT, p, t, tol, c.id) : edgeT, media?.kind === 'image' || c.text ? Infinity : (media?.duration ?? Infinity));
      }
      setP({ ...before, clips: before.clips.map((x) => (x.id === c.id ? next : x)) });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      if (moved) {
        setPast((x) => [...x.slice(-60), before]);
        setFuture([]);
      }
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const menus: Menu[] = [
    {
      label: tr ? 'Dosya' : 'File',
      items: [
        { label: tr ? 'Medya içe aktar…' : 'Import media…', run: importMedia },
        'sep',
        { label: tr ? 'MP4 olarak dışa aktar' : 'Export MP4', run: () => void exportVideo(true), disabled: exporting },
        { label: tr ? 'WebM olarak dışa aktar (hızlı)' : 'Export WebM (fast)', run: () => void exportVideo(false), disabled: exporting },
      ],
    },
    {
      label: tr ? 'Düzen' : 'Edit',
      items: [
        { label: tr ? 'Geri al' : 'Undo', keys: 'Ctrl Z', run: undo, disabled: !past.length },
        { label: tr ? 'Yinele' : 'Redo', keys: 'Ctrl Y', run: redo, disabled: !future.length },
        'sep',
        { label: tr ? 'Oynatma kafasında böl' : 'Split at playhead', keys: 'S', run: split },
        { label: tr ? 'Sil' : 'Delete', keys: 'Del', run: () => del(false), disabled: !sel },
        { label: tr ? 'Sil ve boşluğu kapat' : 'Ripple delete', keys: 'Shift Del', run: () => del(true), disabled: !sel },
      ],
    },
    {
      label: tr ? 'Ekle' : 'Insert',
      items: [
        { label: tr ? 'Başlık' : 'Title', run: () => addTitle() },
        { label: tr ? 'Alt yazı şeridi' : 'Lower third', run: () => addTitle({ pos: 'lower-third', size: Math.round(p.h / 22), bg: 'rgba(0,0,0,0.6)', text: tr ? 'Ad Soyad · Unvan' : 'Name · Role' }) },
        { label: tr ? 'Altyazı' : 'Subtitle', run: () => addTitle({ pos: 'bottom', size: Math.round(p.h / 24), bold: false, bg: 'rgba(0,0,0,0.5)', text: tr ? 'Altyazı metni' : 'Subtitle text' }) },
        'sep',
        { label: tr ? 'Video izi ekle' : 'Add video track', run: () => commit({ ...p, tracks: [...p.tracks.slice(0, 1), { kind: 'video', name: `V${p.tracks.filter((x) => x.kind === 'video').length + 1}` }, ...p.tracks.slice(1)], clips: p.clips.map((c) => (c.track >= 1 ? { ...c, track: c.track + 1 } : c)) }) },
        { label: tr ? 'Ses izi ekle' : 'Add audio track', run: () => commit({ ...p, tracks: [...p.tracks, { kind: 'audio', name: `A${p.tracks.filter((x) => x.kind === 'audio').length + 1}` }] }) },
      ],
    },
  ];

  const ticks = Math.ceil(end + 10);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MenuBar
        menus={menus}
        right={
          <span className="flex items-center gap-2">
            <span className="font-mono text-2xs text-faint">{p.w}×{p.h} · {p.fps} fps</span>
            <Button variant="accent" disabled={exporting || !p.clips.length} onClick={() => void exportVideo(true)}>
              <Download size={13} /> {exporting ? (tr ? 'Oluşturuluyor…' : 'Rendering…') : tr ? 'Dışa aktar' : 'Export'}
            </Button>
          </span>
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[220px_1fr_240px] gap-0 border-t border-line">
        {/* media bin */}
        <div className="flex min-h-0 flex-col border-r border-line bg-sunken">
          <div className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-muted">
            <Clapperboard size={13} /> {tr ? 'Medya' : 'Media'}
            <Button variant="ghost" className="ml-auto" onClick={importMedia}>
              <Upload size={13} />
            </Button>
          </div>
          <div
            className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto p-1.5"
            onDragOver={(e) => e.preventDefault()}
            onDrop={async (e) => {
              e.preventDefault();
              e.stopPropagation();
              const m = await addMedia([...e.dataTransfer.files]);
              if (m.length) commit({ ...p, media: [...p.media, ...m] });
            }}
          >
            {p.media.length === 0 && <p className="p-2 text-center text-2xs text-faint">{tr ? 'Video, ses veya görsel sürükleyin ya da içe aktarın' : 'Drag in or import video, audio or images'}</p>}
            {p.media.map((m) => (
              <button
                key={m.id}
                type="button"
                title={tr ? 'Oynatma kafasına ekle' : 'Add at playhead'}
                onClick={() => placeMedia(m)}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-surface-2"
              >
                {m.kind === 'video' ? <Film size={14} className="shrink-0 text-accent" /> : m.kind === 'audio' ? <Music size={14} className="shrink-0 text-[#60a5fa]" /> : <Plus size={14} className="shrink-0 text-[#f472b6]" />}
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                <span className="font-mono text-2xs text-faint">{timecode(m.duration, p.fps).slice(0, 5)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 border-t border-line p-1.5">
            <Button variant="ghost" onClick={() => addTitle()}>
              <Type size={13} /> {tr ? 'Başlık' : 'Title'}
            </Button>
            <Button variant="ghost" onClick={() => addTitle({ pos: 'bottom', size: Math.round(p.h / 24), bold: false, bg: 'rgba(0,0,0,0.5)', text: tr ? 'Altyazı' : 'Subtitle' })}>
              {tr ? 'Altyazı' : 'Subtitle'}
            </Button>
          </div>
        </div>
        {/* preview */}
        <div className="flex min-h-0 min-w-0 flex-col bg-black/40">
          <div className="grid min-h-0 flex-1 place-items-center overflow-hidden p-3">
            {/* max-width/height on a canvas keep its aspect ratio, so it always fits the box */}
            <canvas ref={canvas} width={p.w} height={p.h} className="max-h-full max-w-full rounded bg-black shadow-[0_4px_24px_rgba(0,0,0,.6)]" />
          </div>
          <div className="flex shrink-0 items-center justify-center gap-3 border-t border-line/60 py-2">
            <ToolBtn label={tr ? 'Başa' : 'To start'} onClick={() => seek(0)}>
              <SkipBack size={15} />
            </ToolBtn>
            <button
              type="button"
              aria-label={playing ? (tr ? 'Duraklat' : 'Pause') : tr ? 'Oynat' : 'Play'}
              onClick={() => (playing ? pause() : play())}
              className="grid size-9 place-items-center rounded-full bg-accent text-accent-fg transition-transform active:scale-95"
            >
              {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
            </button>
            <span className="w-36 font-mono text-xs tabular-nums text-muted">
              {timecode(t, p.fps)} / {timecode(end, p.fps)}
            </span>
          </div>
        </div>
        {/* inspector */}
        <div className="flex min-h-0 flex-col gap-2 overflow-auto border-l border-line bg-sunken p-2 text-xs">
          {!selClip ? (
            <p className="text-2xs text-faint">{tr ? 'Bir klibe tıklayın. Boşluk: oynat · S: böl · Del: sil · ←→: kare' : 'Click a clip. Space: play · S: split · Del: delete · ←→: frame'}</p>
          ) : (
            <Inspector c={selClip} p={p} patch={(x, rec) => patchClip(selClip.id, x, rec)} tr={tr} />
          )}
        </div>
      </div>
      {/* timeline */}
      <div className="flex items-center gap-1 border-y border-line bg-sunken px-1 py-1">
        <ToolBtn label={tr ? 'Geri al' : 'Undo'} onClick={undo} disabled={!past.length}>
          <Undo2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Yinele' : 'Redo'} onClick={redo} disabled={!future.length}>
          <Redo2 size={15} />
        </ToolBtn>
        <Sep />
        <ToolBtn label={tr ? 'Böl (S)' : 'Split (S)'} onClick={split}>
          <Scissors size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Sil (Del)' : 'Delete (Del)'} onClick={() => del(false)} disabled={!sel}>
          <Trash2 size={15} />
        </ToolBtn>
        <ToolBtn label={tr ? 'Mıknatıs (yapıştır)' : 'Snapping'} active={snapOn} onClick={() => setSnapOn(!snapOn)}>
          <Magnet size={15} />
        </ToolBtn>
        <span className="ml-auto flex items-center">
          <ToolBtn label={tr ? 'Uzaklaş' : 'Zoom out'} onClick={() => setPps((x) => Math.max(5, x / 1.4))}>
            <ZoomOut size={15} />
          </ToolBtn>
          <ToolBtn label={tr ? 'Yakınlaş' : 'Zoom in'} onClick={() => setPps((x) => Math.min(400, x * 1.4))}>
            <ZoomIn size={15} />
          </ToolBtn>
        </span>
      </div>
      <div className="relative h-[268px] shrink-0 overflow-auto bg-surface" onPointerDown={() => setSel(null)}>
        <div style={{ width: HEAD_W + ticks * pps, position: 'relative' }}>
          {/* ruler */}
          <div
            className="sticky top-0 z-20 flex h-6 border-b border-line bg-sunken"
            onPointerDown={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              const at = (x: number) => (x - r.left - HEAD_W) / pps;
              seek(at(e.clientX));
              const mv = (ev: PointerEvent) => seek(at(ev.clientX));
              const up = () => (window.removeEventListener('pointermove', mv), window.removeEventListener('pointerup', up));
              window.addEventListener('pointermove', mv);
              window.addEventListener('pointerup', up);
            }}
          >
            <div className="sticky left-0 z-10 shrink-0 bg-sunken" style={{ width: HEAD_W }} />
            {Array.from({ length: ticks }, (_, i) => (
              <div key={i} className="relative shrink-0 border-l border-line/60 font-mono text-[9px] text-faint" style={{ width: pps }}>
                {pps > 25 || i % 5 === 0 ? <span className="absolute left-1 top-1">{timecode(i).slice(0, 5)}</span> : null}
              </div>
            ))}
          </div>
          {p.tracks.map((tk, ti) => (
            <div key={ti} className="relative flex border-b border-line/70" style={{ height: TRACK_H }}>
              <div className="sticky left-0 z-10 flex shrink-0 items-center gap-1 border-r border-line bg-sunken px-2 text-2xs text-muted" style={{ width: HEAD_W }}>
                {tk.kind === 'video' ? <Film size={12} /> : tk.kind === 'audio' ? <Music size={12} /> : <Type size={12} />}
                <span className="flex-1">{tk.name}</span>
                {tk.kind !== 'text' && (
                  <button type="button" title={tr ? 'Sessiz' : 'Mute'} onClick={() => commit({ ...p, tracks: p.tracks.map((x, j) => (j === ti ? { ...x, muted: !x.muted } : x)) })}>
                    {tk.muted ? <VolumeX size={12} className="text-err" /> : <Volume2 size={12} />}
                  </button>
                )}
                {tk.kind !== 'audio' && (
                  <button type="button" title={tr ? 'Gizle' : 'Hide'} onClick={() => commit({ ...p, tracks: p.tracks.map((x, j) => (j === ti ? { ...x, hidden: !x.hidden } : x)) })}>
                    {tk.hidden ? <EyeOff size={12} className="text-err" /> : <Eye size={12} />}
                  </button>
                )}
              </div>
              <div className="relative flex-1">
                {p.clips
                  .filter((c) => c.track === ti)
                  .map((c) => {
                    const m = p.media.find((x) => x.id === c.media);
                    const color = c.text ? 'bg-[#a78bfa]/70 border-[#a78bfa]' : m?.kind === 'audio' ? 'bg-[#60a5fa]/60 border-[#60a5fa]' : m?.kind === 'image' ? 'bg-[#f472b6]/60 border-[#f472b6]' : 'bg-accent/60 border-accent';
                    return (
                      <div
                        key={c.id}
                        onPointerDown={(e) => drag(e, c, 'move')}
                        className={cx('absolute top-1 flex h-[38px] cursor-grab items-center overflow-hidden rounded-md border px-2 text-[10px] text-black active:cursor-grabbing', color, sel === c.id && 'ring-2 ring-fg')}
                        style={{ left: c.start * pps, width: Math.max(4, c.dur * pps) }}
                        title={c.text?.text ?? m?.name}
                      >
                        <span className="pointer-events-none truncate font-medium">{c.text ? `T · ${c.text.text}` : m?.name}</span>
                        {c.fadeIn > 0 && <span className="pointer-events-none absolute left-0 top-0 h-full bg-gradient-to-r from-black/40 to-transparent" style={{ width: c.fadeIn * pps }} />}
                        {c.fadeOut > 0 && <span className="pointer-events-none absolute right-0 top-0 h-full bg-gradient-to-l from-black/40 to-transparent" style={{ width: c.fadeOut * pps }} />}
                        <span className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize hover:bg-white/60" onPointerDown={(e) => drag(e, c, 'start')} />
                        <span className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize hover:bg-white/60" onPointerDown={(e) => drag(e, c, 'end')} />
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
          {/* playhead */}
          <div className="pointer-events-none absolute top-0 z-30 h-full w-px bg-err" style={{ left: HEAD_W + t * pps }}>
            <span className="absolute -left-1.5 top-0 size-3 rotate-45 bg-err" />
          </div>
        </div>
      </div>
    </div>
  );
}

function drawText(ctx: CanvasRenderingContext2D, s: TextStyle, W: number, H: number) {
  ctx.font = `${s.bold ? '700 ' : ''}${s.size}px ${s.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = s.text.split('\n');
  const lh = s.size * 1.25;
  const blockH = lines.length * lh;
  const y0 = s.pos === 'top' ? H * 0.12 : s.pos === 'bottom' ? H * 0.88 - blockH + lh / 2 : s.pos === 'lower-third' ? H * 0.78 : H / 2 - blockH / 2 + lh / 2;
  const x = s.pos === 'lower-third' ? W * 0.06 : W / 2;
  if (s.pos === 'lower-third') ctx.textAlign = 'left';
  lines.forEach((line, i) => {
    const y = y0 + i * lh;
    if (s.bg) {
      const w = ctx.measureText(line).width + s.size;
      ctx.fillStyle = s.bg;
      ctx.fillRect(s.pos === 'lower-third' ? x - s.size / 2 : x - w / 2, y - lh / 2, w, lh);
    }
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.bg ? 'transparent' : 'rgba(0,0,0,.6)';
    ctx.shadowBlur = s.size / 10;
    ctx.fillText(line, x, y);
  });
}

function Inspector({ c, p, patch, tr }: { c: Clip; p: Project; patch: (x: Partial<Clip>, record?: boolean) => void; tr: boolean }) {
  const m = p.media.find((x) => x.id === c.media);
  const kind = c.text ? 'text' : m?.kind;
  const Num = ({ label, k, min, max, step = 0.1 }: { label: string; k: keyof Clip; min: number; max: number; step?: number }) => (
    <label className="flex items-center gap-2 text-2xs text-muted">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={c[k] as number} onChange={(e) => patch({ [k]: +e.target.value }, false)} onPointerUp={() => patch({})} className="min-w-0 flex-1 accent-[var(--accent)]" />
      <span className="w-9 text-right font-mono">{(c[k] as number).toFixed(step < 1 ? 1 : 0)}</span>
    </label>
  );
  return (
    <>
      <div className="truncate text-xs font-medium">{c.text ? (tr ? 'Metin klibi' : 'Text clip') : m?.name}</div>
      <div className="font-mono text-2xs text-faint">
        {timecode(c.start)} → {timecode(c.start + c.dur)} ({c.dur.toFixed(2)}s)
      </div>
      {c.text && (
        <div className="flex flex-col gap-1.5">
          <textarea value={c.text.text} onChange={(e) => patch({ text: { ...c.text!, text: e.target.value } }, false)} onBlur={() => patch({})} rows={3} className="rounded-md border border-line bg-surface px-2 py-1 text-xs" />
          <div className="flex gap-1">
            <Input type="number" value={c.text.size} onChange={(e) => patch({ text: { ...c.text!, size: +e.target.value || 24 } })} className="w-16" />
            <label className="size-7 cursor-pointer rounded-md border border-line" style={{ background: c.text.color }}>
              <input type="color" value={c.text.color} onChange={(e) => patch({ text: { ...c.text!, color: e.target.value } })} className="sr-only" />
            </label>
            <Select
              className="flex-1"
              value={c.text.pos}
              onChange={(v) => patch({ text: { ...c.text!, pos: v } })}
              options={[
                { value: 'top', label: tr ? 'Üst' : 'Top' },
                { value: 'center', label: tr ? 'Orta' : 'Center' },
                { value: 'bottom', label: tr ? 'Alt' : 'Bottom' },
                { value: 'lower-third', label: tr ? 'Alt şerit' : 'Lower third' },
              ]}
            />
          </div>
          <div className="flex gap-1">
            <Button variant={c.text.bold ? 'accent' : 'ghost'} onClick={() => patch({ text: { ...c.text!, bold: !c.text!.bold } })}>B</Button>
            <Button variant={c.text.bg ? 'accent' : 'ghost'} onClick={() => patch({ text: { ...c.text!, bg: c.text!.bg ? '' : 'rgba(0,0,0,0.55)' } })}>{tr ? 'Arka kutu' : 'Box'}</Button>
          </div>
        </div>
      )}
      {(kind === 'video' || kind === 'audio') && <Num label={tr ? 'Ses' : 'Volume'} k="volume" min={0} max={2} />}
      <Num label={tr ? 'Belirme' : 'Fade in'} k="fadeIn" min={0} max={Math.min(5, c.dur / 2)} />
      <Num label={tr ? 'Kaybolma' : 'Fade out'} k="fadeOut" min={0} max={Math.min(5, c.dur / 2)} />
      {kind !== 'audio' && (
        <>
          <Num label={tr ? 'Opaklık' : 'Opacity'} k="opacity" min={0} max={1} step={0.05} />
          {kind !== 'text' && (
            <>
              <Num label={tr ? 'Ölçek' : 'Scale'} k="scale" min={0.1} max={3} step={0.05} />
              <Num label="X" k="x" min={-1} max={1} step={0.01} />
              <Num label="Y" k="y" min={-1} max={1} step={0.01} />
              <div className="flex flex-wrap gap-1">
                <Button variant="ghost" onClick={() => patch({ scale: 1, x: 0, y: 0 })}>{tr ? 'Tam ekran' : 'Full frame'}</Button>
                <Button variant="ghost" onClick={() => patch({ scale: 0.35, x: 0.3, y: 0.3 })}>{tr ? 'Köşe (PiP)' : 'Corner (PiP)'}</Button>
              </div>
            </>
          )}
        </>
      )}
      {kind === 'image' && (
        <label className="flex items-center gap-2 text-2xs text-muted">
          <span className="w-20">{tr ? 'Süre (sn)' : 'Duration (s)'}</span>
          <Input type="number" value={c.dur} onChange={(e) => patch({ dur: Math.max(0.2, +e.target.value || 1) })} className="w-20" />
        </label>
      )}
    </>
  );
}
