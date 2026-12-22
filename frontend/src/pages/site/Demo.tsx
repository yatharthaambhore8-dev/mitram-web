import { ArrowRight, ArrowsOut, Pause, Play } from '@/components/icons'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Headline } from '@/components/Motion'
import { Explorer } from '@/components/Robot3DLazy'
import { PageHead, usePage } from '@/components/Site'
import { useWords } from '@/lib/words'

const mmss = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`
function Player({ src, poster, title, className }: { src: string; poster: string; title: string; className?: string }) {
  const w = useWords().c, v = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null), [on, setOn] = useState(false), [t, setT] = useState(0), [d, setD] = useState(0)
  const toggle = () => { const x = v.current!; if (x.paused) x.play(); else x.pause() }
  return (
    <figure className={className}><div ref={box} className="flex flex-col bg-ink text-white">
      <button type="button" onClick={toggle} aria-label={`${on ? w.pause : w.play}: ${title}`} className="relative min-h-0 flex-1"><video ref={v} src={src} poster={poster} preload="none" playsInline muted className="h-[min(60svh,34rem)] w-full object-contain" onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={e => setT(e.currentTarget.currentTime)} onLoadedMetadata={e => setD(e.currentTarget.duration)} />{!on && <span className="absolute left-1/2 top-1/2 grid h-18 w-18 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ivory text-ink"><Play weight="fill" size={30} /></span>}</button>
      <div className="flex items-center gap-2 px-2"><button type="button" onClick={toggle} aria-label={on ? w.pause : w.play} className="grid h-12 w-12 place-items-center">{on ? <Pause weight="fill" size={22} /> : <Play weight="fill" size={22} />}</button>
        <input type="range" min={0} max={d || 1} step={0.05} value={t} aria-label={w.seek} aria-valuetext={mmss(t)} onChange={e => { const n = +e.target.value; if (v.current) v.current.currentTime = n; setT(n) }} className="h-11 min-w-0 flex-1 accent-gold" />
        <span className="text-[.9rem] tabular-nums">{mmss(t)}{d > 0 && ` / ${mmss(d)}`}</span><button type="button" onClick={() => box.current?.requestFullscreen?.()} aria-label={w.full} className="grid h-12 w-12 place-items-center"><ArrowsOut size={22} /></button></div>
    </div><figcaption className="mt-3 font-semibold">{title}</figcaption></figure>
  )
}
export default function Demo() {
  const w = useWords(), d = w.demo; usePage(w.nav.demo)
  return (
    <>
      <PageHead title={d.title} lead={d.lead} />
      <section className="wrap pb-24"><div className="grid gap-3 md:grid-cols-2 md:items-end"><Headline text={d.vidT} className="display-2" /><p className="lead">{d.vidD}</p></div><div className="mt-10 grid gap-8 md:grid-cols-[1fr_2fr]"><Player src="/media/design-closeup.mp4" poster="/media/design-closeup.webp" title={d.vids[0]} /><Player src="/media/design-orbit.mp4" poster="/media/design-orbit.webp" title={d.vids[1]} /></div></section>
      <section><div className="wrap grid gap-4 pb-10 md:grid-cols-2 md:items-end"><Headline text={w.robot.exploreT} className="display-2" /><p className="lead">{w.robot.exploreD}</p></div><Explorer /></section>
      <section className="wrap grid gap-12 py-24 md:py-32 lg:grid-cols-[1fr_1.2fr]"><div><Headline text={d.liveT} className="display-2" /><div className="mt-8 flex flex-wrap gap-3"><Link to="/login" className="btn btn-solid">{d.openApp}</Link><a href="/device" target="_blank" rel="noopener" className="btn btn-line">{d.openRobot}</a></div></div><ol>{d.live.map((x, i) => <li key={i} className="grid grid-cols-[3rem_1fr] border-b border-ink/20 py-5 text-[1.12rem]"><span className="font-bold text-peacock-700">{i + 1}</span>{x}</li>)}</ol></section>
      <section className="dado zari"><div className="wrap py-20 md:py-28"><Headline text={d.useT} className="display-2" /><div className="mt-10 grid gap-10 md:grid-cols-3">{d.use.map(u => <article key={u.t} className="border-t-[3px] border-gold pt-4"><h3 className="text-[1.35rem]">{u.t}</h3><p className="mt-2">{u.d}</p></article>)}</div><p className="mt-10 text-[.92rem]">{d.useNote}</p></div></section>
      <section className="wrap py-20"><h2 className="text-[1.5rem]">{d.more}</h2><ul className="mt-3">{([['/robot', d.exploded], ['/care-connect#walk', d.walk], ['/how-it-works', d.fn], ['/technology', d.arch]] as const).map(([to, t]) => <li key={to}><Link to={to} viewTransition className="group flex items-center justify-between border-b border-ink/25 py-5 text-[clamp(1.3rem,2.4vw,2rem)] font-medium tracking-tight hover:text-peacock-700">{t}<ArrowRight className="transition-transform group-hover:translate-x-1" /></Link></li>)}</ul></section>
    </>
  )
}
