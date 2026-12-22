// Soft tones made in the browser, so no audio files are needed
let ac: AudioContext | null = null
export const unlockAudio = () => { try { ac ??= new AudioContext(); void ac.resume() } catch { /* no audio */ } }
function tone(f: number, at: number, len: number, vol = 0.16) {
  if (!ac || ac.state !== 'running') return
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at
  o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len)
}
export const chime = () => { unlockAudio(); tone(523, 0, 0.9); tone(659, 0.22, 0.9); tone(784, 0.44, 1.3) }
export const urgent = () => { unlockAudio(); for (let i = 0; i < 3; i++) { tone(740, i * 0.5, 0.3, 0.24); tone(587, i * 0.5 + 0.24, 0.26, 0.24) } }
export function ring() { const f = () => { tone(587, 0, 0.7); tone(740, 0.18, 0.8); tone(587, 0.9, 0.7); tone(740, 1.08, 0.8) }; unlockAudio(); setTimeout(f, 80); const t = setInterval(f, 3000); return () => clearInterval(t) }
