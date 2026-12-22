import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { api, queryClient } from '@/lib/api'
import type { Realtime } from '@/lib/realtime'
import { explain, fill, useWords } from '@/lib/words'
import { ago, cx } from '@/lib/util'
import type { CallKind } from '@/lib/call'

export type Ctx = { me: any; elder: any; elders: any[]; rt: Realtime; can: boolean; owner: boolean; name: string; say: (m: string, bad?: boolean) => void; call: (k: CallKind) => void; inCall: boolean; pick: (id: string) => void }
export const C = createContext<Ctx>(null as never)
export const useApp = () => useContext(C)
export const refresh = (id: string) => queryClient.invalidateQueries({ queryKey: ['e', id] })

/** Reads /elders/{current}/path. Everything under this key is refreshed when the server reports a change. */
export function useE<T = any>(path: string, opts: { enabled?: boolean } = {}) { const { elder } = useApp(); return useQuery<T>({ queryKey: ['e', elder.id, path], queryFn: () => api(`/elders/${elder.id}${path}`), ...opts }) }
/** Runs a change, shows any problem in words, refreshes the data. Returns undefined when it failed. */
export function useDo() {
  const { elder, say } = useApp(), [busy, setBusy] = useState(false)
  const run = async <T = any,>(path: string, o: { method?: string; body?: unknown; ok?: string } = {}): Promise<T | undefined> => { setBusy(true); try { const r = await api<T>(`/elders/${elder.id}${path}`, { method: o.method ?? 'POST', body: o.body }); await refresh(elder.id); if (o.ok) say(o.ok); return (r ?? true) as T } catch (e) { say(explain(e), true) } finally { setBusy(false) } }
  return [run, busy] as const
}
export function Load<T>({ q, children }: { q: UseQueryResult<T>; children: (d: T) => ReactNode }) {
  const w = useWords()
  if (q.data !== undefined) return <>{children(q.data)}</>
  if (q.isError) return <div role="alert" className="panel"><p>{explain(q.error)}</p><button type="button" className="btn btn-soft btn-sm mt-3" onClick={() => q.refetch()}>{w.c.retry}</button></div>
  return <p className="py-8 text-ink-2" role="status">{w.c.loading}</p>
}
export const Title = ({ children, sub, action }: { children: ReactNode; sub?: ReactNode; action?: ReactNode }) => <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div><h1 className="text-[clamp(1.7rem,3vw,2.3rem)]">{children}</h1>{sub && <p className="mt-1.5 max-w-[62ch] text-ink-2">{sub}</p>}</div>{action}</div>
export const H2 = ({ children, className }: { children: ReactNode; className?: string }) => <h2 className={cx('mb-3 text-[1.2rem]', className)}>{children}</h2>
/** Says where a record came from. Simulated data is always marked. */
export function Source({ s }: { s: string }) { const w = useWords().app.src; return <span className={cx('inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[.8rem] font-semibold', s === 'simulated' ? 'bg-amber-100 text-[#6b4406]' : 'bg-plaster text-ink-2')}>{w[s as keyof typeof w] ?? s}</span> }
export function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) { return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={cx('relative h-9 w-16 shrink-0 rounded-full border-2 transition-colors', on ? 'border-peacock-700 bg-peacock-700' : 'border-ink/45 bg-white')}><span className={cx('absolute left-1 top-1 h-6 w-6 rounded-full transition-[transform,background-color] duration-300 ease-[var(--ease-spring)]', on ? 'translate-x-7 bg-white' : 'bg-ink/60')} /></button> }
export const Select = ({ id, label, children, ...p }: { id: string; label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) => <div><label htmlFor={id} className="label">{label}</label><select id={id} name={id} className="field" {...p}>{children}</select></div>
export function ViewOnly() { const { can } = useApp(), w = useWords().app; return can ? null : <p className="mb-5 border-l-4 border-plum-500 bg-plum-100 px-4 py-3">{w.viewOnly}</p> }
export const seen = (w: string, d?: string | null) => (d ? fill(w, { ago: ago(d) }) : '')
/** Two-step button for anything that cannot be undone */
export function Sure({ label, q, yes, onYes, className }: { label: string; q: string; yes: string; onYes: () => void; className?: string }) { const [o, set] = useState(false), w = useWords().app; return o ? <div role="alertdialog" aria-label={q} className="basis-full border-l-4 border-coral bg-coral-100 p-4"><p>{q}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" autoFocus className="btn btn-danger btn-sm" onClick={() => { set(false); onYes() }}>{yes}</button><button type="button" className="btn btn-sm bg-white" onClick={() => set(false)}>{w.cancel}</button></div></div> : <button type="button" className={cx('btn btn-soft btn-sm', className)} onClick={() => set(true)}>{label}</button> }
