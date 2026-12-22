import { ArrowUp, Check, Checks, MicrophoneStage, SpeakerHigh, Stop, Trash } from '@/components/icons'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { phrasebook } from '@/locales/robot'
import { LANGS, type Lang } from '@/lib/i18n'
import { useWords } from '@/lib/words'
import { cx, when } from '@/lib/util'
import { Load, Switch, Title, useApp, useDo, useE, ViewOnly } from './ctx'

export default function Messages() {
  const w = useWords().app, m = w.msg, { can, elder, say } = useApp(), q = useE<any[]>('/messages'), rob = useE<any[]>('/robots'), [run, busy] = useDo(), [text, setText] = useState(''), [lang, setL] = useState<Lang>(elder.language), [loud, setLoud] = useState(false), end = useRef<HTMLDivElement>(null), [rec, setRec] = useState<{ r: MediaRecorder; at: number } | null>(null), [secs, setSecs] = useState(0), keep = useRef(true), [sp] = useSearchParams()
  useEffect(() => { end.current?.parentElement?.scrollTo({ top: 1e6 }) }, [q.data?.length])
  useEffect(() => { if (!rec) return; const t = setInterval(() => { const s = Math.floor((Date.now() - rec.at) / 1000); setSecs(s); if (s >= 55) rec.r.stop() }, 300); return () => clearInterval(t) }, [rec])
  useEffect(() => () => { if (rec && rec.r.state !== 'inactive') { keep.current = false; rec.r.stop() } }, [rec])
  const send = async (body: string, language: Lang) => { if (body.trim() && (await run('/messages', { body: { body: body.trim(), language, kind: loud ? 'announcement' : 'text' } }))) setText('') }
  const record = async () => {
    let s: MediaStream
    try { s = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch { return say(m.noMic, true) }
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(s, { mimeType: mime, audioBitsPerSecond: 32_000 }), parts: Blob[] = []; keep.current = true
    r.ondataavailable = e => parts.push(e.data)
    r.onstop = () => { s.getTracks().forEach(t => t.stop()); setRec(null); setSecs(0); if (!keep.current) return; const type = r.mimeType.split(';')[0], f = new FormData(); f.append('audio', new Blob(parts, { type }), 'voice'); f.append('language', elder.language); run('/messages/voice', { body: f }) }
    r.start(); setRec({ r, at: Date.now() })
  }
  useEffect(() => { if (sp.get('record') && can) document.getElementById('rec')?.focus() }, [sp, can])
  return (
    <><Title>{m.title}</Title><ViewOnly />{rob.data && !rob.data[0]?.online && <p className="mb-4 border-l-4 border-[#e09a12] bg-amber-100 px-4 py-3">{m.waiting}</p>}
      <div className={cx('grid gap-6', can && 'xl:grid-cols-[1.6fr_1fr]')}>
        <section className="panel flex h-[min(44rem,calc(100dvh-15rem))] min-h-[26rem] flex-col !p-0">
          <div className="flex-1 space-y-3 overflow-y-auto p-5" tabIndex={0} aria-label={m.title}><Load q={q}>{d => d.length ? <>{d.map(x => <Bubble key={x.id} x={x} id={elder.id} />)}</> : <p>{m.empty}</p>}</Load><div ref={end} /></div>
          {can && <div className="border-t border-ink/15 p-3 sm:p-4">{rec ? <div className="flex items-center gap-3" role="status"><span className="h-4 w-4 animate-pulse rounded-full bg-coral" aria-hidden /><span className="flex-1 font-semibold tabular-nums">0:{String(secs).padStart(2, '0')}</span><button type="button" className="btn btn-soft" aria-label={m.discard} onClick={() => { keep.current = false; rec.r.stop() }}><Trash size={20} /></button><button type="button" className="btn btn-danger" onClick={() => rec.r.stop()}><Stop weight="fill" aria-hidden />{m.stop}</button></div>
            : <form onSubmit={e => { e.preventDefault(); send(text, lang) }}><div className="flex items-end gap-2"><label className="sr-only" htmlFor="msg">{m.ph}</label><textarea id="msg" rows={1} value={text} maxLength={600} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text, lang) } }} placeholder={m.ph} className="field max-h-32 min-w-0 flex-1 resize-none [field-sizing:content]" />{text.trim() ? <button className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-peacock-700 text-white" aria-label={m.send} disabled={busy}><ArrowUp weight="bold" size={22} /></button> : <button id="rec" type="button" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-peacock-700 text-white" aria-label={m.record} title={m.record} onClick={record}><MicrophoneStage weight="fill" size={22} /></button>}</div>
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2"><span className="flex items-center gap-2.5"><Switch on={loud} onChange={setLoud} label={m.announce} />{m.announce}</span><select aria-label={w.set.lang} value={lang} onChange={e => setL(e.target.value as Lang)} className="min-h-11 rounded-[10px] bg-plaster px-3 font-semibold">{Object.entries(LANGS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div></form>}</div>}
        </section>
        {can && <section><h2 className="mb-2 text-[1.2rem]">{m.phrases}</h2><ul>{phrasebook.map(p => <li key={p.en}><button type="button" disabled={busy} onClick={() => send(p[elder.language as Lang], elder.language)} className="w-full border-b border-ink/20 py-3 text-left hover:bg-plaster/60"><b lang={elder.language}>{p[elder.language as Lang]}</b>{elder.language !== 'en' && <span className="block text-[.92rem] text-ink-2" lang="en">{p.en}</span>}</button></li>)}</ul></section>}
      </div></>
  )
}
function Bubble({ x, id }: { x: any; id: string }) {
  const m = useWords().app.msg, mine = x.sender === 'caregiver'
  return <div className={cx('max-w-[85%] rounded-2xl px-4 py-2.5', mine ? 'ml-auto rounded-br-sm bg-plum-100' : 'mr-auto w-fit rounded-bl-sm bg-plaster')}>{mine && <p className="text-[.85rem] text-ink-2">{x.sender_name}</p>}{x.kind === 'voice' ? <audio controls preload="none" src={`/api/elders/${id}/messages/${x.id}/audio`} className="my-1 w-full max-w-72" /> : <p lang={x.language} className="text-[1.08rem] break-words">{x.kind === 'announcement' && <SpeakerHigh weight="fill" className="mr-1.5 inline text-peacock-700" aria-hidden />}{x.body}</p>}<p className="mt-0.5 flex items-center justify-end gap-1.5 text-[.82rem] text-ink-2">{when(x.created_at)}{mine && <>, {x.heard_at ? m.heard : x.delivered_at ? m.delivered : m.sent}{x.heard_at || x.delivered_at ? <Checks weight="bold" className={x.heard_at ? 'text-peacock-700' : ''} aria-hidden /> : <Check weight="bold" aria-hidden />}</>}</p></div>
}
