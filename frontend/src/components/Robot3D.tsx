import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ACESFilmicToneMapping, AmbientLight, CanvasTexture, DirectionalLight, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, type Material, type MeshStandardMaterial, type Object3D } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { useWords } from '@/lib/words'
import { lowData, useCalm, useInView } from '@/lib/util'

const URL = '/models/mitram.glb'
type V = [number, number, number]
// How far each component travels when the robot is taken apart (metres; y is up, z faces the person)
const OUT: Record<string, V> = {
  TouchGlass: [0, 0.17, 0.2], DisplayPanel: [0, 0.17, 0.1], DisplayHousing: [0, 0.17, -0.04],
  CameraBezel: [0, 0.27, 0.2], CameraModule: [0, 0.27, 0.11], Microphone: [0.13, 0.27, 0.11], MotionSensor: [-0.13, 0.27, 0.11], HeadShell: [0, 0.27, -0.07],
  NeckJoint: [0, 0.135, 0], BaseShell: [0, 0.1, 0], BasePlate: [0, -0.075, 0], RearCaster: [0, -0.1, -0.05], Wiring: [0, 0.015, 0],
  Battery: [0, -0.015, 0.02], RaspberryPi4: [0, 0, -0.16], IMU: [0.0, 0.01, -0.02], MotorDriver: [0.19, 0, -0.06], PowerBoard: [-0.19, 0, -0.06],
  Speaker: [0, -0.01, 0.15], SpeakerBracket: [0, -0.01, 0.1], GearMotor_L: [-0.08, -0.02, 0.03], GearMotor_R: [0.08, -0.02, 0.03], DriveWheel_L: [-0.15, -0.02, 0.03], DriveWheel_R: [0.15, -0.02, 0.03],
}
export type Pose = { eye: V; look: V; open: number }
const WHOLE: Pose = { eye: [0.5, 0.42, 1.45], look: [0, 0.25, 0], open: 0 }, APART: Pose = { eye: [1.2, 0.8, 2.25], look: [0, 0.35, 0], open: 1 }

/* One robot, one renderer, any number of views. The model is prepared once, in small steps, and its shaders are compiled in the background;
   each view then asks for a picture and copies it to its own canvas. Nothing is drawn while nothing moves. */
type Part = { k: string; o: Object3D; home: Vector3; out: Vector3 }
type Rig = { gl: WebGLRenderer; scene: Scene; parts: Part[]; skin: (picked?: string | null) => void; spread: (open: number) => void }
const breathe = () => new Promise<void>(r => setTimeout(r))
const PANELS: [V, [number, number], number, string][] = [[[-4, 3, 3], [4, 5], 2.2, '#fff0dc'], [[4, 2, 2], [3, 4], 1.2, '#f7f2f4'], [[0, 3, -5], [7, 3], 0.8, '#dcebe7']]
let rig: Promise<Rig> | null = null
const getRig = () => (rig ??= build().catch(e => { rig = null; throw e }))

async function build(): Promise<Rig> {
  const [{ scene: model }, face] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(URL), new TextureLoader().loadAsync('/media/screen.webp')])
  await breathe()
  const gl = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }), scene = new Scene(); gl.toneMapping = ACESFilmicToneMapping
  gl.domElement.addEventListener('webglcontextlost', () => { rig = null; dispatchEvent(new Event('mitram:gl-lost')) }); await breathe()
  face.flipY = false; face.colorSpace = SRGBColorSpace; face.anisotropy = 8
  const parts: Part[] = [], meshes: { m: Mesh; k: string; base: Material; dim?: Material }[] = []
  model.traverse(o => { if (o.name.startsWith('GRP_')) { const k = o.name.slice(4); parts.push({ k, o, home: o.position.clone(), out: new Vector3(...(OUT[k] ?? [0, 0, 0])) }) } })
  for (const p of parts) {
    const own: Mesh[] = []; p.o.traverse(o => { if ((o as Mesh).isMesh) own.push(o as Mesh) })
    for (const m of own) {
      const q = m.material as MeshStandardMaterial
      if (q.name === 'Screen_UI') { const n = q.clone(); n.map = null; n.color.set('#000'); n.emissive.set('#fff'); n.emissiveMap = face; n.emissiveIntensity = 0.92; n.toneMapped = false; m.material = n }
      meshes.push({ m, k: p.k, base: m.material as Material })
    }
  }
  scene.add(model, new AmbientLight('#fff', 0.5)); const sun = new DirectionalLight('#ffe9cc', 1.7), sky = new DirectionalLight('#e8efff', 0.4); sun.position.set(-2, 2.6, 2.2); sky.position.set(2.5, 1, 1); scene.add(sun, sky)
  // soft light from three large panels, worked out once
  const room = new Scene(), gen = new PMREMGenerator(gl); for (const [at, [w, h], power, color] of PANELS) { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false })); m.material.color.multiplyScalar(power); m.position.set(...at); m.lookAt(0, 0, 0); room.add(m) }
  scene.environment = gen.fromScene(room, 0, 0.1, 100, { size: 128 }).texture; gen.dispose(); room.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose() } }); await breathe()
  // a painted shadow on the floor
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgb(43 26 37 / .5)'); g.addColorStop(0.45, 'rgb(43 26 37 / .3)'); g.addColorStop(1, 'rgb(43 26 37 / 0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  const floor = new Mesh(new PlaneGeometry(0.62, 0.62), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; scene.add(floor)
  gl.initTexture(face); await gl.compileAsync(scene, new PerspectiveCamera())
  let worn: string | null | undefined = null, apart = 0
  return {
    gl, scene, parts,
    /** dims everything except the chosen part */
    skin(picked) { if (worn === (picked ?? null)) return; worn = picked ?? null; for (const e of meshes) { const hot = !worn || e.k === worn || (worn === 'DriveWheel_L' && e.k === 'DriveWheel_R'); e.m.material = hot ? e.base : (e.dim ??= Object.assign(e.base.clone(), { transparent: true, opacity: 0.13, depthWrite: false })) } },
    spread(open) { if (Math.abs(apart - open) < 1e-5) return; apart = open; for (const p of parts) p.o.position.copy(p.home).addScaledVector(p.out, open) },
  }
}

type Pins = RefObject<Record<string, HTMLElement | null>>
type Look = { goal: RefObject<Pose>; picked?: string | null; calm: boolean; free?: boolean; pins: Pins }
/** Draws the robot into `canvas`. `look.goal` is read on every frame, so scrolling never re-renders React. */
function show(r: Rig, canvas: HTMLCanvasElement, look: RefObject<Look>) {
  const ctx = canvas.getContext('2d')!, first = look.current.goal.current, cam = new PerspectiveCamera(24, 1, 0.05, 20), at = new Vector3(...first.look), tmp = new Vector3(), aim = new Vector3(); cam.position.set(...first.eye)
  let W = 0, H = 0, w = 0, h = 0, raf = 0, before = 0, open = first.open, last: Pose | null = null, moving = true, visible = false
  const kick = () => { if (visible) raf ||= requestAnimationFrame(frame) }
  const ctl = look.current.free ? new OrbitControls(cam, canvas) : null
  if (ctl) { Object.assign(ctl, { enablePan: false, enableZoom: false, minPolarAngle: 0.35, maxPolarAngle: 1.75, rotateSpeed: 0.8, enableDamping: !look.current.calm }); ctl.target.copy(at); ctl.addEventListener('start', () => { moving = false }); ctl.addEventListener('change', kick) }
  canvas.style.touchAction = 'pan-y' // dragging sideways turns the robot, moving up and down still scrolls the page
  const frame = (now: number) => {
    raf = 0; if (!W) return; const { goal, picked, calm, pins } = look.current, g = goal.current, d = before ? Math.min((now - before) / 1000, 0.05) : 1 / 60, k = calm ? 1e3 : ctl ? 3.6 : 6, t = ctl ? ctl.target : at
    if (last !== g) { last = g; moving = true }
    if (moving) {
      open = MathUtils.damp(open, g.open, k, d); t.set(MathUtils.damp(t.x, g.look[0], k, d), MathUtils.damp(t.y, g.look[1], k, d), MathUtils.damp(t.z, g.look[2], k, d))
      aim.set(...g.look); tmp.set(...g.eye).sub(aim).multiplyScalar(w / h < 0.9 ? 1.32 : 1).add(aim); cam.position.set(MathUtils.damp(cam.position.x, tmp.x, k, d), MathUtils.damp(cam.position.y, tmp.y, k, d), MathUtils.damp(cam.position.z, tmp.z, k, d))
      if (cam.position.distanceTo(tmp) < 0.002 && Math.abs(open - g.open) < 0.002) { moving = false; open = g.open }
      if (!ctl) cam.lookAt(t)
    }
    ctl?.update(); r.spread(open); r.skin(picked)
    const gl = r.gl, b = gl.domElement; if (b.width < W || b.height < H) gl.setSize(Math.max(b.width, W), Math.max(b.height, H), false)
    gl.setViewport(0, 0, W, H); gl.setScissor(0, 0, W, H); gl.setScissorTest(true); gl.render(r.scene, cam)
    ctx.clearRect(0, 0, W, H); ctx.drawImage(b, 0, b.height - H, W, H, 0, 0, W, H)
    for (const p of r.parts) { const e = pins.current[p.k]; if (e) { p.o.getWorldPosition(tmp).project(cam); e.style.transform = `translate(-50%, -50%) translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px)` } }
    before = moving ? now : 0; if (moving) kick()
  }
  const size = new ResizeObserver(([e]) => { const q = Math.min(devicePixelRatio, 1.5); w = e.contentRect.width; h = e.contentRect.height; W = Math.round(w * q); H = Math.round(h * q); if (!W || !H) { W = 0; return } canvas.width = W; canvas.height = H; cam.aspect = w / h; cam.updateProjectionMatrix(); moving = true; kick() })
  const eye = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick() }, { rootMargin: '10% 0px' })
  size.observe(canvas); eye.observe(canvas)
  return { kick, stop: () => { cancelAnimationFrame(raf); visible = false; size.disconnect(); eye.disconnect(); ctl?.dispose() } }
}

const gl = () => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } }
export function RobotCanvas({ goal, free, labels, picked, onPick, kick }: { goal: RefObject<Pose>; free?: boolean; labels?: boolean; picked?: string | null; onPick?: (k: string) => void; kick?: RefObject<(() => void) | null> }) {
  const w = useWords(), P = w.robot.parts, calm = useCalm(), pins: Pins = useRef({}), [state, setState] = useState<'wait' | 'on' | 'bad'>('wait'), [ok] = useState(gl), [go, setGo] = useState(() => !lowData()), [ref, near] = useInView<HTMLDivElement>('60% 0px'), box = useRef<HTMLCanvasElement>(null), live = useRef<{ kick: () => void } | null>(null), look = useRef<Look>(null as never)
  look.current = { goal, free, picked, calm, pins }
  useEffect(() => {
    if (!ok || !go || !near) return; let off = false, view: ReturnType<typeof show> | null = null; const lost = () => { view?.stop(); setState('bad') }
    getRig().then(r => { if (off) return; view = live.current = show(r, box.current!, look); if (kick) kick.current = view.kick; setState('on') }, () => { if (!off) setState('bad') }); addEventListener('mitram:gl-lost', lost)
    return () => { off = true; removeEventListener('mitram:gl-lost', lost); view?.stop(); live.current = null; if (kick) kick.current = null }
  }, [ok, go, near, kick])
  useEffect(() => { live.current?.kick() }, [picked, labels, state])
  const pic: ReactNode = <div className="grid h-full place-content-center gap-3 text-center"><img src="/media/robot-front.webp" alt={w.nav.robot} className="mx-auto max-h-[60svh] w-auto" />{!ok && <p className="px-5 text-ink-2">{w.robot.noGl}</p>}</div>
  return (
    <div ref={ref} className="absolute inset-0">{!ok || state === 'bad' ? pic : !go ? <>{pic}<button type="button" className="btn btn-solid absolute bottom-8 left-1/2 -translate-x-1/2" onClick={() => setGo(true)}>{w.robot.load}</button></> : <>
        <canvas ref={box} role="img" aria-label={w.nav.robot} className={'absolute inset-0 h-full w-full transition-opacity duration-500 ' + (state === 'on' ? '' : 'opacity-0')} />
        {state === 'wait' && <p role="status" className="absolute inset-0 grid place-items-center font-semibold">{w.c.loading}</p>}
        {labels && state === 'on' && <div className="pointer-events-none absolute inset-0 overflow-hidden">{Object.entries(P).map(([k, p]) => <div key={k} ref={e => { pins.current[k] = e }} className="absolute left-0 top-0"><button type="button" onClick={() => onPick?.(k)} aria-label={p.n} className="group pointer-events-auto relative grid h-9 w-9 place-items-center"><span className="h-3.5 w-3.5 rounded-full border-[3px] border-white bg-peacock-500 shadow-md transition-transform group-hover:scale-125" /><span className={'pointer-events-none absolute left-7 whitespace-nowrap rounded-md bg-ivory px-2 py-0.5 text-[.8rem] font-semibold shadow-sm ' + (picked === k ? '' : 'hidden group-hover:block group-focus-visible:block')}>{p.n}</span></button></div>)}</div>}</>}</div>
  )
}

// where the camera goes for each component when the robot is apart
const FACE: Record<string, V> = { RaspberryPi4: [0.25, 0.4, -0.75], PowerBoard: [-0.5, 0.45, 0.4], MotorDriver: [0.5, 0.45, 0.4], IMU: [0.25, 0.6, 0.35], Wiring: [0.35, 0.5, 0.6], Battery: [0.3, 0.35, 0.7] }
const HOME: Record<string, V> = { TouchGlass: [0, 0.295, 0.016], CameraModule: [0, 0.438, 0], Microphone: [0.054, 0.456, 0], Speaker: [0, 0.067, 0.107], RaspberryPi4: [0, 0.065, -0.077], Battery: [0, 0.064, 0.028], PowerBoard: [-0.092, 0.063, -0.044], MotionSensor: [-0.042, 0.456, 0], IMU: [0, 0.057, -0.033], MotorDriver: [0.092, 0.069, -0.044], DriveWheel_L: [-0.111, 0.036, 0.03], Wiring: [0.014, 0.069, 0.017] }

export function Explorer() {
  const w = useWords().robot, goal = useRef<Pose>(WHOLE), kick = useRef<(() => void) | null>(null), [open, setOpen] = useState(false), [pick, setPick] = useState<string | null>(null), P = w.parts
  const move = (p: Pose) => { goal.current = { ...p }; kick.current?.() }
  const choose = (k: string) => { setPick(k); setOpen(true); const h = HOME[k], o = OUT[k], at: V = [h[0] + o[0], h[1] + o[1], h[2] + o[2]], f = FACE[k] ?? [0.35, 0.2, 0.75]; move({ eye: [at[0] + f[0], at[1] + f[1], at[2] + f[2]], look: at, open: 1 }) }
  const toggle = () => { setPick(null); setOpen(!open); move(open ? WHOLE : APART) }
  return (
    <div className="grid bg-peacock-100 lg:grid-cols-[2fr_1fr]">
      <div className="relative h-[68svh] min-h-96 lg:h-[88svh]"><RobotCanvas free labels={open} {...{ goal, kick }} picked={pick} onPick={choose} />
        <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap gap-2 [&>*]:pointer-events-auto"><button type="button" className="btn btn-solid btn-sm" aria-pressed={open} onClick={toggle}>{open ? w.together : w.apart}</button>{pick && <button type="button" className="btn btn-sm bg-ivory hover:bg-white" onClick={() => { setPick(null); move(APART) }}>{w.reset}</button>}</div></div>
      <div className="flex flex-col p-5 sm:p-8 lg:max-h-[88svh] lg:overflow-y-auto"><h3 className="text-[1.3rem]">{w.partsT}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-x-5 lg:block">{Object.entries(P).map(([k, p]) => <li key={k} className="border-b border-ink/20"><button type="button" aria-expanded={pick === k} onClick={() => choose(k)} className="min-h-11 w-full py-2 text-left font-semibold hover:text-peacock-700">{p.n}</button>{pick === k && <p className="hidden pb-3 text-ink-2 lg:block">{p.d}</p>}</li>)}</ul>
        <div aria-live="polite" className="lg:sr-only">{pick && <p className="mt-4 border-l-4 border-gold pl-4"><b>{P[pick as keyof typeof P].n}.</b> {P[pick as keyof typeof P].d}</p>}</div>
        <p className="mt-5 text-[.88rem] text-ink-2">{w.note}</p></div>
    </div>
  )
}
