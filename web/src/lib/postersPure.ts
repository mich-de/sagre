import { posterUrl } from './dataSource'
import type { EventLink } from './links'
import type { ProgrammaRow } from './programma'

export type EventStatus = 'confermato' | 'annullato' | 'rinviato'

/** Scheda leggera dell'evento: locandina e metadati per elenchi e mappa. */
export interface EventExtras {
  eventId: string
  thumb: string | null
  links: EventLink[]
  note: string
  programma: ProgrammaRow[]
  category: string | null
  featured: boolean
  status: EventStatus
  hasLegacyCover: boolean
  updatedAt: Date | null
  updatedBy: string
}

export const EMPTY_EXTRAS: EventExtras = {
  eventId: '',
  thumb: null,
  links: [],
  note: '',
  programma: [],
  category: null,
  featured: false,
  status: 'confermato',
  hasLegacyCover: false,
  updatedAt: null,
  updatedBy: '',
}

/* Le locandine del repo stanno su GitHub Pages, aggiornate a ogni push
   senza deploy Vercel: fuori dal mirror le serviamo da lì (posterUrl),
   così una locandina nuova compare anche con Vercel indietro. Sul mirror
   e in locale restano same-origin. I vecchi .svg diventano .webp. */
function sameOriginPoster(url: string): string {
  return posterUrl(url)
}

/** Locandina da mostrare in pubblico: quella del calendario se versionata
 *  o più recente della scheda, altrimenti la miniatura della scheda. */
export function resolvePoster(
  event: { photoUrl: string | null; updated: string },
  extras: Pick<EventExtras, 'thumb' | 'updatedAt'>,
): string | null {
  const calendar = event.photoUrl ? sameOriginPoster(event.photoUrl) : null
  const thumb = extras.thumb ? sameOriginPoster(extras.thumb) : null
  if (!calendar) return thumb
  const versioned = /\/posters\/[^?#]+\.(?:webp|svg)\?[^#]*\bv=/.test(calendar)
  const eventUpdated = Date.parse(event.updated)
  const extrasUpdated = extras.updatedAt?.getTime() ?? 0
  const calendarIsNewer =
    versioned || (Number.isFinite(eventUpdated) && eventUpdated > extrasUpdated)
  if (!calendarIsNewer) return thumb ?? calendar
  if (/\/posters\/[^?#]+\.(?:webp|svg)(?:\?|#|$)/.test(calendar) && Number.isFinite(eventUpdated)) {
    const sep = calendar.includes('?') ? '&' : '?'
    return `${calendar}${sep}u=${eventUpdated}`
  }
  return calendar
}
