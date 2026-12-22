import { Drift, Headline } from '@/components/Motion'
import { PageHead, usePage } from '@/components/Site'
import { team } from '@/content/team'
import { useWords } from '@/lib/words'

const Block = ({ t, children }: { t: string; children: React.ReactNode }) => <section className="grid gap-4 border-t border-ink/25 py-10 md:grid-cols-[1fr_2.2fr] md:gap-12 md:py-14"><h2 className="text-[1.55rem]">{t}</h2><div className="max-w-[68ch]">{children}</div></section>
const Lines = ({ l }: { l: string[] }) => <ul>{l.map(x => <li key={x} className="border-b border-ink/12 py-2.5 first:pt-0">{x}</li>)}</ul>
export default function About() {
  const w = useWords(), a = w.about; usePage(w.nav.about)
  return (
    <>
      <PageHead title={a.title}><p className="mt-6 text-ink-2">{team.programme}, {team.year}<br />{team.school}, {team.university}</p></PageHead>
      <Drift src="/media/room-wide.webp" alt="" className="h-[48svh] md:h-[78svh]" pos="50% 70%" />
      <div className="wrap pt-16 md:pt-24">
        <section className="grid gap-4 pb-14 md:grid-cols-[1fr_2.2fr] md:gap-12"><h2 className="text-[1.55rem]">{a.abstractT}</h2><p className="text-[clamp(1.12rem,1.5vw,1.36rem)] leading-relaxed">{a.abstract}</p></section>
        <Block t={a.contextT}>{a.context}</Block><Block t={a.problemT}>{a.problem}</Block><Block t={a.objT}><Lines l={a.obj} /></Block><Block t={a.solT}>{a.sol}</Block>
      </div>
      <section className="dado zari mt-8"><div className="wrap py-20"><Headline text={a.methT} className="display-2" /><ol className="mt-10 grid gap-8 md:grid-cols-5 md:gap-6">{a.meth.map((m, i) => <li key={m.t} className="border-t-[3px] border-gold pt-3"><p className="text-[1.15rem] font-bold">{i + 1}. {m.t}</p><p className="mt-1.5">{m.d}</p></li>)}</ol></div></section>
      <div className="wrap py-16"><Block t={a.outT}><Lines l={a.out} /></Block><Block t={a.limT}><Lines l={a.lim} /></Block><Block t={a.futT}><Lines l={a.fut} /></Block></div>
    </>
  )
}
