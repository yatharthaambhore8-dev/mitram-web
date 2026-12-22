import { useEffect, useState, useSyncExternalStore } from 'react'
import i18n, { LOCALE, locale, type Lang } from './i18n'

const TZ = 'Asia/Kolkata'
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')
export const time = (d: string | Date, l = locale()) => new Intl.DateTimeFormat(l, { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(new Date(d))
export const day = (d: string | Date, l = locale()) => new Intl.DateTimeFormat(l, { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(d))
export const dayKey = (d: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(d))
export const when = (d: string | Date) => { const k = dayKey(d), t = time(d); return k === dayKey(new Date()) ? t : `${new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', timeZone: TZ }).format(new Date(d))}, ${t}` }
export function ago(d: string | Date) {
  const s = (new Date(d).getTime() - Date.now()) / 1000, f = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' })
  const [v, u] = Math.abs(s) < 3600 ? [s / 60, 'minute'] : Math.abs(s) < 86400 ? [s / 3600, 'hour'] : [s / 86400, 'day']
  return f.format(Math.round(v as number), u as Intl.RelativeTimeFormatUnit)
}
/** "08:30:00" -> "8:30 am" in the given language */
export const clock = (t: string, l = locale()) => time(`2026-01-01T${t.slice(0, 5)}:00+05:30`, l)
export const weekdays = () => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + i))))

/** Today's occurrence of an Indian-time reminder */
export const dueToday = (t: string) => new Date(`${dayKey(new Date())}T${t.slice(0, 5)}:00+05:30`)
export const weekdayIndex = (d = new Date()) => (new Date(`${dayKey(d)}T12:00:00Z`).getUTCDay() + 6) % 7

const media = (q: string) => ({ sub: (f: () => void) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, get: () => matchMedia(q).matches })
const rm = media('(prefers-reduced-motion: reduce)')
export const useCalm = () => useSyncExternalStore(rm.sub, rm.get) || document.documentElement.classList.contains('calm')
export const useWide = (q = '(min-width: 64rem)') => { const [m] = useState(() => media(q)); return useSyncExternalStore(m.sub, m.get) }
export const lowData = () => { const c = (navigator as any).connection; return !!c && (c.saveData || ['slow-2g', '2g', '3g'].includes(c.effectiveType)) }

export function useInView<T extends Element>(margin = '0px', once = true) {
  const [el, ref] = useState<T | null>(null), [seen, set] = useState(false)
  useEffect(() => { if (!el) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); if (once) o.disconnect() } else if (!once) set(false) }, { rootMargin: margin }); o.observe(el); return () => o.disconnect() }, [el, margin, once])
  return [ref, seen] as const
}

// Speech uses the voices installed on the device. Marathi falls back to Hindi, which shares the script.
export const canSpeak = (l: Lang) => 'speechSynthesis' in window && speechSynthesis.getVoices().some(v => v.lang.replace('_', '-').startsWith(l) || (l === 'mr' && v.lang.startsWith('hi')))
export function speak(text: string, l: Lang = i18n.language as Lang): Promise<void> {
  return new Promise(done => {
    if (!('speechSynthesis' in window)) return done()
    const vs = speechSynthesis.getVoices(), pick = (c: string) => vs.find(v => v.lang.replace('_', '-').startsWith(c)), u = new SpeechSynthesisUtterance(text)
    const v = pick(LOCALE[l]) ?? pick(l) ?? (l === 'mr' ? pick('hi') : undefined); if (v) u.voice = v
    u.lang = v?.lang ?? LOCALE[l]; u.rate = 0.88; u.onend = u.onerror = () => done(); speechSynthesis.cancel(); speechSynthesis.speak(u); setTimeout(done, 20_000)
  })
}
/** Object.groupBy, written out because older Android browsers do not have it */
export function group<T>(l: T[], f: (x: T) => string): [string, T[]][] { const m = new Map<string, T[]>(); for (const x of l) { const k = f(x); if (m.has(k)) m.get(k)!.push(x); else m.set(k, [x]) } return [...m] }
