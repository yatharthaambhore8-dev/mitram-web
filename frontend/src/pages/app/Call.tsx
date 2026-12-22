import { Microphone, MicrophoneSlash, Phone, PhoneDisconnect, VideoCamera, VideoCameraSlash } from '@/components/icons'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Kamala } from '@/components/Portrait'
import { api } from '@/lib/api'
import { getMedia, Peer, type CallKind } from '@/lib/call'
import { ring } from '@/lib/sound'
import type { Realtime } from '@/lib/realtime'
import { explain, fill, useWords } from '@/lib/words'
import { cx } from '@/lib/util'

type Live = { id: string; elderId: string; kind: CallKind; phase: 'calling' | 'incoming' | 'active' }
/** Owns the one call this window can have. Media is only opened after the caregiver presses a button. */
export function useCall(rt: Realtime | null, me: any, elders: any[], say: (m: string, bad?: boolean) => void) {
  const w = useWords().app.call, [live, setLive] = useState<Live | null>(null), [remote, setRemote] = useState<MediaStream | null>(null), [state, setState] = useState('new'), [local, setLocal] = useState<MediaStream | null>(null)
  const ref = useRef<Live | null>(null), peer = useRef<Peer | null>(null), media = useRef<MediaStream | null>(null), ice = useRef<RTCIceServer[]>([]), words = useRef(w), roles = useRef(elders); words.current = w; roles.current = elders
  const put = (l: Live | null) => { ref.current = l; setLive(l) }
  const clear = useCallback(() => { peer.current?.close(); peer.current = null; media.current?.getTracks().forEach(t => t.stop()); media.current = null; setRemote(null); setLocal(null); setState('new'); put(null) }, [])
  const open = async (k: CallKind) => { ice.current = (await api('/config')).ice_servers; if (k === 'camera') return; try { media.current = await getMedia(k); setLocal(media.current) } catch { throw new Error(words.current.blocked) } }
  const fail = (e: unknown) => { clear(); say(e instanceof Error && e.message === words.current.blocked ? e.message : explain(e), true) }

  const start = async (elderId: string, kind: CallKind) => { if (ref.current) return; put({ id: '', elderId, kind, phase: 'calling' }); try { await open(kind); if (!ref.current) return clear(); const c = await api(`/elders/${elderId}/calls`, { body: { kind } }); if (!ref.current) { await api(`/elders/${elderId}/calls/${c.id}/end`, { method: 'POST' }); return clear() } const l = ref.current as Live; if (l.phase === 'calling') put({ ...l, id: c.id }); if (early.current === c.id) begin(c) } catch (e) { fail(e) } }
  const accept = async () => { const l = ref.current!; try { put({ ...l, phase: 'calling' }); await open(l.kind); if (!ref.current) return clear(); await api(`/elders/${l.elderId}/calls/${l.id}/accept`, { method: 'POST' }) } catch (e) { fail(e) } }
  const end = async () => { const l = ref.current; clear(); if (l?.id && l.phase !== 'incoming') /* "not now" only silences this caregiver; others may still answer */ await api(`/elders/${l.elderId}/calls/${l.id}/end`, { method: 'POST' }).catch(() => {}) }
  const early = useRef<string | null>(null)
  const begin = (c: any) => { if (peer.current || !ref.current || !rt) return; put({ ...ref.current, id: c.id, phase: 'active' }); peer.current = new Peer(rt, c.id, true, ice.current, media.current, s => setRemote(new MediaStream(s.getTracks())), setState, ref.current.kind) }

  useEffect(() => {
    if (!rt) return
    const off = [
      rt.on('call.incoming', (c, elder) => { const e = roles.current.find(x => x.id === elder); if (!e || e.my_role === 'viewer' || ref.current) return; put({ id: c.id, elderId: e.id, kind: c.kind, phase: 'incoming' }) }),
      rt.on('call.accepted', c => { const l = ref.current; if (!l) return; if (c.caregiver_id !== me.id) { if (l.id === c.id) clear(); return } if (l.id === c.id && l.phase === 'calling') begin(c); else if (!l.id) early.current = c.id }),
      rt.on('call.ended', c => { const l = ref.current; if (!l || l.id !== c.id) return; if (l.phase === 'calling') say(c.status === 'declined' ? words.current.declined : words.current.noAnswer); clear() }),
    ]
    return () => off.forEach(f => f())
  }, [rt, me.id]) // eslint-disable-line
  useEffect(() => () => clear(), [clear])
  useEffect(() => { if (live?.phase === 'incoming') return ring() }, [live?.phase])
  return { live, remote, local, state, start, accept, end, peer }
}

export function CallScreen({ c, name, demo }: { c: ReturnType<typeof useCall>; name: string; demo?: boolean }) {
  const w = useWords().app.call, l = c.live!, v = useRef<HTMLVideoElement>(null), m = useRef<HTMLVideoElement>(null), dlg = useRef<HTMLDialogElement>(null), [mic, setMic] = useState(true), [cam, setCam] = useState(true), [secs, setSecs] = useState(0), up = c.state === 'connected'
  useEffect(() => { dlg.current?.showModal() }, [])
  useEffect(() => { if (v.current) { v.current.srcObject = c.remote; v.current.play().catch(() => {}) } }, [c.remote])
  useEffect(() => { if (m.current) m.current.srcObject = c.local }, [c.local])
  useEffect(() => { if (!up) return; const t = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(t) }, [up])
  const pic = l.kind !== 'voice' && l.phase === 'active' && up, btn = 'grid h-16 w-16 place-items-center rounded-full'
  return (
    <dialog ref={dlg} onCancel={e => e.preventDefault()} className="m-0 h-dvh max-h-none w-screen max-w-none bg-plum-900 text-white" aria-label={fill(l.phase === 'incoming' ? w.incoming : w.calling, { name })}>
      <video ref={v} autoPlay playsInline className={cx('absolute inset-0 h-full w-full bg-ink object-contain transition-opacity duration-500', !pic && 'opacity-0')} />
      {!pic && <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6 pb-28 text-center"><div className="relative h-40 w-40">{l.phase !== 'active' && [0, 1].map(i => <span key={i} className="absolute inset-0 rounded-full border-4 border-plum-300" style={{ animation: `ring 2.4s ${i * 1.2}s ease-out infinite` }} />)}<div className="relative grid h-full w-full place-items-center overflow-hidden rounded-full bg-plum-500 text-[4rem] font-semibold">{demo ? <Kamala className="h-full w-full" /> : name.charAt(0)}</div></div>
        <h2 className="text-[2rem]">{l.phase === 'active' ? name : fill(l.phase === 'incoming' ? w.incoming : w.calling, { name })}</h2></div>}
      <p role="status" className="absolute inset-x-0 top-6 text-center text-[1.05rem] font-semibold"><span className="rounded-full bg-ink/75 px-4 py-2 tabular-nums">{l.phase !== 'active' ? 'Care Connect' : up ? `${name}, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : c.state === 'disconnected' || c.state === 'failed' ? w.lost : w.connecting}</span></p>
      {l.kind === 'video' && l.phase !== 'incoming' && <video ref={m} autoPlay muted playsInline className="absolute right-4 top-20 w-[min(28vw,11rem)] -scale-x-100 rounded-xl border-2 border-white object-cover" />}
      <div className="absolute inset-x-0 bottom-9 flex justify-center gap-6">
        {l.phase === 'incoming' ? <><button type="button" className={cx(btn, 'h-20 w-20 bg-coral')} aria-label={w.decline} onClick={c.end}><PhoneDisconnect weight="fill" size={34} /></button><button type="button" autoFocus className={cx(btn, 'h-20 w-20 bg-white text-peacock-700')} aria-label={w.answer} onClick={c.accept}><Phone weight="fill" size={34} /></button></>
          : <>{l.phase === 'active' && l.kind !== 'camera' && <button type="button" aria-label={w.mic} aria-pressed={mic} className={cx(btn, mic ? 'bg-ink/70' : 'bg-white text-ink')} onClick={() => setMic(c.peer.current?.toggle('audio') ?? false)}>{mic ? <Microphone weight="fill" size={26} /> : <MicrophoneSlash weight="fill" size={26} />}</button>}
            <button type="button" aria-label={w.end} className={cx(btn, 'bg-coral')} onClick={c.end}><PhoneDisconnect weight="fill" size={28} /></button>
            {l.phase === 'active' && l.kind === 'video' && <button type="button" aria-label={w.cam} aria-pressed={cam} className={cx(btn, cam ? 'bg-ink/70' : 'bg-white text-ink')} onClick={() => setCam(c.peer.current?.toggle('video') ?? false)}>{cam ? <VideoCamera weight="fill" size={26} /> : <VideoCameraSlash weight="fill" size={26} />}</button>}</>}
      </div>
    </dialog>
  )
}
