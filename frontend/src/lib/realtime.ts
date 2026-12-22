// One WebSocket with automatic reconnection. Caregivers use the cookie, robots send their token in the first message.
import { useSyncExternalStore } from 'react'

type Handler = (data: any, elderId?: string) => void
export type Link = 'connecting' | 'online' | 'offline'

export class Realtime {
  status: Link = 'connecting'
  turn: RTCIceServer[] = []
  private ws?: WebSocket
  private tries = 0
  private timer?: ReturnType<typeof setTimeout>
  private beat?: ReturnType<typeof setInterval>
  private pong = 0
  private stopped = false
  private handlers = new Map<string, Set<Handler>>()
  private subs = new Set<() => void>()
  constructor(private token?: () => string | null) {
    addEventListener('online', this.wake); addEventListener('offline', this.sleep)
    document.addEventListener('visibilitychange', this.wake); this.open()
  }
  private set(s: Link) { if (s !== this.status) { this.status = s; this.subs.forEach(f => f()) } }
  private wake = () => { if (!this.stopped && document.visibilityState === 'visible' && this.status !== 'online') { this.tries = 0; clearTimeout(this.timer); if (this.ws?.readyState !== WebSocket.CONNECTING) this.open() } }
  private sleep = () => { this.ws?.close(); this.set('offline') }
  private open() {
    clearTimeout(this.timer); const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`))
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token: this.token?.() ?? undefined }))
    ws.onmessage = e => {
      const m = JSON.parse(e.data)
      if (m.event === 'pong') { this.pong = Date.now(); return }
      if (m.event === 'ready') {
        this.tries = 0; this.turn = m.data.turn; this.pong = Date.now(); this.set('online'); clearInterval(this.beat)
        this.beat = setInterval(() => { if (Date.now() - this.pong > 70_000) ws.close(); else if (ws.readyState === 1) ws.send('{"type":"ping"}') }, 25_000)
      }
      this.handlers.get(m.event)?.forEach(h => h(m.data, m.elder_id)); this.handlers.get('*')?.forEach(h => h(m, m.elder_id))
    }
    ws.onclose = e => {
      if (ws !== this.ws) return
      clearInterval(this.beat); if (this.stopped) return
      this.set('offline'); if (e.code === 4401) { this.handlers.get('denied')?.forEach(h => h(null)); if (this.token) return }
      this.timer = setTimeout(() => this.open(), Math.min(20_000, 800 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6))
    }
  }
  on(ev: string, h: Handler) { if (!this.handlers.has(ev)) this.handlers.set(ev, new Set()); this.handlers.get(ev)!.add(h); return () => { this.handlers.get(ev)?.delete(h) } }
  send(m: unknown) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)) }
  close() { this.stopped = true; clearTimeout(this.timer); clearInterval(this.beat); removeEventListener('online', this.wake); removeEventListener('offline', this.sleep); document.removeEventListener('visibilitychange', this.wake); this.ws?.close() }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
}
export const useLink = (r: Realtime | null) => useSyncExternalStore<Link>(r ? r.subscribe : () => () => {}, () => r?.status ?? 'offline')
