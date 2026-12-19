import { eventsJsonUrls, isValidEvents, posterUrl } from './dataSource'

export interface EventTranslation {
  title: string
  description: string
  location: string
  posterText?: string
}

export interface CalendarEvent {
  id: string
  title: string
  description: string
  location: string
  start: string
  end: string
  allDay: boolean
  htmlLink: string
  /** Foto presa dal calendario: l'allegato immagine dell'evento, o la
   *  riga "Foto: <url>" in descrizione. Di norma vince la locandina
   *  dell'ufficio manifesti (Firestore), ma una locandina calendario
   *  aggiornata/versionata vince su quella vecchia: vedi resolvePoster. */
  photoUrl: string | null
  /** Copertina + locandine extra sfogliabili in scheda (CSV locandine_extra). */
  photoUrls?: string[]
  /** Quando l'evento è stato scritto sul calendario, non quando si svolge:
   *  serve all'ordinamento "ultimi aggiunti". */
  created: string
  updated: string
  /** Timestamp ISO ultimo controllo/caricamento automatico AI (colonna CSV auto_ai). */
  autoAi?: string
  /** Traduzioni contenuti EN/ES/PT generate da data/event-translations.json. */
  i18n?: Partial<Record<'en' | 'es' | 'pt', EventTranslation>>
}

interface GCalDateTime {
  date?: string
  dateTime?: string
  timeZone?: string
}

interface GCalAttachment {
  fileUrl?: string
  mimeType?: string
  title?: string
}

export interface GCalEvent {
  id: string
  summary?: string
  description?: string
  location?: string
  start: GCalDateTime
  end: GCalDateTime
  htmlLink: string
  status: string
  created?: string
  updated?: string
  attachments?: GCalAttachment[]
}

/** Riga "Foto: https://…" (o "Locandina: …") in descrizione: è un'istruzione
 *  per il cartellone, non testo da leggere, quindi sparisce dalla scheda. */
const PHOTO_LINE = /^[ \t]*(?:foto|locandina|immagine)[ \t]*:[ \t]*(https?:\/\/\S+)[ \t]*$/im

function calendarPhoto(raw: GCalEvent): { photoUrl: string | null; description: string } {
  const description = raw.description ?? ''
  const fromLine = description.match(PHOTO_LINE)?.[1] ?? null
  const fromAttachment =
    raw.attachments?.find((a) => a.fileUrl && (a.mimeType ?? '').startsWith('image/'))?.fileUrl ?? null
  return {
    photoUrl: fromAttachment ?? fromLine,
    description: description.replace(PHOTO_LINE, '').replace(/\n{3,}/g, '\n\n').trim(),
  }
}

interface GCalEventsResponse {
  items: GCalEvent[]
  nextPageToken?: string
}

const API_KEY = import.meta.env.VITE_GOOGLE_CALENDAR_API_KEY as string | undefined
const CALENDAR_ID = import.meta.env.VITE_GOOGLE_CALENDAR_ID as string | undefined

/** Vale sia per la lettura dell'elenco sia per la risposta a una scrittura:
 *  Google rimanda indietro l'evento intero, nello stesso formato. */
export function toCalendarEvent(raw: GCalEvent): CalendarEvent {
  const allDay = !!raw.start.date
  const { photoUrl, description } = calendarPhoto(raw)
  return {
    id: raw.id,
    title: raw.summary ?? '(senza titolo)',
    description,
    location: raw.location ?? '',
    start: (raw.start.dateTime ?? raw.start.date) as string,
    end: (raw.end.dateTime ?? raw.end.date) as string,
    allDay,
    htmlLink: raw.htmlLink,
    photoUrl,
    created: raw.created ?? '',
    updated: raw.updated ?? '',
    autoAi: '',
  }
}

/* --- Fallback ICS ---------------------------------------------------------
 * La chiave API può essere ristretta a un solo dominio (referrer): su un
 * altro dominio Google risponde 403. Il calendario è pubblico, quindi in
 * quel caso leggiamo il suo feed ICS tramite /api/calendar (funzione
 * Vercel) e lo interpretiamo qui. Nessuna chiave coinvolta. */

function icsUnescape(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
}

function icsDate(value: string, params: string): { iso: string; allDay: boolean } {
  if (params.includes('VALUE=DATE') || /^\d{8}$/.test(value)) {
    return {
      iso: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`,
      allDay: true,
    }
  }
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/)
  if (!m) return { iso: value, allDay: false }
  const [, y, mo, d, h, mi, s, z] = m
  if (z) return { iso: `${y}-${mo}-${d}T${h}:${mi}:${s}Z`, allDay: false }
  // Ora locale Europe/Rome senza fuso esplicito: la lasciamo così com'è,
  // il browser la interpreta nel fuso di chi guarda (qui, l'Italia).
  return { iso: `${y}-${mo}-${d}T${h}:${mi}:${s}`, allDay: false }
}

function parseIcs(text: string): CalendarEvent[] {
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '')
  const events: CalendarEvent[] = []
  const timeMin = new Date()
  timeMin.setMonth(timeMin.getMonth() - 6)

  for (const block of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const fields = new Map<string, { params: string; value: string }[]>()
    for (const line of block.split(/\r?\n/)) {
      /* Il primo ':' fuori dalle virgolette: un FILENAME="Concerto: …"
         contiene due punti e spezzava nome e parametri dell'allegato,
         facendo sparire la locandina dal feed ICS. */
      let idx = -1
      let quoted = false
      for (let i = 0; i < line.length; i += 1) {
        if (line[i] === '"') quoted = !quoted
        else if (line[i] === ':' && !quoted) { idx = i; break }
      }
      if (idx < 0) continue
      const [name, ...paramParts] = line.slice(0, idx).split(';')
      const entry = { params: paramParts.join(';'), value: line.slice(idx + 1) }
      fields.set(name, [...(fields.get(name) ?? []), entry])
    }
    const get = (name: string) => fields.get(name)?.[0]
    const startField = get('DTSTART')
    if (!startField || get('STATUS')?.value === 'CANCELLED') continue
    const start = icsDate(startField.value, startField.params)
    const endField = get('DTEND')
    const end = endField ? icsDate(endField.value, endField.params) : start
    const durationMs = new Date(end.iso).getTime() - new Date(start.iso).getTime()

    const descriptionRaw = icsUnescape(get('DESCRIPTION')?.value ?? '')
    const attach = (fields.get('ATTACH') ?? []).find(
      (a) =>
        (a.params.match(/FMTTYPE=([^;:]+)/)?.[1] ?? '').startsWith('image/') ||
        /\.(?:jpe?g|png|webp|gif|svg)(?:\?|#|$)/i.test(a.value)
    )
    const fromLine = descriptionRaw.match(PHOTO_LINE)?.[1] ?? null
    const uid = (get('UID')?.value ?? '').replace(/@google\.com$/, '')

    const base: CalendarEvent = {
      id: uid,
      title: icsUnescape(get('SUMMARY')?.value ?? '(senza titolo)'),
      description: descriptionRaw.replace(PHOTO_LINE, '').replace(/\n{3,}/g, '\n\n').trim(),
      location: icsUnescape(get('LOCATION')?.value ?? ''),
      start: start.iso,
      end: end.iso,
      allDay: start.allDay,
      htmlLink: '',
      photoUrl: attach?.value ?? fromLine,
      created: get('CREATED') ? icsDate(get('CREATED')!.value, '').iso : '',
      updated: get('LAST-MODIFIED') ? icsDate(get('LAST-MODIFIED')!.value, '').iso : '',
    }

    // Ricorrenze semplici (settimanale/giornaliera con UNTIL o COUNT).
    const rrule = get('RRULE')?.value ?? ''
    const freq = rrule.match(/FREQ=(WEEKLY|DAILY)/)?.[1]
    const untilRaw = rrule.match(/UNTIL=([0-9TZ]+)/)?.[1]
    const count = Number(rrule.match(/COUNT=(\d+)/)?.[1] ?? 0)
    const stepDays = freq === 'WEEKLY' ? 7 : freq === 'DAILY' ? 1 : 0
    const until = untilRaw ? new Date(icsDate(untilRaw, '').iso).getTime() : Infinity
    let occurrence = new Date(start.iso).getTime()
    let n = 0
    do {
      if (occurrence >= timeMin.getTime()) {
        events.push({
          ...base,
          id: n === 0 ? base.id : `${base.id}_${occurrence}`,
          start: start.allDay
            ? new Date(occurrence).toISOString().slice(0, 10)
            : new Date(occurrence).toISOString(),
          end: start.allDay
            ? new Date(occurrence + durationMs).toISOString().slice(0, 10)
            : new Date(occurrence + durationMs).toISOString(),
        })
      }
      occurrence += stepDays * 24 * 60 * 60 * 1000
      n += 1
    } while (stepDays > 0 && occurrence <= until && (count === 0 || n < count) && n < 400)
  }

  return events.sort((a, b) => a.start.localeCompare(b.start))
}

async function fetchViaIcs(): Promise<CalendarEvent[]> {
  const res = await fetch('/api/calendar')
  if (!res.ok) throw new Error(`Feed calendario non disponibile (${res.status})`)
  const events = parseIcs(await res.text())
  if (events.length === 0) throw new Error('Feed calendario vuoto')
  return events
}

export async function fetchUpcomingEvents(): Promise<CalendarEvent[]> {
  // Fonte principale: events.json da GitHub Pages (CSV nel repo, aggiornato
  // a ogni push senza deploy Vercel); copia locale come riserva, poi Google.
  for (const url of eventsJsonUrls()) {
    try {
      const res = await fetch(url, { cache: 'no-cache' })
      if (!res.ok) continue
      const data: unknown = await res.json()
      if (isValidEvents(data)) {
        return (data as CalendarEvent[]).map((e) => ({
          ...e,
          photoUrl: e.photoUrl ? posterUrl(e.photoUrl) : e.photoUrl,
          photoUrls: (e.photoUrls?.length ? e.photoUrls : e.photoUrl ? [e.photoUrl] : []).map((p) => posterUrl(p)),
        }))
      }
    } catch { /* prova la prossima fonte */ }
  }
  try {
    return await fetchViaApi()
  } catch (err) {
    // Chiave ristretta a un altro dominio (403) o API irraggiungibile:
    // il feed pubblico ICS tiene il cartellone vivo ovunque.
    try {
      return await fetchViaIcs()
    } catch {
      throw err
    }
  }
}

async function fetchViaApi(): Promise<CalendarEvent[]> {
  if (!API_KEY || !CALENDAR_ID) {
    throw new Error(
      'Calendario non configurato: mancano VITE_GOOGLE_CALENDAR_API_KEY / VITE_GOOGLE_CALENDAR_ID.'
    )
  }

  const events: CalendarEvent[] = []
  let pageToken: string | undefined

  do {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events`
    )
    url.searchParams.set('key', API_KEY)
    url.searchParams.set('singleEvents', 'true')
    url.searchParams.set('orderBy', 'startTime')
    url.searchParams.set('maxResults', '250')
    // 6 months back so recently-past events still show in list view, plenty forward
    const timeMin = new Date()
    timeMin.setMonth(timeMin.getMonth() - 6)
    url.searchParams.set('timeMin', timeMin.toISOString())
    if (pageToken) url.searchParams.set('pageToken', pageToken)

    const res = await fetch(url.toString())
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`Google Calendar API error ${res.status}: ${body}`)
    }
    const data: GCalEventsResponse = await res.json()
    for (const item of data.items) {
      if (item.status === 'cancelled') continue
      events.push(toCalendarEvent(item))
    }
    pageToken = data.nextPageToken
  } while (pageToken)

  return events
}

export function googleCalendarAddUrl(event: CalendarEvent): string {
  const fmt = (iso: string, allDay: boolean) => {
    const d = new Date(iso)
    if (allDay) {
      return d.toISOString().slice(0, 10).replace(/-/g, '')
    }
    return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  }
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    details: event.description,
    dates: `${fmt(event.start, event.allDay)}/${fmt(event.end, event.allDay)}`,
  })
  if (event.location) params.set('location', event.location)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
