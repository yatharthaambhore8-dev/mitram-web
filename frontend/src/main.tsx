import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Link, RouterProvider, useRouteError } from 'react-router-dom'
import Site, { usePage } from '@/components/Site'
import { queryClient } from '@/lib/api'
import { ready } from '@/lib/i18n'
import { PAGES, warm } from '@/lib/pages'
import { useWords } from '@/lib/words'
import './index.css'

// each path gets its own element, so moving from "login" to "register" starts with an empty form
const page = (path: string) => ({ path, lazy: async () => { const C = (await PAGES[path]()).default; return { element: <C key={path} /> } } })
function NotFound() { const w = useWords(); usePage(w.c.notFound); return <div className="wrap grid min-h-[70vh] place-content-center gap-6 pt-24 text-center"><h1 className="display-2">{w.c.notFound}</h1><Link to="/" className="btn btn-solid mx-auto">{w.c.goHome}</Link></div> }
function Broken() { const e = useRouteError(), w = useWords(); console.error(e); return <div className="wrap grid min-h-dvh place-content-center gap-6 text-center"><h1 className="display-2">{w.err.generic}</h1><button type="button" className="btn btn-solid mx-auto" onClick={() => location.reload()}>{w.c.retry}</button></div> }

const router = createBrowserRouter([
  { errorElement: <Broken />, HydrateFallback: () => <div className="min-h-dvh" />, children: [
    { element: <Site />, children: [...['/', '/about', '/robot', '/care-connect', '/how-it-works', '/technology', '/demonstration', '/team', '/privacy'].map(page), { path: '*', element: <NotFound /> }] },
    ...['/login', '/register', '/forgot-password', '/reset-password', '/app/*', '/device'].map(page),
  ] },
])
warm(location.pathname.startsWith('/app') ? '/app/*' : location.pathname) // do not wait for the dictionary before asking for the page
ready.then(() => createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider></StrictMode>))
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', async () => {
  try {
    await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready
    // files that arrived before the worker took over, so even the first visit works offline afterwards
    const seen = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && /\/(assets|media)\//.test(u) && !u.endsWith('.mp4'))
    await (await caches.open('mitram-v3')).addAll([...new Set(seen)])
  } catch { /* offline support is optional */ }
})
