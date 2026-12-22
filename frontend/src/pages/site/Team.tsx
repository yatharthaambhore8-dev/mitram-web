import { PageHead, usePage } from '@/components/Site'
import { team } from '@/content/team'
import { useWords } from '@/lib/words'

export default function Team() {
  const w = useWords(), t = w.team; usePage(w.nav.team)
  return (
    <><PageHead title={t.title} lead={t.lead} />
      <section className="wrap grid gap-12 pb-24 lg:grid-cols-[2fr_1fr] lg:gap-20">
        <div><h2 className="text-[1.3rem]">{t.members}</h2><ul className="mt-3">{team.members.map(m => <li key={m.name} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-ink/25 py-6"><span className="text-[clamp(1.6rem,3.2vw,2.8rem)] font-medium leading-tight tracking-tight">{m.name}</span><span className="text-ink-2">{m.role || t.role}</span></li>)}</ul></div>
        <dl className="space-y-7 self-start bg-plum-100 p-7 sm:p-9"><div><dt className="text-ink-2">{t.guide}</dt><dd className="text-[1.3rem] font-semibold">{team.guide.name}</dd>{team.guide.role && <dd>{team.guide.role}</dd>}</div><div><dt className="text-ink-2">{t.inst}</dt><dd className="font-semibold">{team.university}<br />{team.school}</dd></div><div><dt className="text-ink-2">{t.year}</dt><dd className="font-semibold">{team.programme}<br />{team.year}</dd></div></dl>
      </section></>
  )
}
