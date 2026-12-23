/* Service worker PWA: shell offline, pagine network-first.
   I dati eventi restano sempre freschi quando c'è rete. */
const CACHE = 'eventi-sagre-v8'
const scope = self.registration.scope
const shell = [scope, `${scope}manifest.webmanifest`, `${scope}icons/icon-192.png`, `${scope}icons/icon-512.png`, `${scope}icons/apple-touch-icon.png`]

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

/* Notifiche push (web app in schermata Home su iOS 16.4+, Android/desktop
   installati). Payload JSON: { title, body, url, tag }. iOS esige una
   notifica visibile per ogni push: niente push silenziosi. */
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { body: event.data && event.data.text() } }
  const title = data.title || 'YammIT!'
  const options = {
    body: data.body || 'Ci sono feste nuove in cartellone.',
    icon: `${scope}icons/icon-192.png`,
    badge: `${scope}icons/icon-192.png`,
    tag: data.tag || 'yammit',
    data: { url: data.url || scope },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || scope
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(scope) && 'focus' in client) {
          if ('navigate' in client) client.navigate(target).catch(() => {})
          return client.focus()
        }
      }
      return self.clients.openWindow(target)
    }),
  )
})

/* Se il browser ruota l'iscrizione, la nuova va rimandata al server
   con la stessa chiave: senza, le notifiche si fermano in silenzio. */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      const key = event.oldSubscription && event.oldSubscription.options.applicationServerKey
      if (!key) return
      const subscription = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      })
      await fetch(`${scope}api/push`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'subscribe', subscription: subscription.toJSON() }),
      })
    })().catch(() => {}),
  )
})
