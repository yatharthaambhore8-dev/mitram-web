import { useWords } from '@/lib/words'
import { day, dayKey, group, time } from '@/lib/util'
import { Field } from '../Auth'
import { H2, Load, Select, Source, Title, useApp, useDo, useE, ViewOnly } from './ctx'

export default function Activity() {
  const w = useWords().app, a = w.act, { can, elder } = useApp(), q = useE<any[]>('/activity?days=7'), [run, busy] = useDo()
  return (
    <><Title sub={a.days}>{a.title}</Title><ViewOnly />{!elder.activity_consent && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#ffb11b] bg-amber-100 px-4 py-3"><p>{a.off}</p>{can && <button type="button" disabled={busy} className="btn btn-sm bg-white" onClick={() => run('/consent/activity/request', { ok: w.cam.asked })}>{w.set.ask}</button>}</div>}
      <div className="grid gap-6 *:min-w-0 xl:grid-cols-[1.7fr_1fr]">
        <Load q={q}>{d => d.length ? <div className="panel">{group(d, x => dayKey(x.occurred_at)).map(([k, l]) => <section key={k} className="mb-7 last:mb-0"><h2 className="border-b-[3px] border-gold/60 pb-2 text-[1.1rem]">{day(k + 'T12:00:00+05:30')}</h2><ul>{l.map(x => <li key={x.id} className="grid grid-cols-[5.4rem_minmax(0,1fr)] sm:grid-cols-[5.4rem_1fr_auto] items-center gap-x-3 gap-y-1 border-b border-ink/12 py-2.5"><span className="tabular-nums text-ink-2">{time(x.occurred_at)}</span><span><b className="font-semibold">{a.kind[x.kind as keyof typeof a.kind]}</b>{x.note && <span className="text-ink-2"> {x.note}</span>}</span><span className="col-start-2 sm:col-start-3"><Source s={x.source} /></span></li>)}</ul></section>)}</div> : <p className="panel self-start">{w.none}</p>}</Load>
        {can && <div className="space-y-6"><form className="panel space-y-4" onSubmit={async e => { e.preventDefault(); const f = e.currentTarget, d = Object.fromEntries(new FormData(f)) as Record<string, string>; if (await run('/activity', { body: { kind: d.kind, note: d.note || null }, ok: w.saved })) f.reset() }}><H2>{a.log}</H2><Select id="kind" label={a.what}>{Object.entries(a.kind).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Field id="note" label={a.note} maxLength={200} /><button className="btn btn-solid" disabled={busy}>{w.add}</button></form>
          <section className="panel"><label htmlFor="hrs" className="label">{a.rule}</label><select id="hrs" className="field !w-28" value={elder.inactivity_hours} onChange={e => run('', { method: 'PATCH', body: { inactivity_hours: +e.target.value }, ok: w.saved })}>{[2, 3, 4, 5, 6, 8, 10, 12].map(n => <option key={n}>{n}</option>)}</select></section></div>}
      </div></>
  )
}
