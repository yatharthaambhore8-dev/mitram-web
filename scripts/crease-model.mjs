// Prepares an exported robot model for the website: node scripts/crease-model.mjs
// The Blender export averages the normals across flat faces, which looks like creased paper around the camera. This gives those two parts
// hard edges once, in the file, so that visitors' devices do not have to work it out on every visit. Running it twice changes nothing.
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const web = join(dirname(dirname(fileURLToPath(import.meta.url))), 'frontend'), file = join(web, 'public/models/mitram.glb')
const own = createRequire(join(web, 'node_modules/@gltf-transform/cli/package.json')), three = p => import(pathToFileURL(join(web, 'node_modules/three', p))), load = (r, n) => import(pathToFileURL(r.resolve(n)))
const { NodeIO } = await load(own, '@gltf-transform/core'), { ALL_EXTENSIONS } = await load(own, '@gltf-transform/extensions'), { weld, prune } = await load(own, '@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = await load(own, 'meshoptimizer')
const { BufferGeometry, BufferAttribute } = await three('build/three.module.js'), { toCreasedNormals } = await three('examples/jsm/utils/BufferGeometryUtils.js')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(file), done = doc.getRoot().getExtras()
if (done.creased) { console.log('Already prepared.'); process.exit() }
for (const n of doc.getRoot().listNodes().filter(n => ['GRP_HeadShell', 'GRP_CameraBezel'].includes(n.getName()))) n.traverse(c => c.getMesh()?.listPrimitives().forEach(p => {
  const pos = p.getAttribute('POSITION'), ix = p.getIndices(), count = ix ? ix.getCount() : pos.getCount(), flat = new Float32Array(count * 3), e = []
  for (let i = 0; i < count; i++) flat.set(pos.getElement(ix ? ix.getScalar(i) : i, e), i * 3)
  const g = toCreasedNormals(new BufferGeometry().setAttribute('position', new BufferAttribute(flat, 3)), 0.5), N = g.getAttribute('normal').array
  const like = (a, data, norm) => doc.createAccessor().setType('VEC3').setBuffer(a.getBuffer()).setArray(data).setNormalized(norm)
  const accessor = (a, data) => { const x = like(a, new (a.getArray().constructor)(data.length), a.getNormalized()); for (let i = 0; i < data.length; i += 3) x.setElement(i / 3, data.subarray(i, i + 3)); return x } // stored as scaled whole numbers
  p.setAttribute('POSITION', accessor(pos, flat)).setAttribute('NORMAL', like(pos, Int16Array.from(N, v => Math.round(Math.max(-1, Math.min(1, v)) * 32767)), true)).setIndices(null)
}))
doc.getRoot().setExtras({ ...done, creased: true })
await doc.transform(weld(), prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }))
await io.write(file, doc); console.log('Done:', file)
