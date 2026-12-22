import { useQuery } from '@tanstack/react-query'
import { SpeakerHigh } from '@/components/icons'
import { useState } from 'react'
import { phrasebook } from '@/locales/robot'
import { api } from '@/lib/api'
import { LANGS, type Lang } from '@/lib/i18n'
import { useLang, useWords } from '@/lib/words'
import { canSpeak, speak } from '@/lib/util'
import { H2, Select, Title, useApp, useDo, ViewOnly } from './ctx'

export default function Translation() {
  const w = useWords().app, t = w.tr, { can, elder, say } = useApp(), [from, setFrom] = useState<Lang>(useLang()), [to, setTo] = useState<Lang>(elder.language), [run, busy] = useDo(), cfg = useQuery({ queryKey: ['config'], queryFn: () => api('/config') }), [txt, setTxt] = useState(''), [res, setRes] = useState(''), opts = Object.entries(LANGS).map(([k, n]) => <option key={k} value={k}>{n}</option>)
  const hear = (s: string) => (canSpeak(to) ? speak(s, to) : say(t.noVoice, true)), send = (body: string) => run('/messages', { body: { body, language: to, kind: 'announcement' }, ok: w.msg.sent })
  return (
    <><Title sub={t.d}>{t.title}</Title><ViewOnly /><div className="mb-6 grid max-w-xl grid-cols-2 gap-4"><Select id="from" label={t.from} value={from} onChange={e => setFrom(e.target.value as Lang)}>{opts}</Select><Select id="to" label={t.to} value={to} onChange={e => setTo(e.target.value as Lang)}>{opts}</Select></div>
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]"><ul className="panel !py-2">{phrasebook.map(p => <li key={p.en} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ink/12 py-4 last:border-0"><div className="min-w-56 flex-1"><p lang={to} className="text-[1.15rem] font-bold">{p[to]}</p>{from !== to && <p lang={from} className="text-ink-2">{p[from]}</p>}</div><button type="button" className="btn btn-soft btn-sm" aria-label={`${t.hear}: ${p[to]}`} onClick={() => hear(p[to])}><SpeakerHigh weight="fill" size={19} /></button>{can && <button type="button" disabled={busy} className="btn btn-solid btn-sm" onClick={() => send(p[to])}>{t.send}</button>}</li>)}</ul>
        <section className="panel self-start"><H2>{t.free}</H2>{cfg.data?.translation ? can && <form onSubmit={async e => { e.preventDefault(); const r = await run('/translate', { body: { text: txt, source: from, target: to } }); if (r) setRes(r.text) }}><textarea aria-label={t.free} className="field" rows={3} required maxLength={600} value={txt} onChange={e => setTxt(e.target.value)} /><button className="btn btn-solid btn-sm mt-3" disabled={busy || from === to}>{t.go}</button>{res && <div className="mt-5"><textarea aria-label={t.to} lang={to} className="field font-semibold" rows={3} value={res} onChange={e => setRes(e.target.value)} /><p className="my-2 text-[.92rem] text-ink-2">{t.check}</p><button type="button" className="btn btn-solid btn-sm" disabled={busy || !res.trim()} onClick={() => send(res)}>{t.send}</button></div>}</form> : <p>{t.freeOff}</p>}<p className="mt-4 border-t border-ink/15 pt-4 text-ink-2">{t.limits}</p></section></div></>
  )
}
