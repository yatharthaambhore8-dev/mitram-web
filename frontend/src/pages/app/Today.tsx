import { Bell, ChatCircleText, CheckCircle, Phone, VideoCamera, WarningCircle } from '@/components/icons'
import { Link } from 'react-router-dom'
import { fill, useWords } from '@/lib/words'
import { clock, cx, day, dueToday, time, weekdayIndex, when } from '@/lib/util'
import { H2, Load, seen, Source, useApp, useE } from './ctx'

/** Today's reminders: the server's record when there is one, otherwise the schedule */
export function todayList(d: any) {
  const wd = weekdayIndex(), key = new Date().toDateString()
  return d.schedules.filter((s: any) => s.days.includes(wd) && !(s.end_date && new Date(s.end_date + 'T23:59:59+05:30') < new Date())).map((s: any) => { const at = dueToday(s.time_of_day), log = d.logs_today.find((l: any) => l.schedule_id === s.id && new Date(l.due_at).getTime() === at.getTime()); return { id: s.id + key, name: s.medication.name, dosage: s.medication.dosage, at, time: s.time_of_day, status: log?.status ?? (at > new Date() ? 'upcoming' : null), log } }).filter((x: any) => x.status).sort((a: any, b: any) => +a.at - +b.at)
}
export const STATUS: Record<string, string> = { taken: 'text-peacock-700', missed: 'text-coral', due: 'text-amber', snoozed: 'text-amber', skipped: 'text-ink-2', upcoming: 'text-ink-2' }
export default function Today() {
  const w = useWords().app, t = w.today, { name, can, call } = useApp(), q = useE('/overview')
  return <Load q={q}>{d => {
    const meds = todayList(d), next = meds.find((m: any) => m.status === 'due' || m.status === 'snoozed') ?? meds.find((m: any) => m.status === 'upcoming'), r = d.robot, n = d.open_alerts, tel = d.telemetry
    return (
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className={cx('rounded-2xl p-6 sm:p-8', n ? 'border-l-8 border-flame bg-coral-100' : 'bg-white')}><p className="text-ink-2">{day(new Date())}</p><h1 className="mt-1 flex items-center gap-3 text-[clamp(1.7rem,3.6vw,2.6rem)]">{n ? <WarningCircle weight="fill" className="shrink-0 text-coral" aria-hidden /> : <CheckCircle weight="fill" className="shrink-0 text-peacock-500" aria-hidden />}{n === 1 ? t.open1 : n ? fill(t.openN, { n: String(n) }) : t.calm}</h1>
            {n ? <><ul className="mt-3">{d.alerts.filter((a: any) => !a.acknowledged_at).slice(0, 3).map((a: any) => <li key={a.id} className="flex flex-wrap items-center gap-x-3 py-1"><b>{w.al.kind[a.kind as keyof typeof w.al.kind]}</b><span>{when(a.created_at)}</span>{a.source === 'simulated' && <Source s="simulated" />}</li>)}</ul><Link to="/app/alerts" className="btn btn-danger btn-sm mt-4"><Bell weight="fill" aria-hidden />{t.see}</Link></> : <p className="mt-2">{fill(t.calmD, { name })}</p>}
            {can && <div className="mt-6 flex flex-wrap gap-2.5"><button type="button" onClick={() => call('video')} className="btn btn-solid"><VideoCamera weight="fill" size={20} aria-hidden />{w.rob.kinds.video}</button><button type="button" onClick={() => call('voice')} className={cx('btn', n ? 'bg-white hover:bg-plaster' : 'btn-soft')}><Phone weight="fill" size={20} aria-hidden />{w.rob.kinds.voice}</button><Link to="/app/messages" className={cx('btn', n ? 'bg-white hover:bg-plaster' : 'btn-soft')}><ChatCircleText weight="fill" size={20} aria-hidden />{t.message}</Link></div>}</section>
          <section className="panel"><div className="flex items-baseline justify-between"><H2>{t.meds}</H2><Link to="/app/medicine" className="link">{w.nav.medicine}</Link></div>{!d.schedules.length ? <p>{t.noMeds} {can && <Link to="/app/medicine" className="link">{w.med.add}</Link>}</p> : <ul>{meds.map((m: any) => <li key={m.id} className="grid grid-cols-[5.4rem_1fr_auto] items-center gap-x-3 border-t border-ink/12 py-3 first:border-0"><span className="font-semibold tabular-nums">{clock(m.time)}</span><span><b>{m.name}</b><span className="block text-[.92rem] text-ink-2">{m.dosage}</span></span><span className={cx('text-right font-semibold', STATUS[m.status])}>{w.st[m.status as keyof typeof w.st]}{m.log?.acted_at && m.status === 'taken' && <span className="block text-[.85rem] font-normal text-ink-2">{time(m.log.acted_at)}</span>}</span></li>)}</ul>}</section>
        </div>
        <div className="space-y-6">
          <section className="panel"><H2>{t.next}</H2>{next ? <><p className="text-[2.3rem] font-semibold leading-tight tracking-tight tabular-nums">{clock(next.time)}</p><p className="mt-1"><b>{next.name}</b>, {next.dosage}</p></> : <p>{t.noneLeft}</p>}</section>
          <section className="panel"><H2>{w.nav.robot}</H2>{r ? <><p className="flex items-center gap-2.5 font-semibold"><span className={cx('h-3 w-3 rounded-full', r.online ? 'bg-peacock-500' : r.is_simulated ? 'bg-gold' : 'bg-clay')} aria-hidden />{r.online ? t.robotOn : r.is_simulated ? t.robotSim : t.robotOff}</p><p className="text-ink-2">{r.name}{!r.online && r.last_seen_at && <><br />{seen(t.seen, r.last_seen_at)}</>}</p>{tel?.battery != null && <div className="mt-4"><p className="flex items-center justify-between gap-2"><span>{w.dev.battery} <b className="tabular-nums">{tel.battery}%</b>{tel.charging && `, ${w.dev.charging}`}</span><Source s={tel.source} /></p><div className="mt-2 h-2.5 overflow-hidden rounded-full bg-plaster"><div className={cx('h-full rounded-full', tel.battery <= 20 && !tel.charging ? 'bg-coral' : 'bg-peacock-500')} style={{ width: `${tel.battery}%` }} /></div></div>}<Link to="/app/robot" className="link mt-4 inline-block">{w.rob.title}</Link></> : <><p>{t.noRobot}</p>{can && <Link to="/app/robot" className="btn btn-soft btn-sm mt-3">{t.addRobot}</Link>}</>}</section>
          <section className="panel"><div className="flex items-baseline justify-between"><H2>{t.recent}</H2><Link to="/app/activity" className="link">{w.nav.activity}</Link></div>{d.activities.length ? <ul>{d.activities.slice(0, 5).map((x: any) => <li key={x.id} className="flex justify-between gap-4 border-t border-ink/12 py-2.5 first:border-0"><span>{w.act.kind[x.kind as keyof typeof w.act.kind]}{x.note && <span className="block text-[.92rem] text-ink-2">{x.note}</span>}</span><span className="whitespace-nowrap text-ink-2">{when(x.occurred_at)}</span></li>)}</ul> : <p>{t.noRecent}</p>}{d.activities.some((x: any) => x.source === 'simulated') && <div className="mt-2"><Source s="simulated" /></div>}</section>
        </div>
      </div>
    )
  }}</Load>
}
