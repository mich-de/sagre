import { translationUrls } from './dataSource'
import { eventEndExclusive } from './dates'
import type { CalendarEvent, EventTranslation } from './googleCalendar'
import type { Lang } from './i18n'

type Target = Exclude<Lang, 'it'>
interface TranslationFile {
  lang: Target
  month: string
  events: Record<string, { sourceHash: string; translation: EventTranslation }>
}

const cache = new Map<string, Promise<TranslationFile | null>>()

async function sha16(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

function loadMonth(lang: Target, month: string): Promise<TranslationFile | null> {
  const key = `${lang}/${month}`
  let pending = cache.get(key)
  if (!pending) {
    pending = (async () => {
      for (const url of translationUrls(lang, month)) {
        try {
          const res = await fetch(url)
          if (!res.ok) continue
          const data = (await res.json()) as TranslationFile
          if (data && typeof data.events === 'object') return data
        } catch {
          /* prova la copia locale, poi fallback italiano/glossario */
        }
      }
      return null
    })()
    cache.set(key, pending)
  }
  return pending
}

/** Scarica solo lingua selezionata + mesi degli eventi in corso/futuri
 *  (più il mese di un eventuale evento passato aperto da link diretto,
 *  se presente nell'elenco) e fonde le traduzioni negli eventi.
 *  Hash sorgente diverso = traduzione vecchia scartata. */
export async function applyEventTranslations(
  events: CalendarEvent[],
  lang: Lang,
): Promise<CalendarEvent[]> {
  if (lang === 'it' || events.length === 0) return events
  const now = new Date()
  const relevant = events.filter((e) => eventEndExclusive(e) > now)
  const months = [...new Set(relevant.map((e) => e.start.slice(0, 7)))]
  if (months.length === 0) return events
  const files = await Promise.all(months.map((month) => loadMonth(lang, month)))
  const byKey = new Map<string, { sourceHash: string; translation: EventTranslation }>()
  for (const file of files) {
    if (!file) continue
    for (const [key, value] of Object.entries(file.events)) byKey.set(key, value)
  }
  if (byKey.size === 0) return events
  return Promise.all(
    events.map(async (event) => {
      const entry = byKey.get(`${event.id}|${event.start}`)
      if (!entry) return event
      const hash = await sha16(`${event.title}\n${event.description}\n${event.location}`)
      if (hash !== entry.sourceHash) return event
      return { ...event, i18n: { ...event.i18n, [lang]: entry.translation } }
    }),
  )
}
