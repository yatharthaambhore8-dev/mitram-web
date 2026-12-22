// WebRTC peer shared by the caregiver app and the robot screen. The caregiver always makes the offer.
import type { Realtime } from './realtime'
export type CallKind = 'video' | 'voice' | 'camera'

// Modest settings on purpose: this has to work on a 3G/4G connection and an affordable phone.
export const getMedia = (kind: CallKind) => navigator.mediaDevices
  ? navigator.mediaDevices.getUserMedia({ audio: kind === 'camera' ? false : { echoCancellation: true, noiseSuppression: true }, video: kind === 'voice' ? false : { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20, max: 24 } } })
  : Promise.reject(new Error('insecure'))

export class Peer {
  pc: RTCPeerConnection
  private queue: any[] = []
  private ready = false
  private off: () => void
  constructor(private rt: Realtime, private callId: string, private offerer: boolean, ice: RTCIceServer[], private local: MediaStream | null, onRemote: (s: MediaStream) => void, private onState: (s: RTCPeerConnectionState) => void, kind: CallKind) {
    this.pc = new RTCPeerConnection({ iceServers: [...ice, ...rt.turn] })
    const remote = new MediaStream()
    this.pc.ontrack = e => { remote.addTrack(e.track); onRemote(remote) }
    this.pc.onicecandidate = e => e.candidate && this.signal({ candidate: e.candidate })
    this.pc.onconnectionstatechange = () => { this.onState(this.pc.connectionState); if (this.pc.connectionState === 'failed' && offerer) this.offer(true) }
    this.off = rt.on('call.signal', d => { if (d.call_id === callId) { if (this.ready) this.handle(d.payload); else this.queue.push(d.payload) } })
    local?.getTracks().forEach(t => { const s = this.pc.addTrack(t, local); if (t.kind === 'video') { const p = s.getParameters(); p.encodings = p.encodings?.length ? p.encodings : [{}]; p.encodings[0].maxBitrate = 450_000; s.setParameters(p).catch(() => {}) } })
    if (offerer && kind === 'camera') this.pc.addTransceiver('video', { direction: 'recvonly' })
    this.ready = true; this.queue.splice(0).forEach(p => this.handle(p))
  }
  private signal(payload: unknown) { this.rt.send({ type: 'signal', call_id: this.callId, payload }) }
  async offer(iceRestart = false) { await this.pc.setLocalDescription(await this.pc.createOffer({ iceRestart })); this.signal({ description: this.pc.localDescription }) }
  private pending: RTCIceCandidateInit[] = []
  private async handle(p: any) {
    try {
      if (p?.hello && this.offerer) return void this.offer()
      if (p?.description) {
        await this.pc.setRemoteDescription(p.description); for (const c of this.pending.splice(0)) await this.pc.addIceCandidate(c)
        if (p.description.type === 'offer') { await this.pc.setLocalDescription(await this.pc.createAnswer()); this.signal({ description: this.pc.localDescription }) }
      } else if (p?.candidate) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(p.candidate); else this.pending.push(p.candidate) }
    } catch (e) { console.warn('call signalling', e) }
  }
  hello() { this.signal({ hello: true }) } // robot: "my camera is ready, send the offer"
  toggle(kind: 'audio' | 'video') { const t = this.local?.getTracks().find(t => t.kind === kind); if (t) t.enabled = !t.enabled; return t?.enabled ?? false }
  close() { this.off(); this.pc.onconnectionstatechange = null; this.pc.close(); this.local?.getTracks().forEach(t => t.stop()) }
}
