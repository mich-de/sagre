/* Notifiche push della web app (PWA).
   Su iPhone funzionano solo con l'app aggiunta alla schermata Home
   (iOS 16.4+) e il permesso va chiesto da un tocco dell'utente:
   niente prompt automatici all'apertura. */

export type PushState =
  | 'unsupported' // browser senza PushManager/service worker
  | 'needs-install' // iPhone/iPad in Safari, non ancora in Home
  | 'not-configured' // chiavi VAPID non ancora impostate sul server
  | 'off' // supportate, non attive
  | 'on' // iscrizione attiva
  | 'denied' // permesso negato dall'utente

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function isIos(): boolean {
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return true
  return /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1
}

function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function vapidPublicKey(): Promise<string | null> {
  try {
    const res = await fetch('/api/push', { headers: { accept: 'application/json' } })
    if (!res.ok) return null
    const data = (await res.json()) as { publicKey?: string }
    return data.publicKey || null
  } catch {
    return null
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported'
  if (isIos() && !isStandalone()) return 'needs-install'
  if (Notification.permission === 'denied') return 'denied'
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (subscription) return 'on'
  return (await vapidPublicKey()) ? 'off' : 'not-configured'
}

/** Da chiamare solo da un gesto dell'utente (tocco sul bottone). */
export async function enablePush(lang: string): Promise<PushState> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported'
  if (isIos() && !isStandalone()) return 'needs-install'
  const publicKey = await vapidPublicKey()
  if (!publicKey) return 'not-configured'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'
  const registration = await navigator.serviceWorker.ready
  const subscription =
    (await registration.pushManager.getSubscription()) ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }))
  const res = await fetch('/api/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'subscribe', subscription: subscription.toJSON(), lang }),
  })
  if (!res.ok) throw new Error('subscribe failed')
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (subscription) {
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'unsubscribe', endpoint: subscription.endpoint }),
    }).catch(() => {})
    await subscription.unsubscribe()
  }
  return 'off'
}
