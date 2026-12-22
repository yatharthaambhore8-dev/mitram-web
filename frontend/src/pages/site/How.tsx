import { Pause, Play } from '@/components/icons'
import { useEffect, useState, type ReactNode } from 'react'
import { Headline, Swap } from '@/components/Motion'
import { PhBattery, PhCall, PhHome, PhMed, Phone, PhRinging, PhVoice } from '@/components/Phone'
import { Priya } from '@/components/Portrait'
import { BatteryView, CallView, DoneView, Hall, HomeView, MedView, MessageView, RingView } from '@/components/Robot'
import { PageHead, usePage } from '@/components/Site'
import { fill, robotWords } from '@/locales/robot'
import { useWords } from '@/lib/words'
import { cx, useCalm, useInView } from '@/lib/util'

const r = robotWords.mr, name = 'प्रिया', from = fill(r.message, { name })
const home = (clock: string, extra?: Partial<Parameters<typeof HomeView>[0]>) => <HomeView w={r} greet={`${+clock.split(':')[0] === 8 ? r.morning : r.evening}, कमलाजी`} clock={clock} next={{ name: 'Amlodipine', at: '8:30' }} {...extra} />
const face = <Priya className="h-full w-full" />
type Scene = [phone: ReactNode, robot: ReactNode]
const SCENES: { evening: boolean; at: string; s: Scene[] }[] = [
  { evening: true, at: '6:10', s: [[<PhHome press taken />, home('6:10')], [<PhRinging />, <RingView w={r} title={fill(r.calling, { name })} face={face} />], [<PhRinging />, <RingView w={r} title={fill(r.calling, { name })} face={face} press />], [<PhCall />, <CallView w={r} title={name} sub="0:12"><Priya /></CallView>]] },
  { evening: false, at: '1:15', s: [[<PhVoice state="rec" />, home('1:15', { greet: `${r.afternoon}, कमलाजी` })], [<PhVoice state="sent" />, home('1:15', { greet: from })], [<PhVoice state="heard" />, <MessageView w={r} from={from} body="" playing />], [<PhVoice state="reply" />, <MessageView w={r} from={from} body="" press />]] },
  { evening: false, at: '8:02', s: [[<PhMed />, home('8:02', { next: null })], [<PhMed saved />, home('8:02')], [<PhHome />, <MedView w={r} name="Amlodipine" dose="5 mg" how={r.after_food} at="8:30" press />], [<PhHome taken />, <DoneView title={r.well} sub={r.told} />]] },
  { evening: true, at: '7:40', s: [[<PhBattery pct={64} />, home('7:40', { battery: 64 })], [<PhBattery pct={20} low />, <BatteryView w={r} pct={20} />], [<PhBattery pct={20} low reply />, <MessageView w={r} from={from} body="आई, रोबोटला चार्जर लाव." />], [<PhBattery pct={26} charging />, <BatteryView w={r} pct={26} charging />]] },
]
export default function How() {
  const w = useWords(); usePage(w.nav.how)
  return <><PageHead title={w.how.title} lead={w.how.lead} />{w.how.demos.map((d, i) => <Demo key={i} i={i} d={d} />)}<p className="wrap py-16 text-ink-2">{w.c.illustration}. {w.foot.safety}</p></>
}
function Demo({ i, d }: { i: number; d: { t: string; d: string; s: string[] } }) {
  const w = useWords().c, calm = useCalm(), [ref, seen] = useInView<HTMLElement>('-25% 0px', false), [step, set] = useState(0), [play, setPlay] = useState(!calm), S = SCENES[i], flip = i % 2 === 1
  useEffect(() => { if (!play || !seen) return; const t = setTimeout(() => set(s => (s + 1) % 4), step === 3 ? 4600 : 3200); return () => clearTimeout(t) }, [play, seen, step])
  return (
    <section ref={ref} className={cx(i > 0 && 'mt-20 md:mt-32')} id={['video', 'voice', 'medicine', 'battery'][i]}>
      <div className={cx('grid lg:min-h-[86svh]', flip ? 'lg:grid-cols-[1fr_2fr]' : 'lg:grid-cols-[2fr_1fr]')}>
        <div className={cx('relative h-[70svh] min-h-[27rem] lg:h-auto', flip && 'lg:order-2')} aria-hidden>
          <Hall evening={S.evening} zoom={1.45} className="!absolute inset-0"><Swap id={step}><div lang="mr" className="h-full">{S.s[step][1]}</div></Swap></Hall>
          <Phone at={S.at} className={cx('!absolute bottom-[5%] h-[56%] md:h-[72%]', flip ? 'right-[4%]' : 'left-[4%]')}><Swap id={step}>{S.s[step][0]}</Swap></Phone>
        </div>
        <div className="flex flex-col justify-center px-5 pt-8 sm:px-8 lg:px-[clamp(2rem,3.6vw,4.5rem)] lg:py-12">
          <Headline text={d.t} className="text-[clamp(1.8rem,3vw,2.8rem)]" /><p className="mt-4 text-ink-2">{d.d}</p>
          <ol className="mt-7">{d.s.map((x, n) => <li key={n}><button type="button" aria-current={n === step ? 'step' : undefined} onClick={() => { set(n); setPlay(false) }} className={cx('relative flex min-h-12 w-full items-center gap-3 border-b border-ink/15 py-2 text-left transition-colors hover:bg-plaster/60', n === step ? 'font-bold' : 'text-ink-2 hover:text-ink')}><span className="w-5 tabular-nums">{n + 1}</span>{x}{n === step && play && seen && <span key={step} className="absolute inset-x-0 -bottom-px h-[3px] origin-left bg-gold" style={{ animation: `draw ${step === 3 ? 4.6 : 3.2}s linear both` }} />}</button></li>)}</ol>
          <button type="button" onClick={() => setPlay(p => !p)} className="btn btn-soft btn-sm mt-6 self-start">{play ? <Pause weight="fill" /> : <Play weight="fill" />}{play ? w.pause : w.play}</button>
        </div>
      </div>
    </section>
  )
}
