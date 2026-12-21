/* Service worker PWA: shell offline, pagine network-first.
   I dati eventi restano sempre freschi quando c'è rete. */
const CACHE = 'eventi-sagre-v6'
const scope = self.registration.scope
const shell = [scope, `${scope}manifest.webmanifest`, `${scope}icons/icon-192.svg`, `${scope}icons/icon-512.svg`]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(shell)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((res) => {
      // Solo risposte valide: una navigazione a vuoto (404) non deve
      // diventare la copia offline della home.
      if (res.ok) {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(scope, copy))
      }
      return res
    }).catch(() => caches.match(scope)))
    return
  }
  if (url.origin !== self.location.origin || url.pathname.includes('/api/') || url.pathname.includes('/posters/') || url.pathname.includes('/data/')) return
  event.respondWith(caches.match(request).then((cached) => {
    const network = fetch(request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)) }
      return res
    }).catch(() => cached)
    return network.then((res)=>res||cached).catch(()=>cached)
  }))
})
