export type PlatformKind = 'ios' | 'android' | 'desktop'
export type DeviceKind = 'desktop' | 'tablet' | 'phone'

/** Dispositivo su cui si sta guardando il sito, per ordinare i consigli
 *  di installazione. iPadOS si presenta come Mac con touch: va contato iOS. */
export function detectPlatform(): PlatformKind {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent || ''
  if (/iPad|iPhone|iPod/i.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios'
  return 'desktop'
}

/** Forma del dispositivo (desktop, tablet o telefono) per aprire la guida
 *  giusta nel pannello di installazione. */
export function detectDevice(): DeviceKind {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent || ''
  const iPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  if (iPad) return 'tablet'
  if (/iPhone|iPod/i.test(ua)) return 'phone'
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? 'phone' : 'tablet'
  if (typeof window !== 'undefined') {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
    if (coarse && window.innerWidth < 1024) return window.innerWidth < 700 ? 'phone' : 'tablet'
  }
  return 'desktop'
}
