// The 3D viewer is large, so the page shows first and the viewer arrives when the reader gets near it. The box keeps its size meanwhile.
import { lazy, Suspense, type ComponentProps } from 'react'
import { useInView } from '@/lib/util'
import { useWords } from '@/lib/words'
import type * as Full from './Robot3D'

export type { Pose } from './Robot3D'
const load = () => import('./Robot3D'), Canvas = lazy(() => load().then(m => ({ default: m.RobotCanvas }))), Parts = lazy(() => load().then(m => ({ default: m.Explorer })))
const Wait = () => { const w = useWords(); return <p role="status" className="grid h-full place-items-center font-semibold">{w.c.loading}</p> }
export function RobotCanvas(p: ComponentProps<typeof Full.RobotCanvas>) { const [ref, near] = useInView<HTMLDivElement>('100% 0px'); return <div ref={ref} className="absolute inset-0">{near && <Suspense fallback={<Wait />}><Canvas {...p} /></Suspense>}</div> }
export function Explorer() { const [ref, near] = useInView<HTMLDivElement>('100% 0px'); return <div ref={ref} className="min-h-[68svh] bg-peacock-100 lg:min-h-[88svh]">{near && <Suspense fallback={<Wait />}><Parts /></Suspense>}</div> }
