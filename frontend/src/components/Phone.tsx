// A small phone used in the product demonstrations. Sizes follow the phone's own width (cqw).
import { ArrowUp, BatteryCharging, BatteryLow, Check, MicrophoneStage, Phone as PhoneIcon, PhoneDisconnect, Pill, Plus, VideoCamera } from '@/components/icons'
import type { ReactNode } from 'react'
import { useWords } from '@/lib/words'
import { cx } from '@/lib/util'
import { Kamala, Priya } from './Portrait'
import { Wave } from './Robot'

export function Phone({ children, className, at = '6:10' }: { children: ReactNode; className?: string; at?: string }) {
  return (
    <div className={cx('relative aspect-[9/18.6] bg-[#2b1a25] shadow-[0_1.6rem_3rem_-1.2rem_rgb(43_26_37/.5)]', className)} style={{ containerType: 'inline-size', borderRadius: '14% / 6.8%' }}>
      <div className="absolute inset-[2.1%_4.4%] overflow-hidden bg-ivory text-ink" style={{ borderRadius: '10.5% / 5%' }}><div className="absolute inset-0" style={{ fontSize: '5.4cqw', lineHeight: 1.3 }}><div className="absolute inset-x-0 top-0 z-10 flex justify-between font-semibold tabular-nums" style={{ padding: '3cqw 7cqw 0', fontSize: '4.2cqw' }}><span>{at}</span><span aria-hidden>4G</span></div>{children}</div></div>
    </div>
  )
}
const Pad = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('absolute inset-0 flex flex-col', className)} style={{ padding: '14cqw 6cqw 7cqw' }}>{children}</div>
const Head = ({ sub }: { sub?: ReactNode }) => { const w = useWords().how.phone; return <div className="flex items-center" style={{ gap: '3cqw' }}><span className="overflow-hidden rounded-full" style={{ width: '17cqw', height: '17cqw' }}><Kamala className="h-full w-full" /></span><span><b className="block" style={{ fontSize: '6.6cqw' }}>{w.mother}</b><span className="text-ink-2" style={{ fontSize: '4.4cqw' }}>{sub ?? w.online}</span></span></div> }

export function PhHome({ press, taken, notice }: { press?: boolean; taken?: boolean; notice?: ReactNode }) {
  const w = useWords().how.phone
  return (
    <Pad><Head />
      {notice && <p className="font-semibold" style={{ background: '#fde5df', padding: '3.4cqw', borderRadius: '3cqw', marginTop: '5cqw' }}>{notice}</p>}
      <p className="font-semibold text-ink-2" style={{ marginTop: '7cqw', fontSize: '4.6cqw' }}>{w.today}</p>
      <div className="flex items-center justify-between border-b border-ink/15" style={{ padding: '3.4cqw 0' }}><span><b>Amlodipine</b><br /><span className="text-ink-2 tabular-nums" style={{ fontSize: '4.4cqw' }}>8:30</span></span>{taken && <span className="inline-flex items-center font-semibold text-peacock-700" style={{ gap: '1cqw' }}><Check weight="bold" />{w.taken}</span>}</div>
      <div className="border-b border-ink/15" style={{ padding: '3.4cqw 0' }}><b>Metformin</b><br /><span className="text-ink-2 tabular-nums" style={{ fontSize: '4.4cqw' }}>13:30</span></div>
      <div className="mt-auto grid" style={{ gap: '2.6cqw' }}><span className={cx('flex items-center justify-center bg-peacock-700 font-bold text-white transition-transform duration-300', press && 'scale-95 bg-peacock-900')} style={{ padding: '4.4cqw', borderRadius: '3.4cqw', gap: '2cqw' }}><VideoCamera weight="fill" />{w.call}</span><span className="flex items-center justify-center bg-plaster font-bold" style={{ padding: '3.6cqw', borderRadius: '3.4cqw', gap: '2cqw' }}><PhoneIcon weight="fill" />{w.voice}</span></div>
    </Pad>
  )
}
export function PhRinging() { const w = useWords().how.phone; return <Pad className="items-center text-center"><span className="overflow-hidden rounded-full" style={{ width: '42cqw', height: '42cqw', marginTop: '14cqw' }}><Kamala className="h-full w-full" /></span><b style={{ fontSize: '8cqw', marginTop: '5cqw' }}>{w.mother}</b><span className="text-ink-2">{w.ringing}</span><End /></Pad> }
const End = () => <span className="mt-auto border-2 border-white grid place-items-center rounded-full bg-coral text-white" style={{ width: '19cqw', height: '19cqw', fontSize: '9cqw' }}><PhoneDisconnect weight="fill" /></span>
export function PhCall() { return <div className="absolute inset-0"><Kamala className="absolute inset-0 h-full w-full" /><span className="absolute overflow-hidden border-2 border-white" style={{ right: '5cqw', top: '13cqw', width: '24cqw', height: '32cqw', borderRadius: '3cqw' }}><Priya className="h-full w-full" /></span><div className="absolute inset-x-0 flex justify-center" style={{ bottom: '8cqw' }}><End /></div></div> }
export function PhVoice({ state }: { state: 'rec' | 'sent' | 'heard' | 'reply' }) {
  const w = useWords().how.phone
  return (
    <Pad><Head />
      <div className="flex flex-1 flex-col justify-end" style={{ gap: '3cqw', paddingBottom: '5cqw' }}>
        {state !== 'rec' && <div className="self-end bg-plum-100" style={{ padding: '1cqw 5cqw', borderRadius: '4cqw', width: '62cqw' }}><div className="-my-[2cqw]"><Wave n={12} /></div><p className="text-right text-ink-2" style={{ fontSize: '4cqw', paddingBottom: '1.4cqw' }}>{state === 'sent' ? w.sent : w.heard}</p></div>}
        {state === 'reply' && <div lang="mr" className="self-start bg-white font-semibold" style={{ padding: '3.4cqw 5cqw', borderRadius: '4cqw' }}>हो</div>}
      </div>
      <div className="flex flex-col items-center" style={{ gap: '2cqw' }}>{state === 'rec' && <Wave color="#bf301b" />}<span className={cx('grid place-items-center rounded-full text-white', state === 'rec' ? 'scale-110 bg-coral' : 'bg-plum-700')} style={{ width: '20cqw', height: '20cqw', fontSize: '10cqw', transition: 'background-color .4s, transform .4s' }}><MicrophoneStage weight="fill" /></span><span className="text-ink-2" style={{ fontSize: '4.4cqw' }}>{state === 'rec' ? w.recording : w.record}</span></div>
    </Pad>
  )
}
export function PhMed({ saved }: { saved?: boolean }) {
  const w = useWords().how.phone
  return (
    <Pad><b className="inline-flex items-center" style={{ fontSize: '7cqw', gap: '2cqw' }}><Plus weight="bold" />{w.add}</b>
      {[[w.name, 'Amlodipine'], [w.dose, '5 mg'], [w.time, '8:30']].map(([l, v], i) => <div key={l} style={{ marginTop: '4.6cqw' }}><span className="font-semibold text-ink-2" style={{ fontSize: '4.4cqw' }}>{l}</span><div className="border border-ink/30 bg-white font-semibold" style={{ padding: '3cqw 4cqw', borderRadius: '2.6cqw', animation: `type .5s ${0.25 + i * 0.45}s both` }}>{v}</div></div>)}
      <span className={cx('mt-auto flex items-center justify-center font-bold', saved ? 'bg-peacock-100 text-peacock-900' : 'bg-peacock-700 text-white')} style={{ padding: '4.4cqw', borderRadius: '3.4cqw', gap: '2cqw' }}>{saved ? <><Check weight="bold" />{w.saved}</> : w.save}</span>
    </Pad>
  )
}
export function PhBattery({ pct, low, charging, reply }: { pct: number; low?: boolean; charging?: boolean; reply?: boolean }) {
  const w = useWords().how.phone
  return (
    <Pad><Head />
      <p className="font-semibold text-ink-2" style={{ marginTop: '9cqw', fontSize: '4.6cqw' }}>{w.battery}</p><p className="font-bold tabular-nums" style={{ fontSize: '24cqw', lineHeight: 1.1, letterSpacing: '-.04em' }}>{pct}%</p>
      <div className="overflow-hidden rounded-full bg-plaster" style={{ height: '4cqw', margin: '2cqw 0 4cqw' }}><div className={cx('h-full rounded-full', low ? 'bg-coral' : 'bg-peacock-500')} style={{ width: `${pct}%`, transition: 'width 1.2s var(--ease-calm)' }} /></div>
      {low && <p className="flex items-center font-semibold" style={{ background: '#fde5df', padding: '3.4cqw', borderRadius: '3cqw', gap: '2cqw' }}><BatteryLow weight="fill" className="shrink-0 text-coral" size="7cqw" />{w.low}</p>}
      {charging && <p className="flex items-center font-semibold text-peacock-700" style={{ gap: '2cqw' }}><BatteryCharging weight="fill" size="7cqw" />{w.charging}</p>}
      {reply && <p lang="mr" className="mt-auto flex items-end justify-between bg-plum-100 font-semibold" style={{ padding: '3.6cqw', borderRadius: '4cqw', gap: '2cqw' }}>आई, रोबोटला चार्जर लाव.<ArrowUp weight="bold" className="shrink-0" /></p>}
    </Pad>
  )
}
export const PhNotice = ({ children }: { children: ReactNode }) => <div className="absolute inset-0 bg-plum-700"><div className="absolute inset-x-0 text-center font-semibold tabular-nums text-white" style={{ top: '22cqw', fontSize: '24cqw', lineHeight: 1 }}>8:34</div><div className="absolute bg-white" style={{ left: '4cqw', right: '4cqw', top: '62cqw', padding: '4cqw', borderRadius: '4cqw', animation: 'drop .8s .3s var(--ease-calm) both' }}><p className="flex items-center text-ink-2" style={{ gap: '1.6cqw', fontSize: '4.2cqw' }}><img src="/brand/favicon.svg" alt="" style={{ width: "6cqw" }} />Care Connect</p><p className="inline-flex items-center font-bold" style={{ marginTop: '2cqw', gap: '1.6cqw' }}><Pill weight="fill" className="text-coral" />Amlodipine 5 mg</p><p>{children}</p></div></div>
