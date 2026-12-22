import { PageHead, usePage } from '@/components/Site'
import { useWords } from '@/lib/words'

export default function Privacy() {
  const w = useWords(), p = w.privacy; usePage(p.title)
  return <><PageHead title={p.title} lead={p.lead} /><div className="wrap pb-24">{p.s.map(x => <section key={x.t} className="grid gap-2 border-t border-ink/25 py-7 md:grid-cols-[1fr_2.2fr] md:gap-12"><h2 className="text-[1.25rem]">{x.t}</h2><p className="max-w-[64ch]">{x.d}</p></section>)}</div></>
}
