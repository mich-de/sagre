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

const REPO_POSTER_PATH = /^(?:https:\/\/mich-de\.github\.io\/sagre\/|\/sagre\/|\/)?posters\/[^?#]+/

/* Le locandine del repo stanno su GitHub Pages, aggiornate a ogni push
   senza deploy Vercel: fuori dal mirror le serviamo da lì (posterUrl),
   così una locandina nuova compare anche con Vercel indietro. Sul mirror
   e in locale restano same-origin. I vecchi .svg diventano .webp.
   Percorsi relativi rotti o senza schema (es. `wp-content/uploads/…`)
   vengono scartati così scatta la locandina generica YammIT!. */
export function normalizePosterUrl(url: string | null | undefined): string | null {
  const trimmed = (url ?? '').trim()
  if (!trimmed) return null
  if (REPO_POSTER_PATH.test(trimmed)) return posterUrl(trimmed)
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed)) return trimmed
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname) {
        return trimmed
      }
    } catch {
      return null
    }
  }
  return null
}

/** Locandina da mostrare in pubblico: quella del calendario se versionata
 *  o più recente della scheda, altrimenti la miniatura della scheda. */
export function resolvePoster(
  event: { photoUrl: string | null; updated: string },
  extras: Pick<EventExtras, 'thumb' | 'updatedAt'>,
): string | null {
  const calendar = normalizePosterUrl(event.photoUrl)
  const thumb = normalizePosterUrl(extras.thumb)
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

/** Tutte le locandine valide di un evento (principale + extra), deduplicate e
 *  ripulite da percorsi relativi rotti o non validi. */
export function resolvePosterUrls(
  event: { photoUrl: string | null; photoUrls?: string[]; updated: string },
  extras: Pick<EventExtras, 'thumb' | 'updatedAt'> = EMPTY_EXTRAS,
): string[] {
  const primary = resolvePoster(event, extras)
  const rawList = event.photoUrls?.length ? event.photoUrls : primary ? [primary] : []
  const out: string[] = []
  const seen = new Set<string>()
  if (primary) {
    out.push(primary)
    seen.add(primary.split('?')[0])
  }
  for (const raw of rawList) {
    const normalized = normalizePosterUrl(raw)
    if (!normalized) continue
    const key = normalized.split('?')[0]
    if (seen.has(key)) continue
    seen.add(key)
    out.push(normalized)
  }
  return out
}
