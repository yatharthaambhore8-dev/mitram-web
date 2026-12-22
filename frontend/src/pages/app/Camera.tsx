import { Eye } from '@/components/icons'
import { fill, useWords } from '@/lib/words'
import { Load, Title, useApp, useDo, useE, ViewOnly } from './ctx'

export default function Camera() {
  const w = useWords().app, c = w.cam, { can, elder, name, call, inCall } = useApp(), [run, busy] = useDo(), q = useE<any[]>('/robots')
  return <><Title sub={c.d}>{c.title}</Title><ViewOnly /><Load q={q}>{d => <section className="panel max-w-3xl !p-0 overflow-hidden"><div className="grid place-items-center gap-4 bg-plum-900 px-6 py-16 text-center text-white"><Eye size={52} aria-hidden /><p className="max-w-[40ch] text-[1.1rem]">{elder.camera_consent ? c.on : fill(c.asks, { name })}</p>{can && <button type="button" disabled={inCall || !d[0]?.online} className="btn bg-white text-plum-900 hover:bg-plum-100" onClick={() => call('camera')}>{c.start}</button>}{!d[0]?.online && <p className="text-plum-100">{d[0] ? w.today.robotOff : w.today.noRobot}</p>}</div><div className="p-6"><p>{c.indicator}</p>{can && <button type="button" disabled={busy} className="btn btn-soft btn-sm mt-4" onClick={() => elder.camera_consent ? run('/consent/camera/withdraw', { ok: w.saved }) : run('/consent/camera/request', { ok: c.asked })}>{elder.camera_consent ? c.off : c.askAlways}</button>}</div></section>}</Load></>
}
