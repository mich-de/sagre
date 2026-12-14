import type { EventLink } from './links'
import type { ProgrammaRow } from './programma'

export type EventStatus = 'confermato' | 'annullato' | 'rinviato'

export interface PosterDoc {
  eventId: string
  thumb?: string
  /** Vecchio schema: copertina a piena risoluzione nel documento padre. */
  dataUrl?: string
  links?: EventLink[]
  note?: string
  /** Una riga per giorno di festa, agganciata a una data vera. */
  programma?: ProgrammaRow[]
  category?: string
  featured?: boolean
  status?: EventStatus
  updatedAt: unknown
  updatedBy: string
}

export interface EventPhoto {
  id: string
  dataUrl: string
  order: number
}

/** Quel che serve agli elenchi: leggero, si legge per tutti gli eventi. */
export interface EventExtras {
  eventId: string
  thumb: string | null
  links: EventLink[]
  note: string
  /* Il programma viaggia con gli elenchi anche se lo mostra solo la scheda:
     `listExtras` scarica i documenti interi comunque, e all'ufficio manifesti
     serve sapere a chi manca senza una seconda lettura per evento. */
  programma: ProgrammaRow[]
  category: string | null
  featured: boolean
  status: EventStatus
  /** Copertina ancora nel vecchio schema, in attesa di migrazione. */
  hasLegacyCover: boolean
  /** Chi ha toccato la scheda e quando: l'ufficio manifesti ci ordina
   *  l'elenco, così si riprende da dove si era rimasti. */
  updatedAt: Date | null
  updatedBy: string
}

/** Quel che serve alla scheda del singolo evento: pesante. */
export interface EventMedia extends EventExtras {
  cover: string | null
  photos: EventPhoto[]
}

export const MAX_PHOTOS = 12
export const MAX_LINKS = 8
export const MAX_NOTE = 2000
export const MAX_IMAGE_BYTES = 900 * 1024
const MAX_THUMB_BYTES = 190 * 1024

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

/** La locandina c'è anche quando la miniatura non è ancora stata generata:
 *  le schede del vecchio schema tengono l'immagine nel documento padre. */
export const hasPoster = (ex: EventExtras) => Boolean(ex.thumb) || ex.hasLegacyCover

/** Locandina da mostrare in pubblico.
 *
 *  Normalmente vince l'ufficio manifesti (Firestore). Ma quando sul
 *  calendario viene allegata una locandina GitHub *versionata*
 *  (`posters/…svg?v=…`) è un aggiornamento esplicito della locandina:
 *  deve vincere su una vecchia miniatura Firestore, altrimenti chi
 *  aggiorna l'allegato continua a vedere il manifesto precedente.
 *  Lo stesso vale se l'evento calendario è stato toccato dopo la scheda
 *  Firestore. Per le locandine GitHub aggiungiamo anche la data di
 *  aggiornamento dell'evento all'URL: il nome file resta uguale quando
 *  la locandina viene sostituita, e senza questo il telefono può tenere
 *  in cache la versione vecchia. */
/* Le locandine allegate sul calendario puntano a GitHub Pages, che
   propaga con minuti di ritardo (e cache): una locandina appena corretta
   restava bianca/vecchia sul telefono. Gli stessi file stanno nel sito,
   quindi li serviamo dallo stesso dominio (Vercel o Pages). */
function sameOriginPoster(url: string): string {
  const m = url.match(
    /^(?:https:\/\/mich-de\.github\.io\/sagre\/|\/sagre\/|\/)?(posters\/[^?#]+)(\?[^#]*)?/,
  )
  // Le locandine sono WebP: i vecchi riferimenti .svg (calendario/Firestore)
  // e i percorsi relativi del CSV puntano allo stesso file .webp sul sito.
  const path = m ? m[1].replace(/\.svg$/, '.webp') : null
  return m && path ? `${import.meta.env.BASE_URL}${path}${m[2] ?? ''}` : url
}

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

/** Vero quando la locandina calendario deve stare davanti anche nella
 *  galleria della scheda, prima delle foto Firestore. */
export function calendarPosterWins(
  event: { photoUrl: string | null; updated: string },
  extras: Pick<EventExtras, 'thumb' | 'updatedAt'>,
): boolean {
  const thumb = extras.thumb ? sameOriginPoster(extras.thumb) : null
  return Boolean(event.photoUrl) && resolvePoster(event, extras) !== thumb
}


async function drawToDataUrl(source: ImageBitmapSource, maxDimension: number, quality: number): Promise<string> {
  const bitmap = await createImageBitmap(source as ImageBitmapSource)
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D non disponibile in questo browser.')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  return canvas.toDataURL('image/webp', quality)
}

/** Ridimensiona e comprime l'immagine nel browser prima di scriverla. */
export function resizeImageToDataUrl(file: File, maxDimension = 1200, quality = 0.8): Promise<string> {
  return drawToDataUrl(file, maxDimension, quality)
}

/** Miniatura da elenco: piccola abbastanza da poterne scaricare cinquanta. */
export async function makeThumb(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob()
  const thumb = await drawToDataUrl(blob, 320, 0.62)
  return thumb.length > MAX_THUMB_BYTES ? await drawToDataUrl(blob, 200, 0.5) : thumb
}
