import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { fill, useWords } from '@/lib/words'
import { ago, when } from '@/lib/util'
import { H2, Load, Source, Title, useApp, useDo, useE, ViewOnly } from './ctx'

function Map({ lat, lng, r }: { lat: number; lng: number; r: number }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => { let m: any, dead = false; import('leaflet').then(({ default: L }) => { if (dead || !el.current) return; m = L.map(el.current, { scrollWheelZoom: false }).setView([lat, lng], 15); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m); L.circle([lat, lng], { radius: Math.max(r, 25), color: '#0f5650', fillOpacity: 0.15 }).addTo(m); L.circleMarker([lat, lng], { radius: 9, color: '#fffdf8', weight: 3, fillColor: '#0f5650', fillOpacity: 1 }).addTo(m) }); return () => { dead = true; m?.remove() } }, [lat, lng, r])
  return <div ref={el} className="h-[26rem] w-full" />
}
export default function Location() {
  const w = useWords().app, l = w.loc, { can, name } = useApp(), q = useE('/location'), [run, busy] = useDo(), [show, setShow] = useState(false)
  return (
    <><Title sub={l.robotIs}>{l.title}</Title><ViewOnly /><Load q={q}>{d => !d.consent ? <section className="panel max-w-2xl"><p className="text-[1.1rem]">{fill(l.off, { name })}</p>{can && <button type="button" disabled={busy} className="btn btn-solid mt-5" onClick={() => run('/consent/location/request', { ok: w.cam.asked })}>{w.set.ask}</button>}</section> : (
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <section className="panel">{d.last ? show ? <Map lat={d.last.lat} lng={d.last.lng} r={d.last.accuracy_m ?? 0} /> : <div className="grid h-64 place-content-center gap-3 rounded-2xl bg-plum-100 p-5 text-center"><button type="button" className="btn btn-solid mx-auto" onClick={() => setShow(true)}>{l.showMap}</button><p className="text-[.92rem]">{l.mapNote}</p></div> : <p>{l.none}</p>}</section>
        <div className="space-y-6"><section className="panel"><H2>{l.last}</H2>{d.last ? <><p className="text-[1.3rem] font-semibold">{ago(d.last.recorded_at)}</p><p className="text-ink-2">{when(d.last.recorded_at)}{d.last.accuracy_m != null && <><br />{fill(l.acc, { n: String(Math.round(d.last.accuracy_m)) })}</>}</p><p className="mt-2"><Source s={d.last.source} /></p><a className="link mt-4 inline-block" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${d.last.lat}&mlon=${d.last.lng}#map=16/${d.last.lat}/${d.last.lng}`}>{l.openMap}</a></> : <p>{l.none}</p>}{can && <div className="mt-5 flex flex-wrap gap-2.5"><button type="button" disabled={busy} className="btn btn-solid btn-sm" onClick={() => run('/location/refresh', { ok: l.asked })}>{l.refresh}</button><button type="button" disabled={busy} className="btn btn-soft btn-sm" onClick={() => run('/consent/location/withdraw', { ok: w.saved })}>{w.set.withdraw}</button></div>}</section>
          {d.history.length > 1 && <section className="panel"><H2>{l.history}</H2><ul>{d.history.slice(1, 8).map((x: any) => <li key={x.id} className="flex justify-between border-t border-ink/12 py-2"><span>{when(x.recorded_at)}</span><Source s={x.source} /></li>)}</ul></section>}</div>
      </div>)}</Load></>
  )
}
