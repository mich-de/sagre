import type { CalendarEvent } from './googleCalendar'

export const SITE_ORIGIN = 'https://eventi-penisola-sorrentina-e-dintorni.vercel.app'

/** Slug leggibile e stabile: titolo (+ luogo se aiuta), poi `--id`.
 * L'id resta la chiave: se il titolo cambia, i vecchi link continuano ad aprire. */
export function eventSlug(event: Pick<CalendarEvent, 'id' | 'title' | 'location'>): string {
  const words = `${event.title} ${event.location ?? ''}`
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').split('-').filter(Boolean)
  let slug = ''
  for (const w of words) {
    if (slug && slug.length + 1 + w.length > 72) break
    slug = slug ? `${slug}-${w}` : w
  }
  return `${slug || 'evento'}--${event.id}`
}

/** Accetta nuovo `slug--id` e vecchio solo-id. */
export function eventIdFromParam(value: string): string {
  const i = value.lastIndexOf('--')
  return i >= 0 ? value.slice(i + 2) : value
}

/** URL canonico condivisibile/indicizzabile (pagina statica con meta OG). */
export function eventCanonicalUrl(event: Pick<CalendarEvent, 'id' | 'title' | 'location'>): string {
  return `${SITE_ORIGIN}/evento/${eventSlug(event)}/`
}
