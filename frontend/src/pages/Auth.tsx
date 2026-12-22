import { useQuery } from '@tanstack/react-query'
import { Eye, EyeSlash } from '@/components/icons'
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { LangSelect, usePage } from '@/components/Site'
import { api, queryClient } from '@/lib/api'
import { setLang, type Lang } from '@/lib/i18n'
import { explain, useLang, useWords } from '@/lib/words'

export function Field({ label, hint, id, ...p }: { label: string; hint?: string; id: string } & InputHTMLAttributes<HTMLInputElement>) { return <div><label htmlFor={id} className="label">{label}</label><input id={id} name={id} className="field" aria-describedby={hint ? id + '-h' : undefined} {...p} />{hint && <p id={id + '-h'} className="mt-1 text-[.9rem] text-ink-2">{hint}</p>}</div> }
export function Password({ label, hint, id, auto }: { label: string; hint?: string; id: string; auto: string }) {
  const w = useWords().auth, [s, set] = useState(false)
  return <div><label htmlFor={id} className="label">{label}</label><div className="relative"><input id={id} name={id} type={s ? 'text' : 'password'} required minLength={auto === 'new-password' ? 10 : undefined} maxLength={128} autoComplete={auto} aria-describedby={hint ? id + '-h' : undefined} className="field !pr-13" /><button type="button" onClick={() => set(!s)} aria-label={s ? w.hide : w.show} className="absolute inset-y-0 right-0 grid w-12 place-items-center">{s ? <EyeSlash size={22} /> : <Eye size={22} />}</button></div>{hint && <p id={id + '-h'} className="mt-1 text-[.9rem] text-ink-2">{hint}</p>}</div>
}
export const ErrorNote = ({ children }: { children: ReactNode }) => children ? <p role="alert" className="border-l-4 border-coral bg-coral-100 px-4 py-3 font-medium">{children}</p> : null

const safeNext = (n: string | null) => (n && n.startsWith('/app') ? n : '/app')
export default function Auth() {
  const { pathname } = useLocation(), w = useWords(), a = w.auth, lang = useLang(), nav = useNavigate(), [q] = useSearchParams(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sent, setSent] = useState<{ dev_reset_link?: string } | null>(null)
  const mode = pathname.slice(1) as 'login' | 'register' | 'forgot-password' | 'reset-password'
  const title = { login: a.login, register: a.register, 'forgot-password': a.forgotT, 'reset-password': a.resetT }[mode]
  usePage(title)
  const me = useQuery({ queryKey: ['me'], queryFn: () => api('/auth/me'), retry: false, enabled: mode === 'login' || mode === 'register' }), cfg = useQuery({ queryKey: ['config'], queryFn: () => api('/config') })
  if (me.isSuccess && me.data) return <Navigate to={safeNext(q.get('next'))} replace />

  const enter = (u: any) => { queryClient.clear(); queryClient.setQueryData(['me'], u); const l = u.preferences.language as Lang; (mode === 'login' && l !== lang ? setLang(l) : Promise.resolve()).then(() => nav(safeNext(q.get('next')), { replace: true })) }
  const run = async (f: () => Promise<void>) => { setErr(''); setBusy(true); try { await f() } catch (e) { setErr(explain(e)) } finally { setBusy(false) } }
  const signIn = (email: string, password: string) => run(async () => enter(await api('/auth/login', { body: { email, password } })))
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (mode === 'login') return signIn(f.email, f.password)
    run(async () => {
      if (mode === 'register') enter(await api('/auth/register', { body: { full_name: f.full_name, email: f.email, phone: f.phone || null, password: f.password, language: lang, accept_privacy: f.accept === 'on' } }))
      if (mode === 'forgot-password') setSent(await api('/auth/forgot-password', { body: { email: f.email } }))
      if (mode === 'reset-password') { await api('/auth/reset-password', { body: { token: q.get('token') ?? '', password: f.password } }); nav('/login?changed=1', { replace: true }) }
    })
  }
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block"><img src="/media/room-detail.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[25%_50%]" /></div>
      <main className="flex min-w-0 flex-col px-5 py-6 sm:px-12 lg:px-[clamp(3rem,6vw,7rem)]">
        <div className="flex items-center justify-between gap-3"><Link to="/" aria-label={w.nav.home} className="shrink-0"><Logo className="h-[1.65rem] xs:h-[1.9rem] sm:h-9" /></Link><LangSelect className="min-w-0" /></div>
        <div className="my-auto w-full max-w-md py-10">
          <h1 className="text-[clamp(1.9rem,3.4vw,2.7rem)]">{title}</h1>{mode === 'login' && <p className="mt-3 text-ink-2">{a.loginD}</p>}{mode === 'forgot-password' && !sent && <p className="mt-3 text-ink-2">{a.forgotD}</p>}
          {q.get('changed') && mode === 'login' && <p role="status" className="mt-5 border-l-4 border-plum-700 bg-plum-100 px-4 py-3">{a.resetOk}</p>}
          {sent && mode === 'forgot-password' ? <div className="mt-6 space-y-4" role="status"><p>{a.forgotOk}</p>{sent.dev_reset_link && <div className="bg-amber-100 p-4"><p>{a.devLink}</p><Link className="link mt-2 inline-block" to={'/reset-password?' + sent.dev_reset_link.split('?')[1]}>{a.openLink}</Link></div>}</div> : (
            <form key={mode} onSubmit={submit} className="mt-7 space-y-5">
              {mode === 'register' && <Field id="full_name" label={a.name} required minLength={2} maxLength={120} autoComplete="name" />}
              {mode !== 'reset-password' && <Field id="email" type="email" label={a.email} required autoComplete="email" inputMode="email" />}
              {mode === 'register' && <Field id="phone" type="tel" label={a.phone} hint={a.phoneH} autoComplete="tel" inputMode="tel" />}
              {mode !== 'forgot-password' && <Password id="password" label={mode === 'reset-password' ? a.newPass : a.password} hint={mode === 'login' ? undefined : a.passH} auto={mode === 'login' ? 'current-password' : 'new-password'} />}
              {mode === 'register' && <label className="flex min-h-11 items-start gap-3"><input type="checkbox" name="accept" required className="mt-1 h-6 w-6 shrink-0 accent-plum-700" /><span>{a.accept} <Link to="/privacy" target="_blank" className="link">{a.acceptL}</Link>.</span></label>}
              <ErrorNote>{err}</ErrorNote>
              <button className="btn btn-solid w-full" disabled={busy}>{{ login: a.signin, register: a.registerB, 'forgot-password': a.sendLink, 'reset-password': a.savePass }[mode]}</button>
            </form>)}
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2">{mode === 'login' ? <><Link to="/forgot-password" className="link">{a.forgot}</Link><span>{a.noAcc} <Link to="/register" className="link">{a.create}</Link></span></> : <span>{mode === 'register' && a.haveAcc} <Link to="/login" className="link">{mode === 'register' ? a.signin : a.back}</Link></span>}</p>
          {mode === 'login' && cfg.data?.demo && <div className="mt-9 border-t border-ink/25 pt-6"><h2 className="text-[1.15rem]">{a.demo}</h2><p className="mb-4 text-ink-2">{a.demoD}</p><div className="grid gap-2.5"><button type="button" disabled={busy} className="btn btn-soft" onClick={() => signIn('priya@mitram.demo', 'Mitram@Demo2026')}>{a.demoOwner}</button><button type="button" disabled={busy} className="btn btn-soft" onClick={() => signIn('rohan@mitram.demo', 'Mitram@Demo2026')}>{a.demoView}</button></div></div>}
        </div>
      </main>
    </div>
  )
}
