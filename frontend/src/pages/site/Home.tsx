import { ArrowRight, Pause, Play } from '@/components/icons'
import { useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Meeting } from '@/components/Logo'
import { Drift, Headline, Swap, useProgress } from '@/components/Motion'
import { PhCall, PhHome, PhNotice, Phone, PhRinging } from '@/components/Phone'
import { Priya } from '@/components/Portrait'
import { BatteryView, CallView, DoneView, Hall, HomeView, MedView, MessageView, RingView, RobotFrame } from '@/components/Robot'
import { useIntro } from '@/components/Intro'
import { usePage } from '@/components/Site'
import { fill, robotWords } from '@/locales/robot'
import { useLang, useWords } from '@/lib/words'
import { cx, lowData, useCalm, useWide } from '@/lib/util'

export default function Home() {
  usePage('MITRAM')
  const intro = useIntro()
  return <><Hero key={String(intro)} covered={intro} /><Story /><Problem /><Four /><Inside /><End /></>
}

function Hero({ covered }: { covered: boolean }) {
  const w = useWords().home, c = useWords().c, calm = useCalm(), wide = useWide('(min-width: 48rem)'), film = wide && !calm && !covered && !lowData(), v = useRef<HTMLVideoElement>(null), [on, setOn] = useState(true)
  return (
    <section className="hero relative min-h-[max(100svh,40rem)] overflow-hidden bg-[#bba593]">
      {film ? <video ref={v} className="hero-pic absolute inset-0 h-full w-full object-cover object-[72%_60%]" src="/media/hero.mp4" poster="/media/hero-start.webp" muted playsInline autoPlay onEnded={() => setOn(false)} aria-label="MITRAM" />
        : <picture><source media="(min-width: 48rem)" srcSet="/media/hero.webp" /><img src="/media/hero-portrait.webp" alt="MITRAM" fetchPriority="high" className="hero-pic absolute inset-x-0 top-0 h-[calc(100%-13rem)] w-full object-cover object-[50%_85%] md:h-full md:object-[72%_60%]" /></picture>}
      <div className="relative mx-auto w-[min(100%-2.5rem,92rem)] pt-28 md:pt-[clamp(7rem,16vh,11rem)]">
        <Headline as="h1" now delay={0.35} text={w.h1} className="max-w-[13ch] text-[clamp(2.3rem,4.5vw,4.9rem)] md:max-w-[17ch]" />
      </div>
      <div className="absolute bottom-0 left-0 right-0 bg-ivory px-5 pb-8 pt-6 md:right-auto md:w-[min(52%,37rem)] md:p-9 2xl:pl-[max(2.25rem,calc((100vw-92rem)/2))]" style={{ animation: 'sheet-up 1.1s .7s var(--ease-calm) both' }}>
        <p className="max-w-[46ch] text-[clamp(1.02rem,1.2vw,1.18rem)]">{w.sub}</p>
        <div className="mt-5 flex flex-wrap gap-3"><Link to="/robot" viewTransition className="btn btn-solid">{w.explore}</Link><Link to="/care-connect" viewTransition className="btn btn-line">{w.discover}</Link></div>
      </div>
      {film && <button type="button" className="absolute bottom-6 right-6 grid h-12 w-12 place-items-center rounded-full bg-ivory" aria-label={on ? c.pause : c.play} onClick={() => { const x = v.current!; if (x.paused || x.ended) { x.play(); setOn(true) } else { x.pause(); setOn(false) } }}>{on ? <Pause weight="fill" size={20} /> : <Play weight="fill" size={20} />}</button>}
    </section>
  )
}

// How much of the stage belongs to the mother's hall in each scene; the rest is the daughter's side.
// Both sides are laid out once at full size and only slid, so the change never recalculates the page.
const HALL = [0.77, 0.23, 0.23, 0.77, 0.5]
const SLIDE = 'transition-transform duration-[1100ms] ease-calm'
function Story() {
  const taken = useWords().how.phone.taken, w = useWords().home, c = useWords().c, r = robotWords.mr, ref = useRef<HTMLDivElement>(null), ball = useRef<HTMLSpanElement>(null), bar = useRef<HTMLSpanElement>(null), [i, set] = useState(0), s = w.story[i], f = HALL[i]
  useProgress(ref, p => { set(Math.min(4, Math.floor(p * 5))); ball.current!.style.transform = `translateX(${p * 100}%)`; bar.current!.style.transform = `scaleX(${p})` })
  const go = (n: number) => { const e = ref.current!; window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + (e.offsetHeight - innerHeight) * ((n + 0.4) / 5), behavior: 'smooth' }) }
  const x = (n: number) => ({ transform: `translateX(${n * 100}%)` })
  return (
    <section aria-labelledby="story">
      <div className="wrap grid gap-6 py-20 md:grid-cols-[1.1fr_1fr] md:items-end md:py-28"><div id="story"><Headline text={w.storyTitle} className="display-2" /></div><p className="lead">{w.storyLead}</p></div>
      <div ref={ref} className="far relative h-[480svh]">
        <div className="sticky top-0 flex h-svh flex-col overflow-hidden pt-18 lg:flex-row-reverse">
          <div className="@container relative min-h-0 flex-[1.15] overflow-hidden lg:flex-[2]" aria-hidden>
            <div className={cx('absolute inset-0', SLIDE)} style={x((f - 1) / 2)}><Hall evening={i > 1} className="h-full">
              <Swap id={i}><div lang="mr" className="h-full">
                {i === 0 && <MedView w={r} name="Amlodipine" dose="5 mg" how={r.after_food} at="8:30" press />}
                {i === 1 && <DoneView title={r.well} sub={r.told} />}
                {i === 2 && <HomeView w={r} greet={`${r.evening}, कमलाजी`} clock="6:10" next={{ name: 'Metformin', at: '8:30' }} />}
                {i === 3 && <RingView w={r} title={fill(r.calling, { name: 'प्रिया' })} face={<Priya className="h-full w-full" />} press />}
                {i === 4 && <CallView w={r} title="प्रिया" sub="14:02"><Priya /></CallView>}
              </div></Swap>
            </Hall></div>
            <div className={cx('absolute inset-0 overflow-hidden bg-plum-300 shadow-[-4px_0_0_var(--color-ivory)]', SLIDE)} style={x(f)}>
              <img src="/media/desk.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[30%_50%] transition-opacity duration-1000" style={{ opacity: i > 1 ? 1 : 0 }} />
              <div className={cx('absolute inset-0', SLIDE)} style={{ ...x(-f / 2), containerType: 'size' }}>
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: 'min(40cqh, 42cqw, 19rem)' }}><div className={cx(SLIDE, f > 0.7 && 'scale-[.44] @min-[50rem]:scale-[.58]')}><Phone className="w-full" at={i < 2 ? '8:34' : '6:10'}><Swap id={i === 2 ? 0 : i}>{i === 0 || i === 2 ? <PhHome taken={i > 0} press={i === 2} /> : i === 1 ? <PhNotice>{taken}</PhNotice> : i === 3 ? <PhRinging /> : <PhCall />}</Swap></Phone></div></div>
              </div>
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-center px-5 py-6 sm:px-8 lg:px-[clamp(2rem,4vw,5rem)]">
            <div className="relative" aria-live="polite"><div key={i} className="step-in">
              <p className="font-semibold text-peacock-700">{s.at}, {s.place}</p><h3 className="mt-2 text-[clamp(1.5rem,2.7vw,2.5rem)] leading-tight">{s.title}</h3><p className="mt-3 max-w-[40ch] text-ink-2 lg:mt-5 lg:text-[1.1rem]">{s.text}</p></div></div>
            <div className="relative mt-5 flex max-w-[22rem] lg:mt-10">
              <span aria-hidden className="pointer-events-none absolute inset-x-2 top-1/2 -mt-px h-0.5 bg-clay"><span ref={bar} className="absolute inset-0 origin-left bg-gold" style={{ transform: 'scaleX(0)' }} /></span>
              <span ref={ball} aria-hidden className="pointer-events-none absolute left-0 right-4 top-1/2 z-10 -mt-2"><span className="block h-4 w-4 rounded-full bg-gold" /></span>
              {w.story.map((x, n) => <button key={n} type="button" onClick={() => go(n)} aria-label={`${x.at}, ${x.title}`} aria-current={n === i} className="group grid h-11 flex-1 place-items-center"><span className={cx('relative h-2 w-2 rounded-full transition-[background-color,transform] duration-300 group-hover:scale-150', n <= i ? 'bg-gold' : 'bg-plum-300')} /></button>)}</div>
            <p className="text-[.86rem] text-ink-2">{c.illustration}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Problem() {
  const w = useWords().home
  return (
    <section className="far dado zari mt-24" style={{ '--h': '84rem' } as CSSProperties}><div className="wrap py-20 md:py-28">
      <Headline text={w.probTitle} className="display-2 max-w-[16ch]" /><p className="mt-5 max-w-[54ch] text-[1.12rem]">{w.probLead}</p>
      <div className="mt-14">{w.prob.map((p, i) => (
        <article key={i} className="relative grid gap-4 py-9 md:grid-cols-12 md:gap-8 md:py-12">
          <span aria-hidden className="thread absolute inset-x-0 top-0 h-0.5 origin-left bg-gold/80" />
          <h3 className="font-semibold md:col-span-3">{p.t}</h3>
          <blockquote className="text-[clamp(1.35rem,2.2vw,2rem)] font-medium leading-snug tracking-tight md:col-span-5">“{p.q}”</blockquote>
          <p className="answer text-ink-2 md:col-span-4 md:pl-4">{p.a}</p>
        </article>))}</div>
    </div></section>
  )
}

function Four() {
  const w = useWords().home, l = useLang(), r = robotWords[l] ?? robotWords.en, [i, set] = useState(0), n = l === 'en' ? 'Priya' : 'प्रिया'
  return (
    <section className="far wrap grid items-center gap-10 py-24 md:py-32 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
      <div>
        <Headline text={w.fourTitle} className="display-2" /><p className="lead mt-4">{w.fourLead}</p>
        <div className="mt-8" role="group" aria-label={w.fourTitle}>{w.four.map((f, k) => (
          <button key={k} type="button" aria-pressed={i === k} onClick={() => set(k)} className={cx('group flex w-full items-baseline justify-between gap-4 relative border-b border-ink/20 py-5 text-left')}>
            <span aria-hidden className={cx('absolute left-0 top-[2.1rem] h-3 w-3 rounded-full bg-gold transition-transform duration-500 ease-[var(--ease-spring)]', i !== k && 'scale-0')} /><span className={cx('text-[1.35rem] font-semibold transition-transform duration-500 ease-calm', i === k ? 'translate-x-6' : 'group-hover:translate-x-2')}>{f.t}</span><span className="max-w-[24ch] text-right text-ink-2">{f.d}</span></button>))}</div>
        <Link to="/how-it-works" viewTransition className="link mt-8 inline-flex items-center gap-2">{w.fourLink}<ArrowRight /></Link>
      </div>
      <RobotFrame className="order-first mx-auto w-[min(100%,30rem)] lg:order-none lg:w-full lg:max-w-[36rem]"><Swap id={i}>
        {i === 0 && <RingView w={r} title={fill(r.calling, { name: n })} face={<Priya className="h-full w-full" />} />}
        {i === 1 && <MessageView w={r} from={fill(r.message, { name: n })} body="" playing />}
        {i === 2 && <MedView w={r} name="Amlodipine" dose="5 mg" how={r.after_food} at="8:30" />}
        {i === 3 && <BatteryView w={r} pct={20} />}
      </Swap></RobotFrame>
    </section>
  )
}
function Inside() {
  const w = useWords().home
  return <section className="far relative"><Drift src="/media/room-detail.webp" alt="" className="h-[62svh] md:h-[96svh]" pos="30% 40%" /><div className="bg-ivory px-5 pt-8 md:absolute md:bottom-0 md:right-0 md:w-[min(46%,38rem)] md:p-12"><Headline text={w.robotTitle} className="display-2 !text-[clamp(1.8rem,3vw,2.8rem)]" /><p className="lead mt-4">{w.robotText}</p><Link to="/robot" viewTransition className="link mt-6 inline-flex items-center gap-2">{w.robotLink}<ArrowRight /></Link></div></section>
}
function End() {
  const w = useWords().home
  return <section className="far overflow-hidden py-24 md:py-32"><Meeting className="mb-14 w-[min(46vw,15rem)] md:mb-20" /><div className="wrap grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-end"><Headline text={w.endTitle} className="display-1 max-w-[12ch]" /><div><p className="lead">{w.endText}</p><div className="mt-7 flex flex-wrap gap-3"><Link to="/login" className="btn btn-solid">{w.endA}</Link><Link to="/demonstration" viewTransition className="btn btn-line">{w.endB}</Link></div></div></div></section>
}
