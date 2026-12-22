import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode, type RefObject } from 'react'
import { cx, useInView } from '@/lib/util'

/* All movement is CSS on transform and opacity, so the browser runs it away from the page's own work.
   Scroll effects use CSS scroll timelines (index.css); browsers without them, and people who prefer less motion, get the finished picture. */

/** Words rise from behind a line, once. Screen readers get the plain sentence. */
export function Headline({ text, as: As = 'h2', className, delay = 0, now }: { text: string; as?: ElementType; className?: string; delay?: number; now?: boolean }) {
  const [ref, seen] = useInView<HTMLElement>('0px 0px -12% 0px')
  return (
    <As ref={ref} className={cx('headline', (now || seen) && 'is-in', className)} style={{ '--d': `${delay}s` } as CSSProperties}><span className="sr-only">{text}</span>
      <span key={text} aria-hidden>{text.split(' ').map((s, i) => <Fragment key={i}><span className="word"><span style={{ '--i': i } as CSSProperties}>{s}</span></span>{' '}</Fragment>)}</span>
    </As>
  )
}
/** Crossfade when `id` changes */
export function Swap({ id, children, className }: { id: string | number; children: ReactNode; className?: string }) {
  const kept = useRef<ReactNode>(children), [s, set] = useState<{ id: string | number; out: { id: string | number; node: ReactNode } | null }>({ id, out: null })
  if (s.id !== id) set({ id, out: { id: s.id, node: kept.current } })
  useLayoutEffect(() => { kept.current = children })
  useEffect(() => { if (!s.out) return; const t = setTimeout(() => set(x => ({ ...x, out: null })), 460); return () => clearTimeout(t) }, [s])
  const layer = 'absolute inset-0'
  return <>{s.out && s.out.id !== id && <div key={s.out.id} aria-hidden className={cx(layer, 'swap-out', className)}>{s.out.node}</div>}<div key={id} className={cx(layer, s.out && 'swap-in', className)}>{children}</div></>
}
/** Picture that moves a little slower than the page */
export const Drift = ({ src, alt, className, pos, width, height }: { src: string; alt: string; className?: string; pos?: string; width?: number; height?: number }) =>
  <div className={cx('drift overflow-hidden', className)}><img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className="h-[110%] w-full object-cover" style={{ objectPosition: pos }} /></div>

/** Reports how far a tall section has been scrolled (0 to 1), at most once per frame and only while it is on screen. Never causes a render by itself. */
export function useProgress(ref: RefObject<HTMLElement | null>, onMove: (p: number) => void) {
  const f = useRef(onMove); f.current = onMove
  useEffect(() => {
    const el = ref.current!; let raf = 0
    const read = () => { raf = 0; const r = el.getBoundingClientRect(); f.current(Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)))) }, ask = () => { raf ||= requestAnimationFrame(read) }
    const o = new IntersectionObserver(([e]) => { removeEventListener('scroll', ask); if (e.isIntersecting) addEventListener('scroll', ask, { passive: true }); ask() })
    o.observe(el); addEventListener('resize', ask)
    return () => { o.disconnect(); removeEventListener('scroll', ask); removeEventListener('resize', ask); cancelAnimationFrame(raf) }
  }, [ref])
}
