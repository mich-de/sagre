/* Canali ufficiali e nomi degli eventi interni per aprire i pannelli globali. */
export const WHATSAPP_COMMUNITY_URL = 'https://chat.whatsapp.com/KBwseFF1v2m9xERd8jd3Z8?s=cl&p=a&iam=2'
export const INSTAGRAM_PROFILE_URL = 'https://www.instagram.com/yammit.app/'

export const OPEN_INSTALL_EVENT = 'yammit:open-install'
export const OPEN_WHATSAPP_EVENT = 'yammit:open-whatsapp'

export function openInstallPanel(): void {
  window.dispatchEvent(new Event(OPEN_INSTALL_EVENT))
}

export function openWhatsAppPanel(): void {
  window.dispatchEvent(new Event(OPEN_WHATSAPP_EVENT))
}
