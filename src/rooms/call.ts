import * as Y from 'yjs';
import { Awareness, encodeAwarenessUpdate, applyAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import { api } from '../lib';

/**
 * A small voice call for 2–6 people with a shared Yjs document, with no media server:
 * every pair connects directly (WebRTC mesh). Signalling goes through plain HTTP: we post one
 * offer/answer per pair (ICE candidates gathered first, so no trickle) and poll for replies.
 * If a direct connection fails, we ask the server for short-lived Cloudflare TURN credentials
 * and try again through the relay. The data channel carries Yjs updates and cursor awareness.
 */

export interface Member { id: number; name: string; avatar?: string | null; role: string; live: boolean; reliability?: number }
export type PeerState = 'connecting' | 'direct' | 'relay' | 'failed';
interface Peer { pc: RTCPeerConnection; dc: RTCDataChannel; audio: HTMLAudioElement; relay: boolean; tries: number; state: PeerState; level: number }

const MSG_UPDATE = 0, MSG_AWARE = 1, MSG_SYNC = 2;
const POLL_MS = 1500;

async function gathered(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === 'complete') return;
  await new Promise<void>((done) => {
    const t = setTimeout(done, 3000);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
  });
}

export class Call {
  doc = new Y.Doc();
  awareness = new Awareness(this.doc);
  peers = new Map<number, Peer>();
  stream: MediaStream | null = null;
  muted = false;
  room: any = null;
  error = '';
  /** set when joining failed for good (room full, ended, private): the page shows it instead of "Connecting…" */
  joinError = '';
  private after = 0;
  private timer = 0;
  private stopped = false;
  private left = false;
  private ice: RTCIceServer[] | null = null;
  private relayIce: RTCIceServer[] | null = null;
  private relayNote = '';

  constructor(public roomId: number, public me: { id: number; name: string }, private onChange: () => void) {
    this.awareness.setLocalStateField('user', { name: me.name, color: `hsl(${(me.id * 67) % 360} 70% 60%)` });
    this.doc.on('update', (u: Uint8Array, origin: unknown) => { if (origin !== 'remote') this.broadcast(MSG_UPDATE, u); });
    this.awareness.on('update', ({ added, updated, removed }: any, origin: unknown) => {
      if (origin === 'remote') return;
      this.broadcast(MSG_AWARE, encodeAwarenessUpdate(this.awareness, [...added, ...updated, ...removed]));
    });
  }

  async start() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch {
      this.error = 'Microphone blocked. You can still listen and edit; allow the mic in your browser to talk.';
    }
    try {
      this.ice = (await api<{ iceServers: RTCIceServer[] }>('/rooms/ice/servers')).iceServers;
      await api(`/rooms/${this.roomId}/join`, { method: 'POST' });
    } catch (e) {
      // never leave the microphone open on a room we couldn't enter
      this.joinError = (e as Error).message || 'Could not join this room.';
      this.stopped = true;
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = null;
      this.onChange();
      return;
    }
    if (this.stopped) return;
    this.loop();
    this.onChange();
  }

  private async loop() {
    if (this.stopped) return;
    try {
      const r = await api<{ room: any; signals: { id: number; from_id: number; kind: string; body: string }[] }>(`/rooms/${this.roomId}/poll?after=${this.after}`);
      this.room = r.room;
      for (const s of r.signals) { this.after = Math.max(this.after, s.id); await this.onSignal(s.from_id, s.kind, s.body); }
      this.reconcile();
      this.onChange();
    } catch (e) {
      const msg = (e as Error).message;
      if (/join the room/i.test(msg)) await api(`/rooms/${this.roomId}/join`, { method: 'POST' }).catch(() => {});
      else { this.error = msg; this.onChange(); }
    }
    if (!this.stopped) this.timer = window.setTimeout(() => this.loop(), document.hidden ? POLL_MS * 2 : POLL_MS);
  }

  /** Connect to everyone live in the room; the lower id makes the offer so each pair dials once. */
  private reconcile() {
    const live = new Set<number>((this.room?.members || []).filter((m: Member) => m.live && m.id !== this.me.id).map((m: Member) => m.id));
    for (const [id] of this.peers) if (!live.has(id)) this.drop(id);
    for (const id of live) if (!this.peers.has(id) && this.me.id < id) this.dial(id, false);
  }

  private makePeer(id: number, relay: boolean): Peer {
    const old = this.peers.get(id);
    if (old) { old.pc.close(); old.audio.remove(); }
    const pc = new RTCPeerConnection({ iceServers: relay && this.relayIce ? this.relayIce : this.ice || [], iceTransportPolicy: relay ? 'relay' : 'all' });
    const dc = pc.createDataChannel('yjs', { negotiated: true, id: 0 });
    dc.binaryType = 'arraybuffer';
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.setAttribute('playsinline', '');
    document.body.appendChild(audio);
    const peer: Peer = { pc, dc, audio, relay, tries: (old?.tries || 0), state: 'connecting', level: 0 };
    this.stream?.getTracks().forEach((t) => pc.addTrack(t, this.stream!));
    if (!this.stream) pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.ontrack = (e) => { audio.srcObject = e.streams[0] || new MediaStream([e.track]); audio.play().catch(() => {}); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') peer.state = relay ? 'relay' : 'direct';
      if (pc.connectionState === 'failed') this.failed(id, peer);
      this.onChange();
    };
    dc.onopen = () => dc.send(this.frame(MSG_SYNC, Y.encodeStateVector(this.doc)));
    dc.onmessage = (e) => this.onData(dc, new Uint8Array(e.data));
    this.peers.set(id, peer);
    return peer;
  }

  private async dial(id: number, relay: boolean) {
    const p = this.makePeer(id, relay);
    await p.pc.setLocalDescription(await p.pc.createOffer());
    await gathered(p.pc);
    await api(`/rooms/${this.roomId}/signal`, { method: 'POST', body: { to: id, kind: 'offer', body: JSON.stringify({ sdp: p.pc.localDescription, relay }) } });
    setTimeout(() => { if (this.peers.get(id) === p && p.pc.connectionState !== 'connected') this.failed(id, p); }, 15000);
  }

  private async failed(id: number, p: Peer) {
    if (this.peers.get(id) !== p || p.state === 'failed') return;
    if (p.tries >= 2) { p.state = 'failed'; this.onChange(); return; }
    p.tries++;
    if (!p.relay && !this.relayIce) {
      const r = await api<{ iceServers: RTCIceServer[]; relay: boolean; reason?: string }>('/rooms/ice/servers?relay=1').catch(() => null);
      if (r?.relay) this.relayIce = r.iceServers; else this.relayNote = r?.reason || 'Relay unavailable.';
    }
    if (this.me.id < id) this.dial(id, !!this.relayIce);
  }

  private async onSignal(from: number, kind: string, body: string) {
    if (kind === 'bye') { this.drop(from); return; }
    const msg = JSON.parse(body);
    if (kind === 'offer') {
      if (msg.relay && !this.relayIce) {
        const r = await api<{ iceServers: RTCIceServer[]; relay: boolean }>('/rooms/ice/servers?relay=1').catch(() => null);
        if (r?.relay) this.relayIce = r.iceServers;
      }
      const p = this.makePeer(from, !!msg.relay && !!this.relayIce);
      await p.pc.setRemoteDescription(msg.sdp);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await gathered(p.pc);
      await api(`/rooms/${this.roomId}/signal`, { method: 'POST', body: { to: from, kind: 'answer', body: JSON.stringify({ sdp: p.pc.localDescription }) } });
    } else if (kind === 'answer') {
      const p = this.peers.get(from);
      if (p && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription(msg.sdp);
    }
  }

  private frame(type: number, data: Uint8Array) { const b = new Uint8Array(data.length + 1); b[0] = type; b.set(data, 1); return b; }
  private broadcast(type: number, data: Uint8Array) {
    const f = this.frame(type, data);
    for (const p of this.peers.values()) if (p.dc.readyState === 'open') p.dc.send(f);
  }
  private onData(dc: RTCDataChannel, m: Uint8Array) {
    const body = m.subarray(1);
    if (m[0] === MSG_UPDATE) Y.applyUpdate(this.doc, body, 'remote');
    else if (m[0] === MSG_AWARE) applyAwarenessUpdate(this.awareness, body, 'remote');
    else if (m[0] === MSG_SYNC) {
      dc.send(this.frame(MSG_UPDATE, Y.encodeStateAsUpdate(this.doc, body)));
      dc.send(this.frame(MSG_AWARE, encodeAwarenessUpdate(this.awareness, [this.doc.clientID])));
    }
  }

  private drop(id: number) {
    const p = this.peers.get(id);
    if (!p) return;
    p.pc.close(); p.audio.remove();
    this.peers.delete(id);
    const gone = [...this.awareness.getStates().keys()].filter((k) => k !== this.doc.clientID && !this.peers.size);
    if (gone.length) removeAwarenessStates(this.awareness, gone, 'remote');
    this.onChange();
  }

  setMuted(m: boolean) { this.muted = m; this.stream?.getAudioTracks().forEach((t) => (t.enabled = !m)); this.onChange(); }
  get relayMessage() { return this.relayNote; }
  peerState(id: number): PeerState | null { return this.peers.get(id)?.state || null; }

  async leave(close = false) {
    if (this.stopped && !this.room) { this.stream?.getTracks().forEach((t) => t.stop()); return; }
    if (this.left) return;
    this.left = true;
    this.stopped = true;
    clearTimeout(this.timer);
    for (const id of [...this.peers.keys()]) this.drop(id);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.awareness.destroy();
    await api(`/rooms/${this.roomId}/leave`, { method: 'POST', body: { close } }).catch(() => {});
  }
}
