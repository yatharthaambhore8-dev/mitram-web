import { useEffect, useRef } from 'react'
import { LOGO_H, LOGO_W, type Box } from './Intro'

/* Optional: plays public/brand/intro.mp4 instead of the drawn opening (see src/content/intro.ts). It knows nothing about the file in advance:
   length, size and the place where the logo comes to rest are read while it plays, so the file can be replaced without touching code. */
const PAD = 2 // the logo's own drawing box
const N = 320
function look(v: HTMLVideoElement, g: CanvasRenderingContext2D) {
  const h = Math.round((N * v.videoHeight) / v.videoWidth); if (g.canvas.height !== h) g.canvas.height = h
  g.drawImage(v, 0, 0, N, h); const d = g.getImageData(0, 0, N, h).data; let x0 = N, x1 = 0, y0 = h, y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0, i = y * N * 4; x < N; x++, i += 4) {
    const r = d[i], a = d[i + 1], b = d[i + 2] // logo pixels are strongly coloured or dark; the set behind them is pale
    if (Math.max(r, a, b) - Math.min(r, a, b) > 110 || r + a + b < 390) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  const edge = (y: number) => { const s = [0, 0, 0]; for (let x = 0; x < N; x++) for (let c = 0; c < 3; c++) s[c] += d[(y * N + x) * 4 + c]; return `rgb(${s.map(n => Math.round(n / N)).join(' ')})` }
  const w = x1 - x0 + 1, t = y1 - y0 + 1
  return { top: edge(1), bottom: edge(h - 2), box: w > N * 0.5 && Math.abs(w / t - LOGO_W / LOGO_H) < 0.7 ? { x: x0 / N, y: y0 / h, w: w / N, h: t / h } : null }
}

export default function IntroFilm({ onEnd, onFail }: { onEnd: (from: Box | null) => void; onFail: () => void }) {
  const vid = useRef<HTMLVideoElement>(null), end_ = useRef(onEnd), fail_ = useRef(onFail); end_.current = onEnd; fail_.current = onFail
  useEffect(() => {
    const v = vid.current!, stage = v.parentElement!, c = document.createElement('canvas'); c.width = N; const g = c.getContext('2d', { willReadFrequently: true }); let last = -1, moved = performance.now(), prev: Box | null = null
    const place = (b: Box | null) => { if (!b) return null; const r = v.getBoundingClientRect(), k = (b.w * r.width) / (LOGO_W - 2 * PAD); return { x: r.x + b.x * r.width - PAD * k, y: r.y + b.y * r.height - PAD * k, w: LOGO_W * k, h: LOGO_H * k } }
    const read = () => { const s = look(v, g!); stage.style.setProperty('--wall', s.top); stage.style.setProperty('--floor', s.bottom); prev = s.box }
    const fail = () => fail_.current(), end = () => { try { read() } catch { /* use the last reading */ } end_.current(place(prev)) }
    v.play().catch(e => { if (e?.name !== 'AbortError') fail() })
    const tick = setInterval(() => {
      const now = performance.now()
      if (document.hidden || v.currentTime !== last) { moved = now; last = v.currentTime } else if (now - moved > 2500) return prev ? end() : fail() // too slow or stuck
      if (!g || v.readyState < 2) return
      try { read() } catch { /* the film still plays and then fades */ }
    }, 500)
    v.addEventListener('ended', end); v.addEventListener('error', fail)
    return () => { clearInterval(tick); v.removeEventListener('ended', end); v.removeEventListener('error', fail) }
  }, [])
  return <video ref={vid} src="/brand/intro.mp4" muted playsInline preload="auto" aria-hidden tabIndex={-1} disablePictureInPicture className="intro-film" />
}
