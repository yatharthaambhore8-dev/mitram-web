import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Headline, Swap } from '@/components/Motion'
import { AskView, RobotFrame } from '@/components/Robot'
import { PageHead, usePage } from '@/components/Site'
import { fill, robotWords } from '@/locales/robot'
import { useLang, useWords } from '@/lib/words'
import { cx } from '@/lib/util'

const SHOTS = ['today', 'medicine', 'messages', 'alerts', 'robot']
export default function Care() {
  const w = useWords(), c = w.care, l = useLang(), r = robotWords[l] ?? robotWords.en, [ans, setAns] = useState<boolean | null>(null); usePage(w.nav.care)
  return (
    <>
      <div className="wrap grid items-end gap-10 pt-32 md:pt-40 lg:grid-cols-[1.1fr_1fr]"><div className="pb-12 lg:pb-24"><Headline as="h1" now text={c.title} className="display-1" /><p className="lead mt-6 max-w-[50ch]">{c.lead}</p><div className="mt-8 flex flex-wrap gap-3"><Link to="/register" className="btn btn-solid">{c.ctaA}</Link><Link to="/login" className="btn btn-line">{c.ctaB}</Link></div></div>
        <div className="relative h-[26rem] self-end overflow-hidden md:h-[36rem]"><img src="/media/desk.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[35%_50%]" /><Shot k="today" className="absolute left-1/2 top-12 w-[min(17rem,70%)] -translate-x-1/2" /></div></div>
      <Walk />
      <section className="dado zari"><div className="wrap grid gap-12 py-20 md:py-28 lg:grid-cols-[1fr_1.3fr]"><div><Headline text={c.famT} className="display-2" /><p className="mt-5 text-[1.1rem]">{c.famD}</p></div><dl>{c.fam.map(f => <div key={f.r} className="grid gap-1 border-b border-ink/30 py-5 sm:grid-cols-[11rem_1fr]"><dt className="text-[1.3rem] font-bold">{f.r}</dt><dd className="self-center">{f.d}</dd></div>)}</dl></div></section>
      <section className="wrap grid items-center gap-12 py-24 md:py-32 lg:grid-cols-2 lg:gap-20">
        <RobotFrame className="mx-auto w-full max-w-[30rem]"><Swap id={String(ans)}>{ans === null ? <AskView text={fill(r.consent.location, { name: l === 'en' ? 'Priya' : 'प्रिया' })} yes={r.allow} no={r.deny} note={r.changeAny} onYes={() => setAns(true)} onNo={() => setAns(false)} /> : <AskView text={`${r.loc}: ${ans ? r.on : r.off}`} yes={ans ? r.off : r.on} no={r.back} note={r.changeAny} onYes={() => setAns(!ans)} onNo={() => setAns(null)} />}</Swap></RobotFrame>
        <div><Headline text={c.consT} className="display-2" /><p className="lead mt-5">{c.cons}</p></div></section>
      <section className="wrap flex flex-wrap items-center justify-between gap-6 border-t border-ink/25 py-14"><h2 className="text-[clamp(1.5rem,2.6vw,2.2rem)]">{c.ctaT}</h2><div className="flex flex-wrap gap-3"><Link to="/register" className="btn btn-solid">{c.ctaA}</Link><Link to="/login" className="btn btn-line">{c.ctaB}</Link></div></section>
    </>
  )
}
const Shot = ({ k, className }: { k: string; className?: string }) => <div className={cx('overflow-hidden rounded-[1.9rem] border-[9px] border-ink bg-ink shadow-[0_1.6rem_3rem_-1.2rem_rgb(43_26_37/.5)]', className)}><img src={`/media/app/${k}.webp`} width={390} height={800} alt="" decoding="async" className="block h-full w-full rounded-[1.3rem] object-cover object-top" /></div>
export function Walk() {
  const c = useWords().care, ref = useRef<HTMLDivElement>(null), [i, set] = useState(0)
  // the chapter that crosses a line at 62% of the window is the current one
  useEffect(() => { const li = [...ref.current!.querySelectorAll('li')], o = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && set(li.indexOf(e.target as HTMLLIElement))), { rootMargin: '-62% 0px -37% 0px' }); li.forEach(x => o.observe(x)); return () => o.disconnect() }, [])
  return (
    <section id="walk" ref={ref} className="bg-white"><div className="wrap py-20 md:py-28"><Headline text={c.walkT} className="display-2" /><p className="mt-4 text-ink-2">{c.walkNote}</p>
      <div className="mt-10 lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-20"><ul className="lg:py-[16vh]">{c.walk.map((x, n) => <li key={n} className="grid gap-6 py-8 lg:block lg:min-h-[52vh] lg:py-0"><div className={cx('transition-opacity duration-500', n !== i && 'lg:opacity-[.84]')}><h3 className="text-[clamp(1.7rem,3.2vw,2.9rem)]">{x.t}</h3><p className="mt-3 max-w-[38ch] text-[1.1rem] text-ink-2">{x.d}</p></div><Shot k={SHOTS[n]} className="mx-auto w-[min(17rem,78%)] lg:hidden" /></li>)}</ul>
        <div className="hidden lg:block"><div className="sticky top-[12vh] mx-auto aspect-[390/800] h-[78vh] max-h-[46rem]">{SHOTS.map((k, n) => <Shot key={k} k={k} className={cx('!absolute inset-0 transition-[opacity,transform] duration-700 ease-calm', n === i ? 'opacity-100' : 'opacity-0', n > i && 'translate-y-8')} />)}</div></div></div></div></section>
  )
}
