import { useRef, useState } from 'react'
import { Headline, useProgress } from '@/components/Motion'
import { Explorer, RobotCanvas, type Pose } from '@/components/Robot3DLazy'
import { PageHead, usePage } from '@/components/Site'
import { useWords } from '@/lib/words'
import { cx } from '@/lib/util'

const P: Pose[] = [
  { eye: [0.55, 0.36, 1.5], look: [0, 0.25, 0], open: 0 },
  { eye: [-0.3, 0.52, 0.62], look: [0, 0.42, 0], open: 0 },
  { eye: [0.62, 0.2, 0.78], look: [0, 0.1, 0], open: 0 },
  { eye: [1.25, 0.85, 2.4], look: [0, 0.38, 0], open: 1 },
  { eye: [-0.5, 0.4, 1.5], look: [0, 0.25, 0], open: 0 },
]
const ease = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Holds each view for a moment, then glides to the next one */
function at(p: number): Pose { const x = p * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), t = ease(Math.min(1, Math.max(0, (x - i - 0.22) / 0.56))), a = P[i], b = P[i + 1], v = (k: 'eye' | 'look') => a[k].map((n, j) => mix(n, b[k][j], t)) as Pose['eye']; return { eye: v('eye'), look: v('look'), open: mix(a.open, b.open, t) } }

export default function RobotPage() {
  const w = useWords(), r = w.robot, ref = useRef<HTMLDivElement>(null), goal = useRef<Pose>(P[0]), kick = useRef<(() => void) | null>(null), [i, set] = useState(0)
  usePage(w.nav.robot)
  useProgress(ref, p => { goal.current = at(p); kick.current?.(); set(Math.round(p * (P.length - 1))) })
  return (
    <>
      <PageHead title={r.title} lead={r.lead} />
      <div ref={ref} className="relative h-[520svh]">
        <div className="sticky top-0 h-svh overflow-hidden"><div className="absolute inset-0 bg-peacock-100" /><div className="absolute inset-x-0 bottom-0 h-[34%] bg-plum-300" />
          <div className="absolute inset-x-0 top-14 bottom-[33%] lg:inset-y-0 lg:left-[32%]"><RobotCanvas {...{ goal, kick }} /></div>
          <div className="absolute inset-x-0 bottom-0 top-auto flex h-[33%] items-start bg-ivory px-5 pt-5 sm:px-8 lg:inset-y-0 lg:h-auto lg:w-[34%] lg:items-center lg:px-[clamp(2rem,4vw,5rem)] lg:pt-18"><div className="relative w-full">{r.steps.map((s, n) => <div key={n} aria-hidden={n !== i} className={cx('transition-[opacity,transform] duration-500', n === i ? 'opacity-100' : 'pointer-events-none absolute inset-x-0 top-0 opacity-0', n < i && '-translate-y-6', n > i && 'translate-y-6')}><h2 className="text-[clamp(1.4rem,2.6vw,2.5rem)]">{s.t}</h2><p className="mt-3 text-ink-2 lg:mt-5 lg:text-[1.1rem]">{s.d}</p></div>)}</div></div>
        </div>
      </div>
      <section id="explore" className="far pt-24 md:pt-32"><div className="wrap grid gap-4 pb-10 md:grid-cols-2 md:items-end"><Headline text={r.exploreT} className="display-2" /><p className="lead">{r.exploreD}</p></div><Explorer /></section>
      <div className="h-24" />
    </>
  )
}
