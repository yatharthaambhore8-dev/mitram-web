// Keeps the app shell and the robot screen usable when the connection drops. API answers are never cached here.
const C = 'mitram-v3'
const keep = (k, r) => { if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(C).then(c => c.put(k, copy)) } return r }
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/brand/favicon.svg', '/brand/icon-192.png', '/media/robot-front.webp'])).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api') || u.pathname.endsWith('.mp4')) return
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).then(r => keep('/', r)).catch(() => caches.match('/', { ignoreVary: true })))
  if (u.pathname.startsWith('/assets/')) return e.respondWith(caches.match(e.request, { ignoreVary: true }).then(h => h || fetch(e.request).then(r => keep(e.request, r)))) // names change with the content
  if (/^\/(media|models|brand)\//.test(u.pathname)) e.respondWith(caches.match(e.request, { ignoreVary: true }).then(h => { const n = fetch(e.request).then(r => keep(e.request, r)); if (h) n.catch(() => {}); return h || n }))
})
