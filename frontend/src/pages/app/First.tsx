import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, queryClient } from '@/lib/api'
import { LANGS } from '@/lib/i18n'
import { explain, useWords } from '@/lib/words'
import { ErrorNote, Field } from '../Auth'
import { Select, useApp } from './ctx'

export default function First() {
  const f = useWords().app.first, { pick } = useApp(), nav = useNavigate(), [err, setErr] = useState(''), [err2, setErr2] = useState(''), [busy, setBusy] = useState(false)
  const done = async (id: string) => { await queryClient.invalidateQueries({ queryKey: ['elders'] }); pick(id); nav('/app') }
  const go = async (set: (s: string) => void, fn: () => Promise<string>) => { set(''); setBusy(true); try { await done(await fn()) } catch (e) { set(explain(e)) } finally { setBusy(false) } }
  const create = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; go(setErr, async () => (await api('/elders', { body: { full_name: d.full_name, preferred_name: d.preferred_name || null, birth_year: d.birth_year ? +d.birth_year : null, city: d.city || null, relationship: d.relationship || null, language: d.language } })).id) }
  const join = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const code = String(new FormData(e.currentTarget).get('code')); go(setErr2, async () => (await api('/elders/accept-invite', { body: { code } })).elder_id) }
  return (
    <div className="mx-auto max-w-2xl"><h1 className="text-[clamp(1.9rem,3.4vw,2.6rem)]">{f.t}</h1><p className="mt-2 text-ink-2">{f.d}</p>
      <form onSubmit={create} className="panel mt-7 grid gap-5 sm:grid-cols-2"><Field id="full_name" label={f.name} required minLength={2} maxLength={120} /><Field id="preferred_name" label={f.call} hint={f.callH} maxLength={60} /><Field id="relationship" label={f.rel} hint={f.relH} maxLength={60} /><Select id="language" label={f.lang} defaultValue="hi">{Object.entries(LANGS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Select><Field id="city" label={f.city} maxLength={120} /><Field id="birth_year" label={f.year} type="number" min={1900} max={2020} inputMode="numeric" /><div className="sm:col-span-2"><ErrorNote>{err}</ErrorNote><button className="btn btn-solid mt-2" disabled={busy}>{f.create}</button></div></form>
      <form onSubmit={join} className="mt-10 border-t border-ink/25 pt-7"><h2 className="text-[1.25rem]">{f.or}</h2><div className="mt-4 flex flex-wrap items-end gap-3"><div className="min-w-56 flex-1"><Field id="code" label={f.code} required minLength={8} maxLength={60} autoComplete="off" /></div><button className="btn btn-line" disabled={busy}>{f.join}</button></div><div className="mt-3"><ErrorNote>{err2}</ErrorNote></div></form></div>
  )
}
