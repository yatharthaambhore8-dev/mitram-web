import { List, X } from '@/components/icons'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import Intro from '@/components/Intro'
import { Logo } from '@/components/Logo'
import { Headline } from '@/components/Motion'
import { LANGS, PLANNED, setLang, type Lang } from '@/lib/i18n'
import { warm } from '@/lib/pages'
import { useLang, useWords } from '@/lib/words'
import { cx } from '@/lib/util'

export function LangSelect({ className, onPick }: { className?: string; onPick?: (l: Lang) => void }) {
  const w = useWords(), l = useLang()
  return (
    <select aria-label={w.nav.language} value={l} onChange={e => { const v = e.target.value as Lang; setLang(v).then(() => onPick?.(v)) }} className={cx('min-h-11 cursor-pointer rounded-[10px] border-[1.5px] border-ink/30 bg-transparent px-2.5 font-semibold', className)}>
      {Object.entries(LANGS).map(([k, n]) => <option key={k} value={k} lang={k}>{n}</option>)}
      <optgroup label={w.nav.planned}>{PLANNED.map(n => <option key={n} disabled>{n}</option>)}</optgroup>
    </select>
  )
}
const LINKS = ['about', 'robot', 'care', 'how', 'tech', 'demo', 'team'] as const
export const PATH = { home: '/', about: '/about', robot: '/robot', care: '/care-connect', how: '/how-it-works', tech: '/technology', demo: '/demonstration', team: '/team', login: '/login', app: '/app' }

export function usePage(title: string) { useEffect(() => { document.title = title === 'MITRAM' ? 'MITRAM: Apno Ka Saath, Har Pal' : `${title} | MITRAM` }, [title]) }

// Back and reload return to the same spot; a page that is opened afresh starts at the top. (By itself the router keeps one spot for all freshly opened pages.)
const place = (l: { key: string; pathname: string }) => (l.key === 'default' ? l.pathname : l.key), SPOTS = 'mitram.scroll'
if ((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate') try { const m = JSON.parse(sessionStorage.getItem(SPOTS) ?? '{}'); delete m[location.pathname]; sessionStorage.setItem(SPOTS, JSON.stringify(m)) } catch { /* storage blocked */ }

export default function Site() {
  const w = useWords(), { pathname, hash } = useLocation(), [open, setOpen] = useState(false), [solid, setSolid] = useState(false), dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => { setOpen(false); if (hash) { const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 350); return () => clearTimeout(t) } }, [pathname, hash])
  useEffect(() => { const f = () => setSolid(scrollY > 30); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [])
  useEffect(() => { const d = dlg.current; if (open) d?.showModal(); else if (d?.open) d.close() }, [open])
  const item = ({ isActive }: { isActive: boolean }) => cx('group relative inline-flex min-h-11 items-center whitespace-nowrap transition-colors', !isActive && 'hover:text-peacock-700')
  return (
    <>
      <a href="#main" className="btn btn-solid fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">{w.nav.skip}</a>
      <header className={cx('site-header fixed inset-x-0 top-0 z-40 transition-colors duration-300', solid ? 'bg-ivory shadow-[0_1px_0_rgb(43_26_37/.12)]' : '')}>
        <div className="mx-auto flex min-h-18 w-[min(100%-2.5rem,92rem)] items-center gap-3 sm:gap-6">
          <Link id="site-logo" to="/" viewTransition aria-label={`MITRAM, ${w.nav.home}`} className="shrink-0"><Logo className="h-[1.5rem] xs:h-[1.9rem] sm:h-9" /></Link>
          <nav aria-label={w.nav.menu} className="ml-auto hidden items-center gap-5 text-[.93rem] font-semibold min-[84rem]:flex">{LINKS.map(k => <NavLink key={k} to={PATH[k]} viewTransition onPointerEnter={() => warm(PATH[k])} onFocus={() => warm(PATH[k])} className={item}>{({ isActive }) => <>{w.nav[k]}{isActive ? <span className="nav-mark absolute bottom-0.5 left-1/2 -ml-[5px] h-2.5 w-2.5 rounded-full bg-gold" /> : <span className="absolute inset-x-0 bottom-1.5 h-[2px] origin-left scale-x-0 bg-peacock-500 transition-transform duration-300 ease-calm group-hover:scale-x-100" />}</>}</NavLink>)}</nav>
          <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2.5 min-[84rem]:ml-0"><LangSelect className="min-w-0 text-[.93rem]" /><Link to="/login" viewTransition onPointerEnter={() => warm('/login')} className="btn btn-solid btn-sm !hidden whitespace-nowrap sm:!inline-flex">{w.nav.login}</Link>
            <button type="button" onClick={() => setOpen(true)} aria-label={w.nav.menu} aria-expanded={open} className="grid h-11 w-11 shrink-0 place-items-center min-[84rem]:hidden"><List size={28} /></button></div>
        </div>
      </header>
      <dialog ref={dlg} onClose={() => setOpen(false)} aria-label={w.nav.menu} className="m-0 h-dvh max-h-none w-screen max-w-none bg-ivory text-ink backdrop:bg-transparent">
        <div className="wrap flex min-h-full flex-col pb-8"><div className="flex min-h-18 items-center justify-between"><Logo /><button type="button" onClick={() => setOpen(false)} aria-label={w.nav.close} className="grid h-11 w-11 place-items-center"><X size={28} /></button></div>
          <nav className="mt-3 flex flex-col">{(['home', ...LINKS] as const).map(k => <NavLink key={k} end={k === 'home'} to={PATH[k]} viewTransition onClick={() => setOpen(false)} className={({ isActive }) => cx('border-b border-ink/15 py-3 text-[1.35rem] font-semibold', isActive && 'text-peacock-700')}>{w.nav[k]}</NavLink>)}</nav>
          <Link to="/login" className="btn btn-solid mt-7">{w.nav.login}</Link></div>
      </dialog>
      <main id="main" tabIndex={-1} className="outline-none"><Outlet /></main>
      <Footer />
      <ScrollRestoration getKey={place} storageKey={SPOTS} />
      <Intro />
    </>
  )
}
function Footer() {
  const w = useWords(), a = 'inline-flex min-h-9 items-center underline-offset-4 hover:text-peacock-700 hover:underline'
  return (
    <footer className="far zari bg-peacock-100">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div><Logo className="h-12 sm:h-14" /><p lang="hi-Latn" className="mt-7 text-[clamp(1.35rem,2vw,1.7rem)] font-semibold leading-tight tracking-tight">Apno Ka Saath, Har Pal.</p><p className="mt-2 max-w-[38ch] text-ink-2">{w.foot.line}</p></div>
        <nav aria-label={w.foot.site}><p className="mb-2 font-bold">{w.foot.site}</p><ul>{LINKS.map(k => <li key={k}><Link to={PATH[k]} viewTransition onPointerEnter={() => warm(PATH[k])} className={a}>{w.nav[k]}</Link></li>)}</ul></nav>
        <nav aria-label={w.foot.family}><p className="mb-2 font-bold">{w.foot.family}</p><ul><li><Link to="/login" className={a}>{w.nav.login}</Link></li><li><Link to="/register" className={a}>{w.auth.create}</Link></li><li><Link to="/device" className={a}>{w.foot.screen}</Link></li><li><Link to="/privacy" className={a}>{w.nav.privacy}</Link></li><li><a href="/api/docs" className={a}>{w.foot.api}</a></li></ul></nav>
      </div>
      <div className="wrap grid gap-3 border-t border-ink/20 py-7 text-[.93rem] text-ink-2 md:grid-cols-[1.5fr_2fr]"><p>{w.foot.inst}</p><p>{w.foot.safety}</p></div>
    </footer>
  )
}
export const PageHead = ({ title, lead, children }: { title: string; lead?: string; children?: React.ReactNode }) => <div className="wrap pb-12 pt-36 md:pb-16 md:pt-44"><Headline as="h1" now text={title} className="display-1 max-w-[17ch]" />{lead && <p className="lead mt-6 max-w-[56ch]">{lead}</p>}{children}</div>
