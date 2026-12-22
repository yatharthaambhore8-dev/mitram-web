import { Eye, Phone, ShieldCheck } from '@/components/icons'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Logo } from '@/components/Logo'
import { AskView, BatteryView, CallView, DoneView, HomeView, MedView, MessageView, RingView, RobotFrame, Wave } from '@/components/Robot'
import { api, ApiError, DEVICE_KEY } from '@/lib/api'
import { getMedia, Peer, type CallKind } from '@/lib/call'
import { initial, LOCALE, type Lang } from '@/lib/i18n'
import { Realtime, useLink } from '@/lib/realtime'
import { chime, ring, unlockAudio, urgent } from '@/lib/sound'
import { clock, day, dueToday, speak, useWide, weekdayIndex } from '@/lib/util'
import { fill, robotWords } from '@/locales/robot'

// Everything the robot must remember when the internet or the power goes
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') ?? d } catch { return d } }, write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage full or blocked */ } }
const STATE = 'mitram.device.state', BOX = 'mitram.device.outbox', SAID = 'mitram.device.answers', GRACE = 45 * 60_000
type Job = { path: string; body: unknown }
type Answer = { taken?: boolean; until?: number }

export default function Device() {
  const [token, setToken] = useState(() => { const h = /token=([\w-]+)/.exec(location.hash)?.[1]; if (h) { localStorage.setItem(DEVICE_KEY, h); history.replaceState(null, '', '/device' + location.search) } return localStorage.getItem(DEVICE_KEY) }), [ready, setReady] = useState(false), frame = useWide('(min-width: 44rem) and (min-height: 38rem)') && !location.search.includes('kiosk')
  const [lang, setLang] = useState<Lang>(() => (read<any>(STATE, null)?.elder?.language ?? initial) as Lang), w = robotWords[lang]
  const forget = useCallback(() => { [DEVICE_KEY, STATE, BOX, SAID].forEach(k => localStorage.removeItem(k)); setToken(null); setReady(false) }, [])
  useEffect(() => { document.title = 'MITRAM'; const auto = location.search.includes('kiosk'); if (auto) { unlockAudio(); setReady(true) } }, [])
  const inside = !token ? <Pair w={w} onToken={t => { localStorage.setItem(DEVICE_KEY, t); unlockAudio(); setReady(true); setToken(t) }} />
    : !ready ? <div className="rs-in"><button type="button" className="!absolute inset-0 !h-full !w-full !text-ink" onClick={() => { unlockAudio(); setReady(true) }}><span className="grid justify-items-center"><Logo className="!h-[9cqw]" /><b className="block" style={{ fontSize: '9cqw', marginTop: '7cqw' }}>{w.start}</b><span style={{ fontSize: '5cqw' }}>{w.startHint}</span></span></button></div> : <Robot token={token} lang={lang} setLang={setLang} forget={forget} />
  return <main lang={lang} className="grid min-h-dvh place-items-center overflow-hidden bg-plaster" style={frame ? { background: 'linear-gradient(var(--color-plaster) 62%, var(--color-plum-300) 62%)' } : { background: '#2b1a25' }}><h1 className="sr-only">MITRAM</h1>{frame ? <RobotFrame className="h-[min(96dvh,118vw)]">{inside}</RobotFrame> : <div className="w-[min(100vw,100dvh)]"><div className="rs">{inside}</div></div>}</main>
}

function Pair({ w, onToken }: { w: (typeof robotWords)['en']; onToken: (t: string) => void }) {
  const [bad, setBad] = useState(''), [busy, setBusy] = useState(false)
  const go = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setBusy(true); setBad(''); try { onToken((await api('/robot/pair', { body: { code: String(new FormData(e.currentTarget).get('code')).replace(/[\s-]/g, '') } })).token) } catch (x) { setBad((x as ApiError).status === 0 ? w.offline : w.pairBad) } finally { setBusy(false) } }
  return <form onSubmit={go} className="rs-in" style={{ gap: '2.6cqw' }}><Logo className="!h-[7cqw]" /><b style={{ fontSize: '7.4cqw' }}>{w.pair}</b><label htmlFor="code" style={{ fontSize: '4.6cqw', maxWidth: '64cqw' }}>{w.pairHint}</label><input id="code" name="code" required minLength={8} maxLength={10} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="border-2 border-ink/40 bg-white text-center font-bold uppercase" style={{ width: '62cqw', fontSize: '8cqw', letterSpacing: '.12em', padding: '2cqw', borderRadius: '3cqw' }} /><button disabled={busy} className="!bg-peacock-700 font-bold" style={{ fontSize: '6cqw', padding: '2.6cqw 8cqw', borderRadius: '99cqw' }}>{w.connect}</button>{bad && <p role="alert" className="font-semibold text-coral" style={{ fontSize: '4.4cqw' }}>{bad}</p>}</form>
}

type View = { k: 'help' } | { k: 'done'; title: string; sub?: ReactNode } | { k: 'consent'; kind: 'location' | 'camera' | 'activity'; from: string } | { k: 'privacy' } | { k: 'numbers' } | { k: 'battery' } | null
type Live = { id: string; kind: CallKind; phase: 'in' | 'out' | 'on'; name: string }

function Robot({ token, lang, setLang, forget }: { token: string; lang: Lang; setLang: (l: Lang) => void; forget: () => void }) {
  const w = robotWords[lang], loc = LOCALE[lang] + '-u-nu-latn', [s, setS] = useState<any>(() => read(STATE, null)), [now, setNow] = useState(() => new Date()), [said, setSaid] = useState<Record<string, Answer>>(() => read(SAID, {})), [view, setView] = useState<View>(null), [live, setLive] = useState<Live | null>(null), [remote, setRemote] = useState<MediaStream | null>(null), [pc, setPc] = useState(''), [msgs, setMsgs] = useState<any[]>([]), [playing, setPlaying] = useState<string | null>(null), [bat, setBat] = useState<{ pct: number; chg: boolean } | null>(null), [rt, setRt] = useState<Realtime | null>(null)
  const link = useLink(rt), peer = useRef<Peer | null>(null), media = useRef<MediaStream | null>(null), ice = useRef<RTCIceServer[]>([]), vid = useRef<HTMLVideoElement>(null), cur = useRef<Live | null>(null), st = useRef<any>(s), busy = useRef(false), sending = useRef(false), words = useRef(w)
  st.current = s; words.current = w
  const call = useCallback((p: string, body?: unknown) => api('/robot' + p, { token, body, method: body === undefined ? 'POST' : undefined }), [token])
  const put = (l: Live | null) => { cur.current = l; setLive(l) }
  const flash = useCallback((v: NonNullable<View>, ms = 5000) => { setView(v); setTimeout(() => setView(x => (x === v ? null : x)), ms) }, [])

  const load = useCallback(async () => { try { const d = await api('/robot/state', { token }); write(STATE, d); setS(d); setMsgs(d.messages); if (d.elder.language !== lang) setLang(d.elder.language) } catch (e) { if ((e as ApiError).status === 401) forget() } }, [token, lang, setLang, forget])
  /** Sends what was tapped while offline, oldest first */
  const flush = useCallback(async () => { if (sending.current) return; sending.current = true; try { for (let b = read<Job[]>(BOX, []); b.length; b = read<Job[]>(BOX, [])) { try { await api('/robot' + b[0].path, { token, body: b[0].body }) } catch (e) { const c = (e as ApiError).status; if (c === 0 || c >= 500 || c === 429) return } write(BOX, read<Job[]>(BOX, []).slice(1)) } } finally { sending.current = false } }, [token])
  const queue = useCallback((j: Job) => { write(BOX, [...read<Job[]>(BOX, []), j]); return flush() }, [flush])

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 4000); return () => clearInterval(t) }, [])
  useEffect(() => { load(); const t = setInterval(() => { if (navigator.onLine) flush() }, 30_000); return () => clearInterval(t) }, [load, flush])
  useEffect(() => { let l: any; const f = () => document.visibilityState === 'visible' && (navigator as any).wakeLock?.request('screen').then((x: any) => { l = x }).catch(() => {}); f(); document.addEventListener('visibilitychange', f); return () => { document.removeEventListener('visibilitychange', f); l?.release?.() } }, [])
  useEffect(() => { const r = new Realtime(() => token); setRt(r); return () => { r.close(); setRt(null) } }, [token])

  // ---------------------------------------------------------------- calls
  const hang = useCallback(() => { peer.current?.close(); peer.current = null; media.current?.getTracks().forEach(t => t.stop()); media.current = null; setRemote(null); setPc(''); busy.current = false; put(null) }, [])
  const openMedia = async (k: CallKind) => { ice.current = (await api('/config')).ice_servers; if (k === 'camera') media.current = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 } }, audio: false }); else media.current = await getMedia(k) }
  const connect = (l: Live) => { if (!rt || peer.current) return; put({ ...l, phase: 'on' }); const p = new Peer(rt, l.id, false, ice.current, media.current, x => setRemote(new MediaStream(x.getTracks())), setPc, l.kind); peer.current = p; p.hello(); const again = setInterval(() => { if (peer.current !== p || p.pc.remoteDescription) clearInterval(again); else p.hello() }, 2500) }
  const blocked = () => flash({ k: 'done', title: w.mediaError }, 6000)
  const accept = async (l: Live) => { if (busy.current) return; busy.current = true; try { await openMedia(l.kind) } catch { const id = l.id; hang(); blocked(); call(`/calls/${id}/decline`).catch(() => {}); return } if (cur.current?.id !== l.id) return hang(); try { await call(`/calls/${l.id}/accept`); connect(l) } catch { hang() } }
  const dial = async (kind: 'video' | 'voice') => { if (busy.current || cur.current) return; busy.current = true; try { await openMedia(kind) } catch (e) { hang(); return e instanceof ApiError ? flash({ k: 'numbers' }, 20_000) : blocked() } try { const c = await api('/robot/calls', { token, body: { kind } }); put({ id: c.id, kind, phase: 'out', name: '' }) } catch { hang(); flash({ k: 'numbers' }, 20_000) } }
  const end = () => { const l = cur.current; hang(); if (l?.id) call(`/calls/${l.id}/${l.phase === 'in' ? 'decline' : 'end'}`).catch(() => {}) }
  const doAccept = useRef(accept), doConnect = useRef(connect); doAccept.current = accept; doConnect.current = connect
  useEffect(() => { if (vid.current && remote) { vid.current.srcObject = remote; vid.current.play().catch(() => {}) } }, [remote, live?.phase])
  useEffect(() => { if (live?.phase === 'in' && !(live.kind === 'camera' && s?.elder.camera_consent)) return ring() }, [live?.phase]) // eslint-disable-line
  useEffect(() => () => hang(), [hang])

  // ---------------------------------------------------------------- messages
  const play = useCallback(async (m: any) => {
    setPlaying(m.id); try { if (m.kind === 'voice') { const r = await fetch(`/api/robot/messages/${m.id}/audio`, { headers: { Authorization: `Bearer ${token}` } }); if (r.ok) { const u = URL.createObjectURL(await r.blob()); await new Promise<void>(d => { const a = new Audio(u); a.onended = a.onerror = () => d(); a.play().catch(() => d()) }); URL.revokeObjectURL(u) } } else await speak(m.body, m.language) } finally { setPlaying(null) }
  }, [token])
  const heard = (m: any, reply?: string) => { speechSynthesis?.cancel(); setMsgs(x => x.filter(y => y.id !== m.id)); if (reply) queue({ path: '/messages', body: { body: reply, language: lang } }); api(`/robot/messages/${m.id}/heard`, { method: 'POST', token }).catch(() => {}) }

  useEffect(() => {
    if (!rt) return
    const off = [
      rt.on('ready', () => { flush().then(load) }), rt.on('denied', forget),
      ...['medicine.schedule', 'medicine.due', 'medicine.updated', 'elder.updated'].map(e => rt.on(e, () => load())),
      rt.on('message.created', m => { if (m.sender !== 'caregiver') return; setMsgs(x => [...x.filter(y => y.id !== m.id), m]); api(`/robot/messages/${m.id}/delivered`, { method: 'POST', token }).catch(() => {}); chime(); if (m.kind !== 'text') setTimeout(() => { if (!cur.current) play(m) }, 1600) }),
      rt.on('call.incoming', c => { if (cur.current || busy.current) return; const l: Live = { id: c.id, kind: c.kind, phase: 'in', name: c.caregiver_name }; put(l); if (c.kind === 'camera' && st.current?.elder.camera_consent) doAccept.current(l) }),
      rt.on('call.accepted', c => { const l = cur.current; if (l?.id === c.id && l!.phase === 'out') doConnect.current({ ...l!, name: c.caregiver_name }) }),
      rt.on('call.ended', c => { const l = cur.current; if (l?.id !== c.id) return; hang(); if (l!.phase === 'out') flash({ k: 'done', title: words.current.noAnswer }, 7000) }),
      rt.on('consent.request', c => { chime(); setView({ k: 'consent', kind: c.kind, from: c.from }) }),
      rt.on('location.request', () => navigator.geolocation?.getCurrentPosition(p => api('/robot/location', { token, body: { lat: p.coords.latitude, lng: p.coords.longitude, accuracy_m: p.coords.accuracy } }).catch(() => {}), () => {}, { timeout: 20_000, maximumAge: 60_000 })),
    ]
    return () => off.forEach(f => f())
  }, [rt, load, flush, forget, token, play, hang, flash])

  // ---------------------------------------------------------------- battery of the device that runs this screen
  useEffect(() => {
    let b: any, last = 0, prev = '', real = false
    // Chromium says "100%, charging" on computers without a battery, so wait until it has said anything else
    const f = () => { real ||= b.level < 1 || !b.charging; if (!real) return; const v = { pct: Math.round(b.level * 100), chg: b.charging }; setBat(v); const key = `${v.chg}|${Math.floor(v.pct / 5)}`; if (key !== prev || Date.now() - last > 600_000) { if (v.pct <= 20 && !v.chg && !prev.startsWith('false|' + Math.floor(v.pct / 5))) { flash({ k: 'battery' }, 9000); speak(words.current.plug, st.current?.elder.language ?? 'en') } prev = key; last = Date.now(); api('/robot/telemetry', { token, body: { battery: v.pct, charging: v.chg } }).catch(() => {}) } }
    const t = setInterval(() => b && f(), 60_000); (navigator as any).getBattery?.().then((x: any) => { b = x; f(); b.addEventListener('chargingchange', f); b.addEventListener('levelchange', f) })
    return () => { clearInterval(t); b?.removeEventListener('chargingchange', f); b?.removeEventListener('levelchange', f) }
  }, [token, flash])
  // ---------------------------------------------------------------- activity: only with consent, at most every half hour
  useEffect(() => { let last = 0; const f = () => { if (st.current?.elder.activity_consent && Date.now() - last > 1_800_000) { last = Date.now(); api('/robot/activity', { token, body: { kind: 'interaction' } }).catch(() => {}) } }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f) }, [token])

  // ---------------------------------------------------------------- medicines, worked out on the robot so they ring without internet
  const meds = useMemo(() => {
    if (!s) return []
    const t = now.getTime()
    return s.schedules.filter((x: any) => x.days.includes(weekdayIndex(now)) && !(x.end_date && dueToday(x.time_of_day) > new Date(x.end_date + 'T23:59:59+05:30'))).map((x: any) => {
      const due = dueToday(x.time_of_day), key = `${x.id}|${due.toISOString()}`, log = s.logs.find((l: any) => l.schedule_id === x.id && +new Date(l.due_at) === +due), a = said[key], done = a?.taken || ['taken', 'skipped', 'missed'].includes(log?.status), wait = Math.max(a?.until ?? 0, log?.snooze_until ? +new Date(log.snooze_until) : 0)
      return { ...x, due, key, upcoming: +due > t, ringing: !done && +due <= t && t - +due < GRACE && t >= wait && +due >= +new Date(x.created_at) }
    }).sort((a: any, b: any) => +a.due - +b.due)
  }, [s, now, said])
  const med = meds.find((m: any) => m.ringing), next = meds.find((m: any) => m.upcoming), name = s?.elder.preferred_name || s?.elder.full_name || ''
  useEffect(() => { if (!med || live) return; const f = () => { chime(); if (med.announce) setTimeout(() => { if (!cur.current) speak(fill(words.current.medSpeak, { name, med: med.name, dose: med.dosage, how: words.current[med.instruction as 'any_time'] }), lang) }, 1800) }; f(); const t = setInterval(f, 120_000); return () => { clearInterval(t); speechSynthesis?.cancel() } }, [med?.key, !!live, lang]) // eslint-disable-line
  const answer = (action: 'taken' | 'snooze') => {
    const a: Record<string, Answer> = { ...said, [med.key]: action === 'taken' ? { taken: true } : { until: Date.now() + 600_000 } }; for (const k of Object.keys(a)) if (+new Date(k.split('|')[1]) < Date.now() - 2 * 864e5) delete a[k]
    setSaid(a); write(SAID, a); queue({ path: '/medicine', body: { schedule_id: med.id, due_at: med.due.toISOString(), action, acted_at: new Date().toISOString() } }); if (action === 'taken') flash({ k: 'done', title: w.well, sub: link === 'online' ? w.told : w.willTell })
  }
  const help = async () => { urgent(); try { await api('/robot/alert', { token, body: { kind: 'sos' } }); flash({ k: 'done', title: w.helpSent, sub: <Numbers s={s} note={w.helpNote} /> }, 30_000) } catch { queue({ path: '/alert', body: { kind: 'sos' } }); flash({ k: 'numbers' }, 60_000) } }
  const consent = async (kind: string, granted: boolean) => { setView(null); try { const e = await api('/robot/consent', { token, body: { kind, granted } }); setS((x: any) => { const n = { ...x, elder: { ...x.elder, ...e } }; write(STATE, n); return n }) } catch { flash({ k: 'done', title: w.offline }) } }

  if (!s) return <div className="rs-in"><b style={{ fontSize: '7cqw' }}>{w.connecting}</b></div>
  const h = +new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(now), hello = h < 5 || h >= 22 ? w.night : h < 12 ? w.morning : h < 17 ? w.afternoon : w.evening, m = msgs[0]
  // one thing at a time, most important first
  if (live?.phase === 'in') return <RingView w={w} voice={live.kind === 'voice'} title={fill(live.kind === 'video' ? w.calling : live.kind === 'voice' ? w.voiceCalling : w.cameraAsk, { name: live.name })} face={live.kind === 'camera' ? <Eye weight="fill" color="#0f5650" /> : undefined} onAccept={() => accept(live)} onDecline={end} />
  if (live) return <CallView w={w} title={live.phase === 'out' ? w.ringing : fill(live.kind === 'camera' ? w.watching : w.onCall, { name: live.name })} sub={live.phase === 'on' && pc !== 'connected' ? w.connecting : undefined} onEnd={end}>{live.kind === 'video' && live.phase === 'on' ? <video ref={vid} autoPlay playsInline /> : <div className="grid place-items-center bg-plum-700 text-white">{live.phase === 'on' && live.kind === 'voice' ? <Wave color="#fffdf8" /> : live.kind === 'camera' ? <Eye weight="fill" style={{ fontSize: '24cqw' }} /> : <Phone weight="fill" style={{ fontSize: '24cqw' }} />}<video ref={vid} autoPlay playsInline className="hidden" /></div>}</CallView>
  if (view?.k === 'done') return <div role="status"><DoneView title={view.title} sub={view.sub} /></div>
  if (view?.k === 'numbers') return <div className="rs-in" role="alert"><p className="font-bold" style={{ fontSize: '6cqw' }}>{w.helpOffline}</p><Numbers s={s} note={w.helpNote} /><button type="button" className="!bg-clay font-bold !text-ink" style={{ fontSize: '5cqw', padding: '2cqw 7cqw', borderRadius: '99cqw', marginTop: '3cqw' }} onClick={() => setView(null)}>{w.back}</button></div>
  if (view?.k === 'help') return <AskView danger text={w.helpAsk} yes={w.yes} no={w.no} note={w.helpNote} onYes={help} onNo={() => setView(null)} />
  if (view?.k === 'consent') return <AskView text={fill(w.consent[view.kind], { name: view.from })} yes={w.allow} no={w.deny} note={w.changeAny} onYes={() => consent(view.kind, true)} onNo={() => consent(view.kind, false)} />
  if (med) return <div role="alert"><MedView w={w} name={med.name} dose={med.dosage} how={w[med.instruction as 'any_time']} at={clock(med.time_of_day, loc)} onTaken={() => answer('taken')} onLater={() => answer('snooze')} /></div>
  if (m) return <div role="alert"><MessageView w={w} from={fill(w.message, { name: m.sender_name })} body={m.body} playing={playing === m.id} onListen={() => play(m)} onOk={() => heard(m)} onReply={r => heard(m, r)} /></div>
  if (view?.k === 'battery' && bat) return <BatteryView w={w} pct={bat.pct} charging={bat.chg} />
  if (view?.k === 'privacy') return <div className="rs-in" style={{ gap: '2cqw' }}><b style={{ fontSize: '7cqw' }}>{w.privacy}</b>{(['location', 'camera', 'activity'] as const).map(k => { const on = s.elder[k + '_consent']; return <button key={k} type="button" role="switch" aria-checked={on} onClick={() => consent(k, !on)} className="!flex items-center !justify-between font-bold" style={{ width: '66cqw', fontSize: '5.4cqw', padding: '2.4cqw 5cqw', borderRadius: '99cqw', background: on ? '#0f5650' : '#e4d9de', color: on ? '#fffdf8' : '#2b1a25' }}><span>{{ location: w.loc, camera: w.cam, activity: w.act }[k]}</span><span>{on ? w.on : w.off}</span></button> })}<button type="button" className="font-bold !text-ink underline" style={{ fontSize: '5cqw', padding: '2cqw 6cqw' }} onClick={() => setView(null)}>{w.back}</button></div>
  return <HomeView w={w} greet={`${hello}, ${name}`} clock={clock(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(now), loc).replace(/\s*[^\d:]+$/, '').trim()} date={day(now, loc)} next={next ? { name: next.name, at: clock(next.time_of_day, loc) } : null} battery={bat?.pct} charging={bat?.chg} offline={link === 'offline'} onCall={() => dial('video')} onTalk={() => dial('voice')} onHelp={() => setView({ k: 'help' })}><button type="button" aria-label={w.privacy} className="!text-ink-2" style={{ width: '10cqw', height: '10cqw', fontSize: '6cqw', marginTop: '-2cqw' }} onClick={() => setView({ k: 'privacy' })}><ShieldCheck /></button></HomeView>
}
const Numbers = ({ s, note }: { s: any; note: string }) => <div style={{ fontSize: '5.4cqw', marginTop: '2cqw' }}>{s.contacts.slice(0, 2).map((c: any) => <p key={c.id}><b>{c.name}</b> <a href={`tel:${c.phone}`} className="tabular-nums underline">{c.phone.replace(/^\+91(\d{5})/, '$1 ')}</a></p>)}<p className="font-bold text-coral">{note}</p></div>
