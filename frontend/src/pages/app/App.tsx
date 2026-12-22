import { useQuery } from '@tanstack/react-query'
import { Bell, Broadcast, CaretDown, ChatCircleText, CloudSlash, DotsThree, GearSix, HouseLine, Lightbulb, MapPin, PersonSimpleWalk, Pill, Robot, SignOut, Translate, VideoCamera, X } from '@/components/icons'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Logo, Symbol } from '@/components/Logo'
import { api, ApiError, queryClient } from '@/lib/api'
import { setLang, type Lang } from '@/lib/i18n'
import { Realtime, useLink } from '@/lib/realtime'
import { chime, unlockAudio, urgent } from '@/lib/sound'
import { explain, useLang, useWords } from '@/lib/words'
import { cx } from '@/lib/util'
import { CallScreen, useCall } from './Call'
import { C, refresh } from './ctx'
import First from './First'
import Today from './Today'

const L = { alerts: lazy(() => import('./Alerts')), medicine: lazy(() => import('./Medicine')), messages: lazy(() => import('./Messages')), robot: lazy(() => import('./RobotHub')), camera: lazy(() => import('./Camera')), activity: lazy(() => import('./Activity')), location: lazy(() => import('./Location')), devices: lazy(() => import('./Devices')), home: lazy(() => import('./SmartHome')), translate: lazy(() => import('./Translation')), settings: lazy(() => import('./Settings')) }
const NAV = [['today', HouseLine], ['medicine', Pill], ['messages', ChatCircleText], ['robot', Robot], ['alerts', Bell], ['camera', VideoCamera], ['activity', PersonSimpleWalk], ['location', MapPin], ['devices', Broadcast], ['home', Lightbulb], ['translate', Translate], ['settings', GearSix]] as const
// the pages are small, so they are fetched once the first one stands and every later click is instant
const rest = () => { [import('./Alerts'), import('./Medicine'), import('./Messages'), import('./RobotHub'), import('./Camera'), import('./Activity'), import('./Location'), import('./Devices'), import('./SmartHome'), import('./Translation'), import('./Settings')].forEach(p => p.catch(() => {})) }
const to = (k: string) => (k === 'today' ? '/app' : `/app/${k}`)

export default function App() {
  const w = useWords(), loc = useLocation(), lang = useLang(), me = useQuery({ queryKey: ['me'], queryFn: () => api('/auth/me'), retry: (n, e) => (e as ApiError).status !== 401 && n < 2 }), once = useRef(false)
  useEffect(() => { const p = me.data?.preferences; if (!p) return; document.documentElement.classList.toggle('large-text', p.large_text); document.documentElement.classList.toggle('calm', p.reduce_motion); if (!once.current) { once.current = true; if (p.language !== lang) setLang(p.language as Lang) } return () => { document.documentElement.classList.remove('large-text', 'calm') } }, [me.data]) // eslint-disable-line
  if (me.isError) return (me.error as ApiError).status === 401 ? <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace /> : <div className="wrap grid min-h-dvh place-content-center gap-5 text-center"><p role="alert">{explain(me.error)}</p><button type="button" className="btn btn-solid mx-auto" onClick={() => me.refetch()}>{w.c.retry}</button></div>
  return me.data ? <Shell me={me.data} /> : <p role="status" className="grid min-h-dvh place-items-center">{w.c.loading}</p>
}

type Toast = { id: number; m: string; bad?: boolean; to?: string }
function Shell({ me }: { me: any }) {
  const w = useWords(), a = w.app, nav = useNavigate(), { pathname } = useLocation(), elders = useQuery<any[]>({ queryKey: ['elders'], queryFn: () => api('/elders') }), [pick, setPick] = useState(() => localStorage.getItem('mitram.elder')), [rt, setRt] = useState<Realtime | null>(null), [toasts, setToasts] = useState<Toast[]>([]), [more, setMore] = useState(false), prefs = useRef(me.preferences), words = useRef(a), link = useLink(rt), sheet = useRef<HTMLDialogElement>(null)
  prefs.current = me.preferences; words.current = a
  const push = useCallback((t: Omit<Toast, 'id'>) => { const id = Date.now() + Math.random(); setToasts(x => [...x.slice(-2), { ...t, id }]); setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), t.to ? 12_000 : 5500) }, []), say = useCallback((m: string, bad?: boolean) => push({ m, bad }), [push])
  const list = elders.data ?? [], elder = list.find(e => e.id === pick) ?? list[0], call = useCall(rt, me, list, say)

  useEffect(() => { const t = setTimeout(rest, 1500); return () => clearTimeout(t) }, [])
  useEffect(() => { const r = new Realtime(); setRt(r); addEventListener('pointerdown', unlockAudio, { once: true }); return () => { r.close(); setRt(null) } }, [])
  useEffect(() => {
    if (!rt) return; const wait = new Map<string, ReturnType<typeof setTimeout>>()
    const later = (id: string) => { clearTimeout(wait.get(id)); wait.set(id, setTimeout(() => refresh(id), 250)) }
    const off = [
      rt.on('*', (m, id) => { if (m.event === 'ready') { queryClient.invalidateQueries({ queryKey: ['e'] }); queryClient.invalidateQueries({ queryKey: ['elders'] }) } else if (id && m.event !== 'call.signal') { later(id); if (m.event === 'elder.updated') queryClient.invalidateQueries({ queryKey: ['elders'] }) } }),
      rt.on('access.changed', () => queryClient.invalidateQueries({ queryKey: ['elders'] })),
      rt.on('denied', () => queryClient.invalidateQueries({ queryKey: ['me'] })),
      rt.on('alert.created', d => { const p = prefs.current, k = { sos: 'notify_emergency', fall: 'notify_emergency', medicine: 'notify_medicine', inactivity: 'notify_activity', unusual: 'notify_activity' }[d.kind as string] ?? 'notify_device'; if (!p[k]) return; const al = words.current; push({ m: `${d.source === 'simulated' ? al.src.simulated + ': ' : ''}${al.al.kind[d.kind as keyof typeof al.al.kind]}`, bad: d.severity === 'critical', to: '/app/alerts' }); if (d.severity === 'critical') urgent(); else chime() }),
      rt.on('message.created', d => { if (d.sender === 'elder') { push({ m: `${d.sender_name}: ${d.body}`, to: '/app/messages' }); chime() } }),
    ]
    return () => { off.forEach(f => f()); wait.forEach(clearTimeout) }
  }, [rt, push])
  useEffect(() => { if (elder) localStorage.setItem('mitram.elder', elder.id) }, [elder])
  useEffect(() => { setMore(false); window.scrollTo(0, 0); const k = (pathname.split('/')[2] || 'today') as keyof typeof a.nav; document.title = `${a.nav[k] ?? 'Care Connect'} | MITRAM Care Connect` }, [pathname, a])
  useEffect(() => { if (more) sheet.current?.showModal(); else if (sheet.current?.open) sheet.current.close() }, [more])
  const out = async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); queryClient.clear(); localStorage.removeItem('mitram.elder'); nav('/', { replace: true }) }
  const open = useQuery({ queryKey: ['e', elder?.id, '/alerts?state=open'], queryFn: () => api<any[]>(`/elders/${elder.id}/alerts?state=open`), enabled: !!elder }).data?.length ?? 0

  if (elders.isError) return <div className="wrap py-24" role="alert">{explain(elders.error)} <button type="button" className="link" onClick={() => elders.refetch()}>{w.c.retry}</button></div>
  if (!elders.data || !rt) return <p role="status" className="grid min-h-dvh place-items-center">{w.c.loading}</p>
  const Item = ({ k, I, big }: { k: (typeof NAV)[number][0]; I: typeof Pill; big?: boolean }) => <NavLink to={to(k)} end={k === 'today'} className={({ isActive }) => cx('relative flex min-h-11 items-center gap-3 rounded-[10px] px-3 font-semibold transition-colors duration-200', big && 'min-h-13 text-[1.1rem]', isActive ? 'bg-plum-700 text-white' : 'hover:bg-plum-100')}><I size={23} weight="regular" aria-hidden />{a.nav[k]}{k === 'alerts' && open > 0 && <span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-coral px-1.5 text-[.8rem] text-white">{open}</span>}</NavLink>
  const name = elder ? elder.preferred_name || elder.full_name : ''
  return (
    <C.Provider value={{ me, elder, elders: list, rt, can: elder?.my_role !== 'viewer', owner: elder?.my_role === 'owner', name, say, call: k => call.start(elder.id, k), inCall: !!call.live, pick: setPick }}>
      <a href="#app-main" className="btn btn-solid fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">{w.nav.skip}</a>
      <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
        <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-ink/15 bg-white px-4 py-5 lg:flex"><Link to="/" aria-label={a.website} className="mb-6 px-3"><Logo /></Link>{elder && <nav className="space-y-0.5" aria-label={w.nav.menu}>{NAV.map(([k, I]) => <Item key={k} k={k} I={I} />)}</nav>}<button type="button" onClick={out} className="mt-auto flex min-h-11 items-center gap-3 px-3 pt-4 text-left font-semibold hover:underline"><SignOut size={22} aria-hidden />{a.signout}</button></aside>
        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-20 flex min-h-16 items-center gap-3 border-b border-ink/15 bg-ivory px-4 sm:px-7">
            <Link to="/" aria-label={a.website} className="lg:hidden"><Symbol className="h-8 w-auto" /></Link>
            {elder && (list.length > 1 ? <label className="relative flex items-center"><span className="sr-only">{a.choose}</span><select value={elder.id} onChange={e => setPick(e.target.value)} className="min-h-11 max-w-[13rem] appearance-none bg-transparent pr-7 text-[1.1rem] font-bold">{list.map(e => <option key={e.id} value={e.id}>{e.preferred_name || e.full_name}</option>)}</select><CaretDown className="pointer-events-none absolute right-1" aria-hidden /></label> : <span className="truncate text-[1.1rem] font-bold">{name}</span>)}
            <span role="status" className={cx('ml-auto flex items-center gap-2 text-[.9rem]', link !== 'online' && 'font-semibold text-coral')}>{link === 'online' ? <span className="h-2.5 w-2.5 rounded-full bg-peacock-500" aria-hidden /> : <CloudSlash size={20} aria-hidden />}<span className={link === 'online' ? 'hidden sm:inline' : ''}>{a.link[link]}</span></span>
            {!elder && <button type="button" className="btn btn-soft btn-sm" onClick={out}>{a.signout}</button>}
          </header>
          {elder?.is_demo && <aside aria-label={a.src.simulated} className="bg-amber-100 px-4 py-2 text-[.9rem] font-medium sm:px-7">{a.demoBar}</aside>}
          <main id="app-main" tabIndex={-1} className="w-full max-w-[78rem] flex-1 px-4 pb-32 pt-7 outline-none sm:px-7 lg:pb-16">
            {!elder ? <First /> : <Suspense fallback={<p role="status" className="py-8">{w.c.loading}</p>}><div key={elder.id + pathname} className="step-in"><Routes><Route index element={<Today />} />{Object.entries(L).map(([k, P]) => <Route key={k} path={k} element={<P />} />)}<Route path="new" element={<First />} /><Route path="*" element={<Navigate to="/app" replace />} /></Routes></div></Suspense>}
          </main>
        </div>
      </div>
      {elder && <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink/20 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label={w.nav.menu}>{NAV.slice(0, 4).map(([k, I]) => <NavLink key={k} to={to(k)} end={k === 'today'} className={({ isActive }) => cx('relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-[.8rem] font-semibold', isActive ? 'text-plum-700 before:absolute before:inset-x-3 before:top-0 before:h-1 before:bg-plum-700' : 'text-ink-2')}><I size={25} aria-hidden />{a.nav[k]}</NavLink>)}<button type="button" aria-expanded={more} onClick={() => setMore(true)} className="relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-[.8rem] font-semibold text-ink-2"><DotsThree size={25} weight="bold" aria-hidden />{a.nav.more}{open > 0 && <span className="absolute right-[26%] top-2 h-3 w-3 rounded-full bg-coral"><span className="sr-only">{open}</span></span>}</button></nav>}
      <dialog ref={sheet} onClose={() => setMore(false)} onClick={e => e.target === sheet.current && setMore(false)} aria-label={a.nav.more} className="mx-auto mb-0 mt-auto w-full max-w-lg rounded-t-2xl bg-ivory p-4 pb-8 text-ink backdrop:bg-ink/45"><div className="mb-2 flex justify-end"><button type="button" onClick={() => setMore(false)} aria-label={w.nav.close} className="grid h-11 w-11 place-items-center"><X size={24} /></button></div><nav>{NAV.slice(4).map(([k, I]) => <Item key={k} k={k} I={I} big />)}</nav><button type="button" onClick={out} className="mt-2 flex min-h-13 w-full items-center gap-3 border-t border-ink/20 px-3 text-left font-semibold"><SignOut size={23} aria-hidden />{a.signout}</button></dialog>
      <div className="fixed inset-x-4 top-20 z-50 ml-auto grid max-w-md gap-2" role="status" aria-live="assertive">{toasts.map(t => <div key={t.id} className={cx('flex items-start justify-between gap-4 rounded-xl px-4 py-3 font-semibold text-white shadow-lg', t.bad ? 'bg-coral' : 'bg-plum-900')} style={{ animation: 'drop .35s var(--ease-calm)' }}>{t.to ? <Link to={t.to} className="underline underline-offset-4" onClick={() => setToasts(x => x.filter(y => y !== t))}>{t.m}</Link> : t.m}<button type="button" aria-label={w.nav.close} onClick={() => setToasts(x => x.filter(y => y !== t))} className="-m-2 p-2"><X size={18} weight="bold" /></button></div>)}</div>
      {call.live && <CallScreen key={call.live.elderId} c={call} name={(e => e?.preferred_name || e?.full_name || '')(list.find(e => e.id === call.live!.elderId))} demo={list.find(e => e.id === call.live!.elderId)?.is_demo} />}
    </C.Provider>
  )
}
