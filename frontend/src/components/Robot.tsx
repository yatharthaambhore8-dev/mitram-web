// The round robot screens. The website demonstrations and the real robot interface (/device) use the same components.
import { BatteryCharging, BatteryLow, Check, MicrophoneStage, Phone, PhoneDisconnect, Pill, SpeakerHigh, VideoCamera, WifiSlash } from '@/components/icons'
import type { CSSProperties, ReactNode } from 'react'
import type { RobotWords } from '@/locales/robot'
import { cx } from '@/lib/util'

// green answers and confirms, red ends or calls for help, amber talks
const G = '#0f5650', T = '#bf301b', B = '#9c5a05'
const z = (n: number): CSSProperties => ({ fontSize: `${n}cqw` })

type BtnProps = { color: string; label: string; size?: number; press?: boolean; onClick?: () => void; children: ReactNode }
function Round({ color, label, size = 19, press, onClick, children }: BtnProps) {
  const style = { background: color, width: `${size}cqw`, height: `${size}cqw`, fontSize: `${size * 0.48}cqw` }
  return (
    <div className="flex flex-col items-center" style={{ gap: '1.4cqw' }}>
      {onClick ? <button type="button" onClick={onClick} aria-label={label} style={style}>{children}</button> : <span className={cx('fake', press && 'press')} style={style}>{children}</span>}
      <span aria-hidden={!!onClick} style={z(4.9)} className="font-semibold">{label}</span>
    </div>
  )
}
function Wide({ color = G, text = '#fffdf8', press, onClick, children, size = 6.2 }: { color?: string; text?: string; press?: boolean; onClick?: () => void; children: ReactNode; size?: number }) {
  const style = { background: color, color: text, fontSize: `${size}cqw`, padding: '3cqw 6.5cqw', borderRadius: '99cqw', minHeight: '13cqw' }
  return onClick ? <button type="button" className="font-bold" onClick={onClick} style={style}>{children}</button> : <span className={cx('fake font-bold', press && 'press')} style={style}>{children}</span>
}

export function HomeView({ w, greet, clock, date, next, battery, charging, offline, onCall, onTalk, onHelp, children }: { w: RobotWords; greet: string; clock: string; date?: string; next?: { name: string; at: string } | null; battery?: number | null; charging?: boolean | null; offline?: boolean; onCall?: () => void; onTalk?: () => void; onHelp?: () => void; children?: ReactNode }) {
  return (
    <div className="rs-in" style={{ padding: '5cqw 9cqw 4cqw' }}>
      {children}
      <p className="font-semibold" style={z(6)}>{greet}</p>
      <p className="font-semibold tabular-nums" style={{ fontSize: '20cqw', lineHeight: 1.02, letterSpacing: '-.04em' }}>{clock}</p>
      {date && !offline && <p style={{ ...z(4.4), color: '#62525c' }}>{date}</p>}
      <p className="pill inline-flex items-center" style={{ ...z(offline ? 4 : 4.5), gap: '1.6cqw', background: offline ? '#fde5df' : '#eee7ea', padding: '1.5cqw 4cqw', margin: '2.6cqw 0 3.2cqw', maxWidth: '78cqw' }}>
        {offline ? <><WifiSlash weight="bold" className="shrink-0" />{w.offline}</> : next ? <><Pill weight="bold" className="shrink-0" /><span className="truncate"><b>{next.name}</b> {next.at}</span></> : w.allDone}
      </p>
      <div className="flex" style={{ gap: '5cqw' }}>
        <Round color={G} label={w.call} onClick={onCall}><VideoCamera weight="fill" /></Round>
        <Round color={B} label={w.talk} onClick={onTalk}><MicrophoneStage weight="fill" /></Round>
        <Round color={T} label={w.help} onClick={onHelp}><b style={z(5.6)}>SOS</b></Round>
      </div>
      {battery != null && <p className="tabular-nums" style={{ ...z(3.8), color: battery <= 20 && !charging ? T : '#62525c', marginTop: '1cqw' }}>{w.battery} {battery}%{charging ? ` · ${w.charging}` : ''}</p>}
    </div>
  )
}
export function RingView({ w, title, face, press, voice, onAccept, onDecline }: { w: RobotWords; title: string; face?: ReactNode; press?: boolean; voice?: boolean; onAccept?: () => void; onDecline?: () => void }) {
  return (
    <div className="rs-in">
      <div className="relative shrink-0" style={{ width: '27cqw', height: '27cqw', marginBottom: '3.4cqw' }}>
        {[0, 1].map(i => <span key={i} className="absolute inset-0 rounded-full" style={{ border: `.8cqw solid ${G}`, animation: `ring 2.4s ${i * 1.2}s ease-out infinite` }} />)}
        <div className="relative grid h-full w-full place-items-center overflow-hidden rounded-full" style={{ background: '#cba9b8', fontSize: '14cqw' }}>{face ?? <Phone weight="fill" color={G} />}</div>
      </div>
      <p className="font-bold" style={{ ...z(7.4), marginBottom: '4.5cqw' }}>{title}</p>
      <div className="flex" style={{ gap: '12cqw' }}>
        <Round size={21} color={T} label={w.decline} onClick={onDecline}><PhoneDisconnect weight="fill" /></Round>
        <Round size={21} color={G} label={w.accept} press={press} onClick={onAccept}>{voice ? <Phone weight="fill" /> : <VideoCamera weight="fill" />}</Round>
      </div>
    </div>
  )
}
export function CallView({ w, title, sub, children, onEnd }: { w: RobotWords; title: string; sub?: string; children?: ReactNode; onEnd?: () => void }) {
  return (
    <>
      <div className="absolute inset-0 bg-[#2b1a25] [&>*]:h-full [&>*]:w-full [&>video]:object-cover">{children}</div>
      <div className="absolute inset-x-0 flex flex-col items-center" style={{ top: '7cqw' }}><span className="pill text-center font-semibold text-white" style={{ ...z(4.6), background: 'rgb(42 40 37 / .78)', padding: '1.4cqw 4.5cqw', maxWidth: '62cqw' }}>{title}{sub && <span className="block font-normal" style={z(4)}>{sub}</span>}</span></div>
      <div className="absolute inset-x-0 flex justify-center" style={{ bottom: '6cqw' }}>
        {onEnd ? <button type="button" onClick={onEnd} aria-label={w.end} style={{ background: T, width: '19cqw', height: '19cqw', fontSize: '9cqw', border: '.7cqw solid #fffdf8' }}><PhoneDisconnect weight="fill" /></button> : <span className="fake" style={{ background: T, width: '17cqw', height: '17cqw', fontSize: '8cqw', border: '.7cqw solid #fffdf8' }}><PhoneDisconnect weight="fill" /></span>}
      </div>
    </>
  )
}
export function MedView({ w, name, dose, how, at, press, onTaken, onLater }: { w: RobotWords; name: string; dose: string; how: string; at?: string; press?: boolean; onTaken?: () => void; onLater?: () => void }) {
  return (
    <div className="rs-in" style={{ background: '#ffefcc' }}>
      <p className="inline-flex items-center font-semibold" style={{ ...z(5.4), gap: '1.6cqw' }}><Pill weight="fill" color={T} />{w.medTime}{at && `, ${at}`}</p>
      <p className="font-bold break-words" style={{ fontSize: `${name.length > 14 ? 8.6 : 11.4}cqw`, lineHeight: 1.12, margin: '3cqw 0 1.4cqw', maxWidth: '78cqw' }}>{name}</p>
      <p style={{ ...z(6), marginBottom: '5cqw' }}>{dose}<br />{how}</p>
      <div className="flex flex-col items-center" style={{ gap: '2.4cqw' }}><Wide press={press} onClick={onTaken}>{w.taken}</Wide><Wide size={5} color="#ffd98a" text="#2b1a25" onClick={onLater}>{w.later}</Wide></div>
    </div>
  )
}
export function DoneView({ title, sub, icon }: { title: string; sub?: ReactNode; icon?: ReactNode }) {
  return <div className="rs-in" style={{ background: '#dcebe7' }}><span className="grid place-items-center rounded-full" style={{ width: '27cqw', height: '27cqw', background: G, color: '#fffdf8', fontSize: '15cqw', marginBottom: '5cqw' }}>{icon ?? <Check weight="bold" />}</span><p className="font-bold" style={z(8.6)}>{title}</p>{sub && <div style={{ ...z(5.2), marginTop: '2cqw' }}>{sub}</div>}</div>
}
export function BatteryView({ w, pct, charging }: { w: RobotWords; pct: number; charging?: boolean }) {
  return (
    <div className="rs-in" style={{ background: charging ? '#dcebe7' : '#fde5df' }}>
      <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="44" fill="none" stroke="#2b1a25" strokeOpacity=".1" strokeWidth="3.4" /><circle cx="50" cy="50" r="44" fill="none" stroke={charging ? G : T} strokeWidth="3.4" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct} 100`} style={{ transition: 'stroke-dasharray 1.4s var(--ease-calm)' }} /></svg>
      <span style={{ fontSize: '17cqw', color: charging ? G : T }}>{charging ? <BatteryCharging weight="fill" /> : <BatteryLow weight="fill" />}</span>
      <p className="font-bold tabular-nums" style={{ fontSize: '19cqw', lineHeight: 1.05 }}>{pct}%</p><p className="font-semibold" style={{ ...z(6), marginTop: '1.5cqw', maxWidth: '60cqw' }}>{charging ? w.charging : w.plug}</p>
    </div>
  )
}
export function MessageView({ w, from, body, playing, press, onListen, onOk, onReply }: { w: RobotWords; from: string; body: string; playing?: boolean; press?: boolean; onListen?: () => void; onOk?: () => void; onReply?: (s: string) => void }) {
  return (
    <div className="rs-in">
      <p style={{ ...z(4.8), color: '#62525c' }}>{from}</p>
      {playing ? <Wave /> : !body && <span style={{ height: '5cqw' }} />}
      {body && <p className="font-bold" style={{ fontSize: `${body.length > 90 ? 4.8 : body.length > 45 ? 6 : 7.4}cqw`, margin: '3cqw 0 4cqw', lineHeight: 1.35, maxHeight: '36cqw', overflowY: body.length > 90 ? 'auto' : undefined }}>{body}</p>}
      {onListen && !playing && <Wide size={5.4} color={B} onClick={onListen}><span className="inline-flex items-center gap-[1.5cqw]"><SpeakerHigh weight="fill" />{w.listen}</span></Wide>}
      <div className="flex flex-wrap justify-center" style={{ gap: '2cqw', marginTop: '3cqw' }}>{w.replies.map((r, i) => <Wide key={r} size={4.8} color={i ? '#eee7ea' : G} text={i ? '#2b1a25' : '#fffdf8'} press={press && !i} onClick={onReply && (() => onReply(r))}>{r}</Wide>)}</div>
      {onOk && <button type="button" onClick={onOk} className="font-semibold underline" style={{ ...z(4.8), color: '#2b1a25', marginTop: '2cqw', minHeight: '9cqw', padding: '0 4cqw' }}>{w.ok}</button>}
    </div>
  )
}
export function AskView({ text, yes, no, note, danger, onYes, onNo }: { text: string; yes: string; no: string; note?: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  return <div className="rs-in"><p className="font-bold" style={{ fontSize: `${text.length > 60 ? 5.6 : 8}cqw`, marginBottom: '5cqw' }}>{text}</p><div className="flex" style={{ gap: '4cqw' }}><Wide color="#e4d9de" text="#2b1a25" onClick={onNo}>{no}</Wide><Wide color={danger ? T : G} onClick={onYes}>{yes}</Wide></div>{note && <p style={{ ...z(4.4), marginTop: '4cqw' }}>{note}</p>}</div>
}
export const Wave = ({ color = G, n = 15 }: { color?: string; n?: number }) => <div className="flex items-center justify-center" style={{ gap: '1.4cqw', height: '14cqw', margin: '3cqw 0' }} aria-hidden>{Array.from({ length: n }, (_, i) => <span key={i} style={{ width: '1.6cqw', height: `${35 + 65 * Math.abs(Math.sin(i * 1.7))}%`, background: color, borderRadius: 9, animation: `bar ${0.7 + (i % 4) * 0.13}s ${i * 0.06}s ease-in-out infinite` }} />)}</div>

/** The robot itself (Blender render) with a live screen */
export function RobotFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('relative aspect-[10/13]', className)}><img src="/media/robot-front.webp" alt="" width={800} height={1040} decoding="async" className="h-full w-full" /><div className="absolute" style={{ left: '24.7%', width: '50.6%', top: '24.5%' }}><div className="rs">{children}</div></div></div>
}
/** The robot in the hall. The picture always keeps the screen in the middle of the pane. */
export function Hall({ children, evening, zoom = 1.55, className }: { children: ReactNode; evening?: boolean; zoom?: number; className?: string }) {
  return (
    <div className={cx('relative overflow-hidden', className)} style={{ containerType: 'size' }}>
      <div className="absolute left-1/2 top-1/2 aspect-[4/3]" style={{ width: `calc(max(100cqw, 133.4cqh) * ${zoom})`, transform: 'translate(-50%, -54.5%)' }}>
        <img src="/media/stage-morning.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full" /><img src="/media/stage-evening.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full transition-opacity duration-[1400ms]" style={{ opacity: evening ? 1 : 0 }} />
        <div className="absolute" style={{ left: '41.55%', width: '16.9%', top: '41.4%' }}><div className="rs">{children}</div></div>
      </div>
    </div>
  )
}
