import { useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { seen } from './ctx'
import { useWords } from '@/lib/words'
import { cx, time, when } from '@/lib/util'
import { H2, Load, Source, Title, useE } from './ctx'

export default function Devices() {
  const w = useWords().app, d = w.dev, r = useE<any[]>('/robots'), t = useE<any[]>('/telemetry?hours=24'), h = useE<any[]>('/devices')
  return (
    <><Title>{d.title}</Title><Load q={r}>{rs => !rs.length ? <p className="panel max-w-xl">{w.today.noRobot}. <Link className="link" to="/app/robot">{w.today.addRobot}</Link></p> : <Load q={t}>{ts => { const b = rs[0], l = ts.at(-1), k = ts.filter(x => x.battery != null)
      return <div className="space-y-6"><dl className="grid overflow-hidden rounded-2xl bg-white sm:grid-cols-3 [&>div]:p-6 [&>div+div]:border-t [&>div+div]:border-ink/12 sm:[&>div+div]:border-l sm:[&>div+div]:border-t-0"><div><dt className="text-ink-2">{d.conn}, {b.name}</dt><dd className="text-[1.7rem] font-semibold">{b.online ? d.on : d.off}</dd><dd className="text-ink-2">{b.is_simulated ? w.today.robotSim : !b.online && seen(w.today.seen, b.last_seen_at)}</dd></div><div><dt className="text-ink-2">{d.battery}</dt><dd className={cx('text-[1.7rem] font-semibold tabular-nums', l?.battery <= 20 && !l?.charging && 'text-coral')}>{l?.battery != null ? `${l.battery}%` : '–'}</dd><dd className="text-ink-2">{l && l.charging != null && (l.charging ? d.charging : d.notCharging)}</dd></div><div><dt className="text-ink-2">{d.temp}</dt><dd className="text-[1.7rem] font-semibold tabular-nums">{l?.temperature_c != null ? `${l.temperature_c} °C` : '–'}</dd><dd>{l && <Source s={l.source} />} <span className="text-ink-2">{l && seen(d.updated, l.recorded_at)}</span></dd></div></dl>
        <section className="panel"><H2>{d.chart}</H2>{k.length > 1 ? <Chart k={k} /> : <p>{d.noData}</p>}</section></div> }}</Load>}</Load>
      <section className="panel mt-6"><div className="flex items-baseline justify-between"><H2>{d.connected}</H2><Link to="/app/home" className="link">{w.nav.home}</Link></div><Load q={h}>{l => l.length ? <ul>{l.map(x => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/12 py-2.5"><span><b>{x.name}</b> <span className="text-ink-2">{x.room}</span></span>{x.is_simulated && <Source s="simulated" />}</li>)}</ul> : <p>{w.none}</p>}</Load></section></>
  )
}
function Chart({ k }: { k: any[] }) {
  const d = useWords().app.dev, [i, set] = useState<number | null>(null), W = 800, H = 220, L = 46, R = 14, T = 12, B = 30, a = +new Date(k[0].recorded_at), z = +new Date(k.at(-1).recorded_at), X = (x: any) => L + ((+new Date(x.recorded_at) - a) / Math.max(1, z - a)) * (W - L - R), Y = (n: number) => T + (1 - n / 100) * (H - T - B)
  const move = (e: PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W; let m = 0; k.forEach((p, n) => { if (Math.abs(X(p) - x) < Math.abs(X(k[m]) - x)) m = n }); set(m) }
  const p = i != null ? k[i] : null
  return (
    <><div className="relative"><svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={`${d.chart}: ${k[0].battery}% – ${k.at(-1).battery}%`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => set(null)}>
      {[0, 50, 100].map(n => <g key={n}><line x1={L} x2={W - R} y1={Y(n)} y2={Y(n)} stroke="#d9ccd2" /><text x={L - 8} y={Y(n) + 5} textAnchor="end" fontSize="15" fill="#62525c">{n}%</text></g>)}
      {k.slice(1).map((x, n) => x.charging && <rect key={n} x={X(k[n])} y={H - B + 3} width={Math.max(1, X(x) - X(k[n]))} height="5" fill="#ffb11b" />)}
      <polyline points={k.map(x => `${X(x)},${Y(x.battery)}`).join(' ')} fill="none" stroke="#0f5650" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {[0, Math.floor(k.length / 2), k.length - 1].map((n, j) => <text key={j} x={X(k[n])} y={H - 4} fontSize="15" fill="#62525c" textAnchor={['start', 'middle', 'end'][j] as 'start'}>{time(k[n].recorded_at)}</text>)}
      {p && <g><line x1={X(p)} x2={X(p)} y1={T} y2={H - B} stroke="#62525c" /><circle cx={X(p)} cy={Y(p.battery)} r="6" fill="#0f5650" stroke="#fffdf8" strokeWidth="2" /></g>}</svg>
      {p && <div className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-[.9rem] text-white" style={{ left: `${Math.min(86, Math.max(14, (X(p) / W) * 100))}%` }}><b>{p.battery}%</b> {time(p.recorded_at)}{p.charging && `, ${d.charging}`}</div>}</div>
      <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[.92rem]"><span className="inline-flex items-center gap-2"><span className="h-1.5 w-6 bg-[#ffb11b]" aria-hidden />{d.charging}</span>{k.some(x => x.source === 'simulated') && <Source s="simulated" />}</p>
      <details className="mt-3"><summary className="link inline-flex min-h-11 cursor-pointer items-center">{d.table}</summary><div className="max-h-72 overflow-y-auto"><table className="w-full text-left"><thead><tr><th className="py-1">{d.time}</th><th>{d.battery}</th><th>{d.charging}</th></tr></thead><tbody>{[...k].reverse().map(x => <tr key={x.id} className="border-t border-ink/12"><td className="py-1">{when(x.recorded_at)}</td><td className="tabular-nums">{x.battery}%</td><td>{x.charging ? '✓' : '–'}</td></tr>)}</tbody></table></div></details></>
  )
}
