/**
 * Voice channels and screen sharing over WebRTC, peer to peer on the LAN (full mesh), signalled
 * through the hub. Perfect-negotiation pattern so either side can add a screen mid-call.
 * Screen shares go up to 1080p60 with a configurable bitrate. Remote control rides on a data
 * channel opened next to the media.
 */
import { createStore } from './store';
import { hub, onSignal, send, signal } from './hub';

export interface Peer {
  id: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  polite: boolean;
  audio?: MediaStream;
  screen?: MediaStream;
  dc?: RTCDataChannel;
  level: number;
}

export interface RtcState {
  channel: string | null;
  muted: boolean;
  deafened: boolean;
  pushToTalk: boolean;
  sharing: boolean;
  bitrateMbps: number;
  peers: Record<string, { audio?: MediaStream; screen?: MediaStream; level: number }>;
  speaking: Record<string, boolean>;
  micError?: string;
  /** remote-control session: who controls us / whom we control */
  controlledBy: string | null;
  controlling: string | null;
  pendingRequest: { from: string; name: string } | null;
}

export const rtc = createStore<RtcState>({ channel: null, muted: false, deafened: false, pushToTalk: false, sharing: false, bitrateMbps: 8, peers: {}, speaking: {}, controlledBy: null, controlling: null, pendingRequest: null });

const peers = new Map<string, Peer>();
let mic: MediaStream | null = null;
let screen: MediaStream | null = null;
let meterTimer: ReturnType<typeof setInterval> | undefined;
const audioEls = new Map<string, HTMLAudioElement>();
const ICE: RTCConfiguration = { iceServers: [] }; // LAN only: host candidates are enough

const publish = () =>
  rtc.set((s) => ({ ...s, peers: Object.fromEntries([...peers.values()].map((p) => [p.id, { audio: p.audio, screen: p.screen, level: p.level }])) }));

function playAudio(id: string, stream: MediaStream) {
  let el = audioEls.get(id);
  if (!el) {
    el = new Audio();
    el.autoplay = true;
    audioEls.set(id, el);
  }
  el.srcObject = stream;
  el.muted = rtc.get().deafened;
  void el.play().catch(() => {});
}

function peerFor(id: string): Peer {
  let p = peers.get(id);
  if (p) return p;
  const pc = new RTCPeerConnection(ICE);
  const me = hub.get().you ?? '';
  p = { id, pc, makingOffer: false, polite: me > id, level: 0 };
  peers.set(id, p);
  const peer = p;
  pc.onicecandidate = (e) => e.candidate && signal(id, { kind: 'ice', candidate: e.candidate.toJSON() });
  pc.onnegotiationneeded = async () => {
    try {
      peer.makingOffer = true;
      await pc.setLocalDescription();
      signal(id, { kind: 'sdp', description: pc.localDescription!.toJSON() });
    } finally {
      peer.makingOffer = false;
    }
  };
  pc.ontrack = (e) => {
    const stream = e.streams[0] ?? new MediaStream([e.track]);
    if (e.track.kind === 'video') peer.screen = stream;
    else if (stream.getVideoTracks().length) peer.screen = stream;
    else {
      peer.audio = stream;
      playAudio(id, stream);
    }
    e.track.onended = () => {
      if (e.track.kind === 'video') peer.screen = undefined;
      publish();
    };
    stream.onremovetrack = () => {
      if (!stream.getVideoTracks().length && peer.screen === stream) peer.screen = undefined;
      publish();
    };
    publish();
  };
  pc.ondatachannel = (e) => setupData(peer, e.channel);
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') drop(id);
  };
  if (mic) for (const t of mic.getAudioTracks()) pc.addTrack(t, mic);
  if (screen) addScreenTo(peer);
  // the impolite side opens the control channel so both ends always have one
  if (!p.polite) setupData(peer, pc.createDataChannel('control', { ordered: true }));
  return p;
}

function drop(id: string) {
  const p = peers.get(id);
  if (!p) return;
  p.pc.close();
  peers.delete(id);
  audioEls.get(id)?.remove();
  audioEls.delete(id);
  if (rtc.get().controlledBy === id) rtc.set((s) => ({ ...s, controlledBy: null }));
  if (rtc.get().controlling === id) rtc.set((s) => ({ ...s, controlling: null }));
  publish();
}

onSignal(async (from, data, name) => {
  const kind = data.kind as string;
  if (kind === 'control-request') return rtc.set((s) => ({ ...s, pendingRequest: { from, name } }));
  if (kind === 'control-answer') {
    if (data.ok) rtc.set((s) => ({ ...s, controlling: from }));
    else rtc.set((s) => ({ ...s, controlling: null }));
    return;
  }
  if (kind === 'control-stop') return rtc.set((s) => ({ ...s, controlledBy: s.controlledBy === from ? null : s.controlledBy, controlling: s.controlling === from ? null : s.controlling }));
  if (kind === 'hangup') return drop(from);
  const p = peerFor(from);
  const pc = p.pc;
  try {
    if (kind === 'sdp') {
      const desc = data.description as RTCSessionDescriptionInit;
      const collision = desc.type === 'offer' && (p.makingOffer || pc.signalingState !== 'stable');
      if (collision && !p.polite) return;
      await pc.setRemoteDescription(desc);
      if (desc.type === 'offer') {
        await pc.setLocalDescription();
        signal(from, { kind: 'sdp', description: pc.localDescription!.toJSON() });
      }
    } else if (kind === 'ice') {
      await pc.addIceCandidate(data.candidate as RTCIceCandidateInit).catch(() => {});
    }
  } catch {
    /* a lost race in negotiation fixes itself on the next round */
  }
});

/** Members in the same voice channel get connected; leaving members get dropped. */
hub.subscribe(() => {
  const { channel } = rtc.get();
  const s = hub.get();
  if (!channel || s.status !== 'online') return;
  const want = new Set(s.members.filter((m) => m.id !== s.you && m.voice === channel).map((m) => m.id));
  for (const id of want) if (!peers.has(id) && (s.you ?? '') < id) peerFor(id).pc.dispatchEvent(new Event('negotiationneeded'));
  for (const id of [...peers.keys()]) if (!want.has(id)) drop(id);
});

export async function joinVoice(channel: string) {
  await leaveVoice();
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    rtc.set((s) => ({ ...s, micError: undefined }));
  } catch (e) {
    // phones on plain http, or no mic: join to listen and watch
    mic = null;
    rtc.set((s) => ({ ...s, micError: (e as Error).message || 'no-mic' }));
  }
  applyMute();
  rtc.set((s) => ({ ...s, channel }));
  send({ t: 'voice', channel });
  startMeters();
}

export async function leaveVoice() {
  if (!rtc.get().channel) return;
  stopShare();
  for (const id of [...peers.keys()]) {
    signal(id, { kind: 'hangup' });
    drop(id);
  }
  mic?.getTracks().forEach((t) => t.stop());
  mic = null;
  clearInterval(meterTimer);
  rtc.set((s) => ({ ...s, channel: null, peers: {}, speaking: {}, controlledBy: null, controlling: null }));
  send({ t: 'voice', channel: null });
}

function applyMute() {
  const { muted, pushToTalk } = rtc.get();
  mic?.getAudioTracks().forEach((t) => (t.enabled = !muted && !pushToTalk));
}
export const setMuted = (muted: boolean) => (rtc.set((s) => ({ ...s, muted })), applyMute());
export const setPushToTalk = (pushToTalk: boolean) => (rtc.set((s) => ({ ...s, pushToTalk })), applyMute());
/** Push-to-talk key down/up. */
export const talk = (down: boolean) => rtc.get().pushToTalk && !rtc.get().muted && mic?.getAudioTracks().forEach((t) => (t.enabled = down));
export function setDeafened(deafened: boolean) {
  rtc.set((s) => ({ ...s, deafened }));
  for (const el of audioEls.values()) el.muted = deafened;
}

function addScreenTo(p: Peer) {
  if (!screen) return;
  for (const t of screen.getTracks()) {
    const sender = p.pc.addTrack(t, screen);
    if (t.kind === 'video') void tuneSender(sender);
  }
}
async function tuneSender(sender: RTCRtpSender) {
  const params = sender.getParameters();
  params.encodings = params.encodings?.length ? params.encodings : [{}];
  params.encodings[0].maxBitrate = rtc.get().bitrateMbps * 1_000_000;
  params.encodings[0].maxFramerate = 60;
  // keep sharpness for text: drop frames before resolution
  (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = 'maintain-resolution';
  await sender.setParameters(params).catch(() => {});
}
export async function setBitrate(mbps: number) {
  rtc.set((s) => ({ ...s, bitrateMbps: mbps }));
  for (const p of peers.values()) for (const s of p.pc.getSenders()) if (s.track?.kind === 'video') await tuneSender(s);
}

/** Share a screen or window at up to 1080p60 to everyone in the voice channel. */
export async function startShare(): Promise<MediaStream | null> {
  if (!rtc.get().channel) return null;
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60, max: 60 } }, audio: true });
  } catch {
    return null;
  }
  const vt = screen.getVideoTracks()[0];
  if (vt) {
    (vt as MediaStreamTrack & { contentHint: string }).contentHint = 'motion';
    vt.onended = () => stopShare();
  }
  for (const p of peers.values()) addScreenTo(p);
  rtc.set((s) => ({ ...s, sharing: true }));
  send({ t: 'sharing', on: true });
  return screen;
}
export function stopShare() {
  if (!screen) return;
  for (const p of peers.values()) for (const s of p.pc.getSenders()) if (s.track && screen.getTracks().includes(s.track)) p.pc.removeTrack(s);
  screen.getTracks().forEach((t) => t.stop());
  screen = null;
  rtc.set((s) => ({ ...s, sharing: false }));
  send({ t: 'sharing', on: false });
}
export const myScreen = () => screen;

/* ── speaking indicators ─────────────────────────────────── */

function startMeters() {
  clearInterval(meterTimer);
  const ctx = new AudioContext();
  const analysers = new Map<string, AnalyserNode>();
  const level = (an: AnalyserNode) => {
    const d = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(d);
    let m = 0;
    for (const v of d) m = Math.max(m, Math.abs(v - 128));
    return m / 128;
  };
  meterTimer = setInterval(() => {
    if (!rtc.get().channel) return void ctx.close();
    const streams: [string, MediaStream | null | undefined][] = [[hub.get().you ?? 'me', mic], ...[...peers.values()].map((p) => [p.id, p.audio] as [string, MediaStream | undefined])];
    const speaking: Record<string, boolean> = {};
    for (const [id, st] of streams) {
      if (!st || !st.getAudioTracks().length) continue;
      let an = analysers.get(id);
      if (!an) {
        an = ctx.createAnalyser();
        an.fftSize = 256;
        ctx.createMediaStreamSource(st).connect(an);
        analysers.set(id, an);
      }
      const enabled = id !== (hub.get().you ?? 'me') || st.getAudioTracks().some((t) => t.enabled);
      speaking[id] = enabled && level(an) > 0.06;
    }
    rtc.set((s) => ({ ...s, speaking }));
  }, 150);
}

/* ── remote control ──────────────────────────────────────── */

type ControlEvent = Record<string, unknown> & { kind: string };
let batch: ControlEvent[] = [];
let flushQueued = false;

function setupData(p: Peer, dc: RTCDataChannel) {
  p.dc = dc;
  dc.onmessage = (e) => {
    // only the member we allowed may drive this PC
    if (rtc.get().controlledBy !== p.id) return;
    const evs = JSON.parse(String(e.data)) as ControlEvent[];
    void fetch('/api/input', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(evs) });
  };
}

export const requestControl = (id: string) => (rtc.set((s) => ({ ...s, controlling: null })), signal(id, { kind: 'control-request' }));
export function answerControl(ok: boolean) {
  const req = rtc.get().pendingRequest;
  if (!req) return;
  rtc.set((s) => ({ ...s, pendingRequest: null, controlledBy: ok ? req.from : s.controlledBy }));
  signal(req.from, { kind: 'control-answer', ok });
}
export function stopControl() {
  const { controlledBy, controlling } = rtc.get();
  if (controlledBy) signal(controlledBy, { kind: 'control-stop' });
  if (controlling) signal(controlling, { kind: 'control-stop' });
  rtc.set((s) => ({ ...s, controlledBy: null, controlling: null }));
}
/** Queue input for the PC we control; sent in small batches over the data channel. */
export function sendControl(ev: ControlEvent) {
  const to = rtc.get().controlling;
  const dc = to ? peers.get(to)?.dc : undefined;
  if (!dc || dc.readyState !== 'open') return;
  // coalesce mouse moves
  if (ev.kind === 'move' && batch.at(-1)?.kind === 'move') batch[batch.length - 1] = ev;
  else batch.push(ev);
  if (!flushQueued) {
    flushQueued = true;
    requestAnimationFrame(() => {
      flushQueued = false;
      if (batch.length && dc.readyState === 'open') dc.send(JSON.stringify(batch));
      batch = [];
    });
  }
}
