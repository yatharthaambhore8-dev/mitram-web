import { Pause, Play } from '@/components/icons'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Headline } from '@/components/Motion'
import { PageHead, usePage } from '@/components/Site'
import { useWords } from '@/lib/words'
import { cx, useCalm, useInView } from '@/lib/util'

// Each step of a flow: which station acts (0-4), and which line carries it (0-3, with direction)
type Hop = { at: number; line?: number; back?: boolean; all?: boolean }
const FLOW: Hop[][] = [
  [{ at: 0, line: 0 }, { at: 2, line: 1 }, { at: 3, line: 2 }, { at: 4, line: 3 }, { at: 1, all: true, back: true }],
  [{ at: 0, line: 0 }, { at: 2, line: 1 }, { at: 3, line: 2 }, { at: 4, line: 3, back: true }, { at: 1, all: true }],
  [{ at: 3 }, { at: 3, line: 2, back: true }, { at: 2 }, { at: 1, line: 1, back: true }],
  [{ at: 4, line: 3, back: true }, { at: 3, line: 2, back: true }, { at: 2, line: 1, back: true }, { at: 0, line: 0, back: true }],
  [{ at: 3, line: 2, back: true }, { at: 3, line: 2, back: true }, { at: 2 }, { at: 1, line: 1, back: true }],
  [{ at: 0, line: 0 }, { at: 1, line: 1 }, { at: 3, line: 2 }, { at: 4, all: true, back: true }],
]
const I = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ICON: ReactNode[] = [
  <g {...I}><circle cx="44" cy="28" r="13" /><path d="M32 25q-2-17 13-16 14 0 12 16M18 88q1-34 26-34 14 0 20 10" /><rect x="62" y="50" width="19" height="33" rx="3" transform="rotate(9 71 66)" /><path d="M58 88q-1-9 6-12M69 75l5 1" /></g>,
  <g {...I}><rect x="29" y="8" width="42" height="80" rx="7" /><path d="M37 22h18M37 32h26M37 42h26" /><rect x="37" y="52" width="26" height="10" rx="3" /><rect x="37" y="67" width="26" height="10" rx="3" fill="currentColor" /></g>,
  <g {...I}><rect x="14" y="12" width="46" height="18" rx="3" /><rect x="14" y="34" width="46" height="18" rx="3" /><path d="M22 21h2M22 43h2M34 21h17M34 43h17M37 52v12h14" /><ellipse cx="68" cy="60" rx="17" ry="6" /><path d="M51 60v22q0 6 17 6t17-6V60M51 71q0 6 17 6t17-6" /></g>,
  <g {...I}><path d="M32 8h36v21M32 29V8M41 64h18l19 18H22z" /><rect x="39" y="13" width="22" height="7" rx="3.500" /><circle cx="50" cy="42" r="20" /><circle cx="50" cy="42" r="15.500" /><path d="M42 40h16M45 47h10M32 82v7h7v-7M61 82v7h7v-7" /></g>,
  <g {...I}><circle cx="46" cy="25" r="12" /><circle cx="61" cy="20" r="5" /><circle cx="42" cy="26" r="3.500" /><circle cx="51" cy="26" r="3.500" /><path d="M34 22q3-11 13-10M46 41q-16 2-18 20v13h30l5 15M40 47q12 10 18 27M18 52v36M18 72h12M76 60H60l-8-3" /></g>,
]
export default function Technology() {
  const w = useWords(), t = w.tech; usePage(w.nav.tech)
  return (
    <>
      <PageHead title={t.title} lead={t.lead} /><Diagram />
      <section className="wrap py-24 md:py-32"><Headline text={t.statusT} className="display-2 max-w-[18ch]" /><p className="lead mt-4">{t.statusD}</p>
        <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-[1.5fr_1fr]">{t.status.map((s, i) => <div key={s.k} className={cx('border-t-[6px] pt-4', ['border-peacock-700', 'border-gold', 'border-plum-500', 'border-clay'][i])}><h3 className="text-[1.25rem]">{t.st[s.k as keyof typeof t.st]}</h3><ul className={cx('mt-3', i === 0 && 'gap-x-10 sm:columns-2')}>{s.l.map(x => <li key={x} className="break-inside-avoid border-b border-ink/12 py-2">{x}</li>)}</ul></div>)}</div></section>
      <section className="dado zari"><div className="wrap grid gap-12 py-20 md:grid-cols-[1fr_1.6fr] md:py-24"><div><h2 className="text-[1.7rem]">{t.hwT}</h2><p className="mt-4">{t.hw}</p><p className="mt-4"><Link to="/robot#explore" className="link">{w.home.robotLink}</Link></p></div><div><h2 className="text-[1.7rem]">{t.swT}</h2><dl className="mt-3">{t.stack.map(([a, b]) => <div key={a} className="grid gap-1 border-b border-ink/25 py-3 sm:grid-cols-[10rem_1fr]"><dt className="font-semibold">{a}</dt><dd>{b}</dd></div>)}</dl></div></div></section>
      <section className="wrap py-24 md:py-32"><Headline text={t.safeT} className="display-2" /><div className="mt-10 grid gap-10 md:grid-cols-3">{t.safe.map(x => <div key={x.t}><h3 className="text-[1.25rem]">{x.t}</h3><p className="mt-2 text-ink-2">{x.d}</p></div>)}</div><p className="mt-10"><Link to="/privacy" className="link">{t.privacyLink}</Link></p></section>
    </>
  )
}
export function Diagram() {
  const w = useWords(), t = w.tech, calm = useCalm(), [f, setF] = useState(0), [s, setS] = useState(0), [play, setPlay] = useState(!calm), [ref, seen] = useInView<HTMLElement>('-15% 0px', false), steps = t.flows[f].s, hop = FLOW[f][s]
  useEffect(() => { if (!play || !seen) return; const x = setTimeout(() => { if (s + 1 < steps.length) setS(s + 1); else { setF((f + 1) % t.flows.length); setS(0) } }, s + 1 === steps.length ? 4200 : 2900); return () => clearTimeout(x) }, [play, seen, s, f, steps.length, t.flows.length])
  return (
    <section ref={ref} className="bg-white" aria-label={t.title}><div className="wrap py-12 md:py-16">
      <div className="flex flex-wrap gap-x-6 gap-y-1">{t.flows.map((x, i) => <button key={i} type="button" aria-pressed={i === f} onClick={() => { setF(i); setS(0) }} className={cx('min-h-11 border-b-[3px] font-semibold transition-colors', i === f ? 'border-gold' : 'border-transparent text-ink-2 hover:text-ink')}>{x.t}</button>)}</div>
      <div className="mt-10 grid grid-cols-[4.500rem_1fr] md:mt-16 md:grid-cols-[1fr_.55fr_1fr_.55fr_1fr_.55fr_1fr_.55fr_1fr] md:items-start">
        {t.nodes.map((n, i) => { const on = hop.at === i, line = i < 4 && (hop.all || hop.line === i); return [
          <div key={'n' + i} className="contents md:flex md:flex-col md:items-center md:text-center">
            <div className={cx('grid h-18 w-18 place-items-center rounded-full border-2 transition-[background-color,border-color,color,transform] duration-500 md:h-[clamp(5.5rem,9vw,8.500rem)] md:w-[clamp(5.5rem,9vw,8.500rem)]', on ? 'scale-105 border-peacock-700 bg-peacock-700 text-white' : 'border-ink/20 bg-ivory text-ink')}><svg viewBox="0 0 100 100" className="w-[62%]" aria-hidden>{ICON[i]}</svg></div>
            <div className="self-center pl-4 md:mt-4 md:pl-0"><p className="font-bold leading-tight">{n.t}</p><p className="text-[.9rem] text-ink-2">{n.d}</p></div></div>,
          i < 4 && <div key={'l' + i} aria-hidden className="col-span-2 ml-[2.1rem] h-9 md:col-span-1 md:ml-0 md:h-[clamp(5.5rem,9vw,8.500rem)]">
            <svg className="h-full w-1 md:hidden"><line x1="2" x2="2" y1="3" y2="100%" stroke={line ? 'var(--color-peacock-500)' : 'var(--color-clay)'} strokeWidth="3" strokeDasharray={line ? '8 6' : undefined} style={line ? { animation: `flow 1s linear infinite ${hop.back ? 'reverse' : ''}` } : undefined} /></svg>
            <svg className="hidden h-full w-full md:block"><line x1="10" x2="calc(100% - 10px)" y1="50%" y2="50%" stroke={line ? 'var(--color-peacock-500)' : 'var(--color-clay)'} strokeWidth="3" strokeLinecap="round" strokeDasharray={line ? '8 6' : undefined} style={line ? { animation: `flow 1s linear infinite ${hop.back ? 'reverse' : ''}` } : undefined} /></svg></div>] })}
      </div>
      <div className="mt-10 grid gap-6 md:mt-14 md:grid-cols-[1fr_auto] md:items-end"><ol className="flex flex-col md:flex-row md:gap-6">{steps.map((x, i) => <li key={f + '-' + i} className={cx('flex-1 border-t-[3px] pt-2 pb-2 transition-colors duration-500', i === s ? 'border-gold font-semibold' : i < s ? 'border-peacock-500 text-ink-2' : 'border-clay text-ink-2')}><button type="button" className="min-h-11 text-left" onClick={() => { setS(i); setPlay(false) }}>{x}</button></li>)}</ol>
        <button type="button" onClick={() => setPlay(p => !p)} className="btn btn-soft btn-sm justify-self-start">{play ? <Pause weight="fill" /> : <Play weight="fill" />}{play ? w.c.pause : w.c.play}</button></div>
    </div></section>
  )
}
