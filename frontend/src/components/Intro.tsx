import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { ARCH_A, ARCH_B, CORAL, GOLD, LETTERS, Logo, PLUM } from '@/components/Logo'
import { FILM } from '@/content/intro'
import { useWords } from '@/lib/words'
import { lowData, useCalm } from '@/lib/util'

/* The opening. A gold ball rolls in, finds two arches and settles between them; the name follows, and the logo flies to its place in the header.
   It shows once per browser session, only when someone opens the home page. Skip, Escape or scrolling ends it at once. */
const SEEN = 'mitram_intro=1'
export const LOGO_W = 1579, LOGO_H = 290
let on = location.pathname === '/' && !location.hash && !document.cookie.includes(SEEN)
const subs = new Set<() => void>()
/** true until the opening starts to hand over to the page */
export const useIntro = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => on)
export type Box = { x: number; y: number; w: number; h: number }
const Film = FILM ? lazy(() => import('./IntroFilm')) : null

export default function Intro() {
  const [open, setOpen] = useState(on)
  return open ? <Opening onDone={() => setOpen(false)} /> : null
}

function Opening({ onDone }: { onDone: () => void }) {
  const w = useWords(), calm = useCalm(), [film, setFilm] = useState(() => !!Film && !calm && !lowData()), dlg = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null), cover = useRef<HTMLDivElement>(null), fly = useRef<HTMLDivElement>(null), line = useRef<HTMLParagraphElement>(null), skip = useRef<HTMLButtonElement>(null), ended = useRef(false), done = useRef(onDone)
  done.current = onDone

  const leave = async (from: Box | null) => {
    if (ended.current) return; ended.current = true; on = false; subs.forEach(f => f())
    const d = dlg.current!, f = fly.current!, home = document.querySelector<SVGElement>('#site-logo svg'); skip.current!.style.visibility = 'hidden'
    const run = (e: Element, k: Keyframe[], o: KeyframeAnimationOptions) => e.animate(k, { fill: 'both', ...o }).finished
    try {
      if (from && home && !calm) {
        const t = home.getBoundingClientRect(), s = from.w / t.width
        // laid out at the large size and scaled down, so the flight never has to redraw the logo
        Object.assign(f.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${from.w}px`, transformOrigin: '0 0', translate: 'none', willChange: 'transform' }); home.style.visibility = 'hidden'
        if (line.current) run(line.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 })
        if (film) { run(cover.current!, [{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); run(f, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }) }
        run(stage.current!, [{ opacity: 1 }, { opacity: 0 }], { duration: 620, delay: 260, easing: 'ease-in-out' })
        await run(f, [{ transform: 'none' }, { transform: `translate(${t.x - from.x}px, ${t.y - from.y}px) scale(${1 / s})` }], { duration: 900, delay: 120, easing: 'cubic-bezier(.65, 0, .2, 1)' })
      } else await run(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 })
    } catch { /* animations are optional */ }
    if (home) home.style.visibility = ''
    d.close(); done.current()
  }
  const out = useRef(leave); out.current = leave

  useEffect(() => {
    const d = dlg.current!; if (!d.open) d.showModal(); d.focus(); document.cookie = `${SEEN}; path=/; SameSite=Lax`
    const go = () => out.current(null), o = { passive: true }; d.addEventListener('wheel', go, o); d.addEventListener('touchmove', go, o) // someone who scrolls wants the page
    return () => { d.removeEventListener('wheel', go); d.removeEventListener('touchmove', go) }
  }, [])
  // the drawn opening is over when its own movements are over; a timer stands by in case the browser cannot say
  useEffect(() => {
    if (film) return; let alive = true
    const end = () => { if (!alive) return; alive = false; const r = fly.current!.querySelector('svg')!.getBoundingClientRect(); out.current({ x: r.x, y: r.y, w: r.width, h: r.height }) }, late = setTimeout(end, calm ? 1300 : 6000)
    if (!calm) Promise.allSettled(fly.current!.getAnimations({ subtree: true }).map(a => a.finished)).then(() => setTimeout(end, 350))
    return () => { alive = false; clearTimeout(late) }
  }, [film, calm])

  return (
    <dialog ref={dlg} tabIndex={-1} aria-label="MITRAM" onCancel={e => { e.preventDefault(); leave(null) }} className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 outline-none backdrop:bg-transparent">
      <div ref={stage} className="intro-set absolute inset-0">{film && Film && <Suspense fallback={null}><Film onEnd={leave} onFail={() => setFilm(false)} /></Suspense>}<div ref={cover} className="intro-set absolute inset-0 opacity-0" /></div>
      <div ref={fly} className="absolute left-1/2 top-[46%] w-[min(82vw,46rem)] -translate-x-1/2 -translate-y-1/2" style={{ opacity: film ? 0 : 1 }}>{film || calm ? <Logo className="!h-auto w-full" /> : <Drawn />}
        {!film && <p ref={line} lang="hi-Latn" className="intro-line absolute inset-x-0 top-[128%] text-center text-[clamp(1.05rem,2.4vw,1.6rem)] font-semibold tracking-tight text-plum-700">Apno Ka Saath, Har Pal.</p>}</div>
      <button ref={skip} type="button" onClick={() => leave(null)} className="btn absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-5 border-[1.5px] border-plum-700 bg-white text-plum-700 hover:bg-plum-700 hover:text-white sm:right-8">{w.nav.skipIntro}</button>
    </dialog>
  )
}
/** The logo in parts. Timings are in index.css under "the opening" */
const Drawn = () => (
  <svg viewBox={`168 369 ${LOGO_W} ${LOGO_H}`} className="intro-logo block h-auto w-full overflow-visible" aria-hidden>
    <g className="io-symbol">
      <ellipse className="io-shade" cx="386" cy="664" rx="235" ry="9" fill={PLUM} />
      <g className="io-dip"><path className="io-b" fill={PLUM} d={ARCH_B} /><path className="io-a" fill={CORAL} d={ARCH_A} /></g>
      <g className="io-x"><g className="io-y"><circle cx="386.2" cy="413.7" r="42.6" fill={GOLD} /></g></g>
    </g>
    {LETTERS.map((d, i) => <path key={i} className="io-letter" style={{ '--i': i } as CSSProperties} fill={PLUM} d={d} />)}
    <circle className="io-dot" cx="963.2" cy="440" r="26.1" fill={GOLD} />
  </svg>
)
