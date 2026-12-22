import { Check, Phone } from '@/components/icons'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/lib/api'
import { useWords } from '@/lib/words'
import { cx, when } from '@/lib/util'
import { H2, Load, Source, Title, useApp, useDo, useE, ViewOnly } from './ctx'

const EVENTS = ['sos', 'fall', 'unusual', 'battery_low', 'battery_charging', 'temperature', 'movement'] as const
export default function Alerts() {
  const w = useWords().app, a = w.al, { can } = useApp(), [open, setOpen] = useState(false), q = useE<any[]>(`/alerts?state=${open ? 'open' : 'all'}`), people = useE<any[]>('/contacts'), cfg = useQuery({ queryKey: ['config'], queryFn: () => api('/config') }), [run, busy] = useDo()
  return (
    <><Title action={<div role="group" className="flex gap-2">{[false, true].map(v => <button key={String(v)} type="button" aria-pressed={open === v} onClick={() => setOpen(v)} className={cx('btn btn-sm', open === v ? 'btn-solid' : 'btn-soft')}>{v ? a.openOnly : a.all}</button>)}</div>}>{a.title}</Title><ViewOnly />
      <p className="mb-6 border-l-4 border-coral bg-coral-100 px-4 py-3 font-medium">{a.call112}</p>
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <Load q={q}>{d => d.length ? <ul className="panel !py-2">{d.map(x => <Row key={x.id} x={x} />)}</ul> : <p className="panel self-start">{a.empty}</p>}</Load>
        <div className="space-y-6"><section className="panel"><H2>{a.contacts}</H2><Load q={people}>{d => d.length ? <ul className="space-y-2">{d.map(p => <li key={p.id}><a href={`tel:${p.phone}`} className="btn btn-soft w-full !justify-between"><span className="text-left">{p.name}<span className="block text-[.88rem] font-normal">{[p.relationship, p.phone].filter(Boolean).join(', ')}</span></span><Phone weight="fill" size={20} aria-hidden /></a></li>)}</ul> : <p>{w.none}</p>}</Load></section>
          {can && cfg.data?.simulation && <section className="rounded-2xl bg-amber-100 p-5 sm:p-6"><H2>{a.sim}</H2><p className="mb-4">{a.simD}</p><div className="flex flex-wrap gap-2">{EVENTS.map(e => <button key={e} type="button" disabled={busy} className="btn btn-sm bg-white hover:bg-ivory" onClick={() => run('/simulate', { body: { event: e }, ok: w.saved })}>{a.simk[e]}</button>)}</div></section>}</div>
      </div></>
  )
}
function Row({ x }: { x: any }) {
  const w = useWords().app, a = w.al, { can } = useApp(), [run, busy] = useDo(), [o, setO] = useState(false), d = x.detail ?? {}
  const more = [d.name && `${d.name} ${d.dosage ?? ''}`, d.battery != null && `${d.battery}%`, d.temperature_c != null && `${d.temperature_c} °C`].filter(Boolean).join(', ')
  return (
    <li className="border-b border-ink/12 py-4 last:border-0"><div className="flex flex-wrap items-start gap-x-4 gap-y-2"><span aria-hidden className={cx('mt-2 h-3.5 w-3.5 rounded-full', x.acknowledged_at ? 'bg-clay' : x.severity === 'critical' ? 'bg-coral' : 'bg-[#ffb11b]')} />
      <div className="min-w-52 flex-1"><p className={cx('text-[1.08rem]', !x.acknowledged_at && 'font-bold')}>{a.kind[x.kind as keyof typeof a.kind]}{more && <span className="font-normal">, {more}</span>}</p><p className="flex flex-wrap items-center gap-x-3 text-ink-2">{when(x.created_at)}<Source s={x.source} /></p>{x.acknowledged_at && <p className="mt-1.5 text-[.95rem]"><Check weight="bold" className="mr-1 inline text-peacock-700" aria-hidden />{x.acknowledged_name}, {when(x.acknowledged_at)}{x.note && <span className="block">{x.note}</span>}</p>}</div>
      {can && !x.acknowledged_at && !o && <button type="button" className="btn btn-solid btn-sm" onClick={() => setO(true)}>{a.ack}</button>}</div>
      {o && !x.acknowledged_at && <form className="mt-3 flex flex-wrap items-end gap-3 sm:pl-7" onSubmit={e => { e.preventDefault(); run(`/alerts/${x.id}/acknowledge`, { body: { note: String(new FormData(e.currentTarget).get('note')) || null }, ok: w.saved }) }}><div className="min-w-56 flex-1"><label className="label" htmlFor={'n' + x.id}>{a.note}</label><input id={'n' + x.id} name="note" autoFocus className="field" placeholder={a.noteH} maxLength={500} /></div><button className="btn btn-solid" disabled={busy}>{w.save}</button></form>}</li>
  )
}
