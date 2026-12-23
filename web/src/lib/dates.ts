import type { CalendarEvent } from './googleCalendar'
import { currentLocale } from './i18n'

/* ---------------------------------------------------------------------------
 * Google Calendar, per gli eventi "tutto il giorno", restituisce una data di
 * fine ESCLUSIVA: una sagra dell'1-2 agosto arriva con end = 2026-08-03.
 * FullCalendar usa la stessa convenzione, quindi `event.end` resta grezzo e la
 * griglia disegna la barra della lunghezza giusta. Per ogni testo mostrato
 * all'utente serve invece la fine INCLUSIVA, altrimenti ogni sagra sembra
 * durare un giorno in più e quelle di un giorno solo sembrano durarne due.
 *
 * In più: `new Date('2026-08-01')` viene letto come mezzanotte UTC, non locale.
 * Nei fusi a ovest di Greenwich questo sposta indietro la data di un giorno,
 * perciò le date senza orario vengono costruite a mano nel fuso locale.
 * ------------------------------------------------------------------------- */

const DAY_MS = 86_400_000
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function parseEventDate(value: string): Date {
  if (DATE_ONLY.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(value)
}

export function eventStart(event: CalendarEvent): Date {
  return parseEventDate(event.start)
}

/** Fine esclusiva: l'istante in cui l'evento non è più in corso. */
export function eventEndExclusive(event: CalendarEvent): Date {
  return parseEventDate(event.end)
}

/** Ora prima della quale la coda di una festa appartiene ancora alla sera
 *  precedente. I fuochi di Ferragosto finiscono all'una di notte del 16 ma
 *  restano la festa del 15: una sagra al giorno, non due mezze giornate.
 *  Lo stesso valore va passato a FullCalendar come `nextDayThreshold`,
 *  altrimenti la griglia e il testo raccontano due cose diverse. */
export const NEXT_DAY_HOUR = 6
export const NEXT_DAY_THRESHOLD = '06:00:00'

/** Fine inclusiva: l'ultimo giorno da mostrare all'utente. */
export function eventEndInclusive(event: CalendarEvent): Date {
  const end = parseEventDate(event.end)
  const start = eventStart(event)

  if (!event.allDay) {
    if (end.getHours() >= NEXT_DAY_HOUR) return end
    const previous = new Date(startOfDay(end).getTime() - 1)
    return previous < start ? start : previous
  }

  const inclusive = new Date(end.getTime() - DAY_MS)
  return inclusive < start ? start : inclusive
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)
}

/** "2026-08-14", nel fuso locale. `toISOString` qui non va: converte in UTC e
 *  in Italia d'estate riporta indietro il giorno per tutto agosto. */
export function isoDay(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${String(d.getDate()).padStart(2, '0')}`
}

/** Vero nel periodo natalizio (1 dicembre - 6 gennaio): i tasti brunch
 *  delle vigilie compaiono solo in questa finestra. */
export function isChristmasPeriod(now: Date = new Date()): boolean {
  const month = now.getMonth() + 1
  return month === 12 || (month === 1 && now.getDate() <= 6)
}

/** Prossima ricorrenza (oggi compreso) di un giorno di calendario, come
 *  "AAAA-MM-GG": serve ai tasti rapidi delle vigilie, che non devono fissare
 *  l'anno nel codice. */
export function nextMonthDay(month: number, day: number, now: Date = new Date()): string {
  const today = startOfDay(now)
  const current = new Date(today.getFullYear(), month - 1, day)
  const date = current < today
    ? new Date(today.getFullYear() + 1, month - 1, day)
    : current
  return isoDay(date)
}

/** Il prossimo fine settimana: sabato e domenica imminenti. Se oggi è
 *  sabato o domenica è il resto di quello corrente, non il prossimo. */
export function weekendWindow(now: Date = new Date()): { from: Date; to: Date } {
  const today = startOfDay(now)
  const day = today.getDay()
  const toSaturday = day === 0 ? -1 : day === 6 ? 0 : 6 - day
  const from = addDays(today, toSaturday)
  return { from, to: addDays(from, 1) }
}

/** Quanti giorni separano due date scritte 'AAAA-MM-GG'. Passa per
 *  `parseEventDate`, quindi l'ora legale non falsa il conto. */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseEventDate(to).getTime() - parseEventDate(from).getTime()) / DAY_MS)
}

/** L'evento è in cartellone in quel giorno? Vale anche per le sagre lunghe,
 *  che occupano tutti i giorni tra inizio e fine inclusiva. */
export function occursOn(event: CalendarEvent, day: Date): boolean {
  const d = startOfDay(day).getTime()
  return (
    startOfDay(eventStart(event)).getTime() <= d && startOfDay(eventEndInclusive(event)).getTime() >= d
  )
}

export function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

/** Quanti giorni di calendario copre l'evento (minimo 1). */
export function eventDayCount(event: CalendarEvent): number {
  const from = startOfDay(eventStart(event)).getTime()
  const to = startOfDay(eventEndInclusive(event)).getTime()
  return Math.max(1, Math.round((to - from) / DAY_MS) + 1)
}

export function isMultiDay(event: CalendarEvent): boolean {
  return eventDayCount(event) > 1
}

export function isOngoing(event: CalendarEvent, now: Date = new Date()): boolean {
  return eventStart(event) <= now && eventEndExclusive(event) > now
}

export function isOver(event: CalendarEvent, now: Date = new Date()): boolean {
  return eventEndExclusive(event) <= now
}

/* ------------------------------------------------------------- formati -- */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(currentLocale(), o)
const time = (d: Date) => d.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })

/** "12 ago" — per elenchi compatti e pastiglie. */
export function shortDate(value: string | Date): string {
  const d = typeof value === 'string' ? parseEventDate(value) : value
  return fmt(d, { day: 'numeric', month: 'short' })
}

/** Estremi dell'intervallo tenuti separati: il separatore lo disegna chi
 *  mostra la data, perché in Bodoni un trattino da titolo è un capello che
 *  sparisce. Vedi il componente `DateRange`. */
export function shortRangeParts(event: CalendarEvent): { from: string; to: string | null } {
  const from = eventStart(event)
  const to = eventEndInclusive(event)
  if (isSameDay(from, to)) return { from: shortDate(from), to: null }
  const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()
  return sameMonth
    ? { from: String(from.getDate()), to: `${to.getDate()} ${fmt(to, { month: 'short' })}` }
    : { from: shortDate(from), to: shortDate(to) }
}

/** Intervallo compatto in testo semplice: "12 ago" oppure "12 - 14 ago". */
export function shortRange(event: CalendarEvent): string {
  const { from, to } = shortRangeParts(event)
  return to ? `${from} - ${to}` : from
}

/** Riga distesa per la scheda evento. */
export function formatDateRange(event: CalendarEvent): string {
  const from = eventStart(event)
  const to = eventEndInclusive(event)
  const sameDay = isSameDay(from, to)

  if (event.allDay) {
    if (sameDay) return cap(fmt(from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
    const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()
    const fromStr = sameMonth
      ? fmt(from, { weekday: 'long', day: 'numeric' })
      : fmt(from, { weekday: 'long', day: 'numeric', month: 'long' })
    const toStr = fmt(to, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    return `Da ${fromStr} a ${toStr}`
  }

  /* La fine si mostra solo se locandina/post la dicono davvero e la
     descrizione la riporta: in archivio molte durate sono di comodo
     (1-2 ore) e stamparle come orario di chiusura sarebbe inventarle. */
  const end = explicitEndTime(event)
  if (sameDay) {
    return `${cap(fmt(from, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${time(from)}${end ? `–${end}` : ''}`
  }
  return `${cap(fmt(from, { weekday: 'short', day: 'numeric', month: 'short' }))} ${time(from)} → ${fmt(to, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })}${end ? ` ${end}` : ''}`
}

/** Orario di fine dichiarato in locandina/post e trascritto in descrizione.
 *  Riconosce "10:00-22:00", "dalle 10 alle 22", "ore 10-22",
 *  "fino alle 22:00", "chiude alle 22". Il valore deve coincidere con la
 *  fine in archivio (e, negli intervalli, anche l'inizio): così un orario
 *  di un sotto-appuntamento nel programma non diventa la chiusura. */
export function explicitEndTime(event: CalendarEvent): string | null {
  if (event.allDay) return null
  const from = eventStart(event)
  const until = eventEndExclusive(event)
  if (!(until > from)) return null
  const text = ` ${event.description || ''} `.replace(/\s+/g, ' ')
  const same = (d: Date, h: string, m?: string) =>
    d.getHours() === Number(h) && d.getMinutes() === Number(m || 0)
  const ranges = [
    /\b(\d{1,2})[:.](\d{2})\s*(?:-|–|—|\/|alle|a)\s*(\d{1,2})[:.](\d{2})\b/gi,
    /\bdalle\s+(?:ore\s+)?(\d{1,2})(?:[:.](\d{2}))?\s+alle\s+(?:ore\s+)?(\d{1,2})(?:[:.](\d{2}))?\b/gi,
    /\bore\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|—)\s*(\d{1,2})(?:[:.](\d{2}))?\b/gi,
  ]
  for (const re of ranges) {
    for (const m of text.matchAll(re)) {
      if (same(from, m[1], m[2]) && same(until, m[3], m[4])) return time(until)
    }
  }
  const endOnly =
    /\b(?:fino\s+alle|termina\s+alle|finisce\s+alle|chiude\s+alle|chiusura\s+(?:alle|ore)|fine\s+(?:alle|ore)|orario\s+di\s+fine\s*:?\s*(?:ore\s+)?)(\d{1,2})(?:[:.](\d{2}))?\b/gi
  for (const m of text.matchAll(endOnly)) {
    if (same(until, m[1], m[2])) return time(until)
  }
  return null
}

/** Solo l'orario d'inizio, per le righe d'elenco. */
export function startTime(event: CalendarEvent): string | null {
  return event.allDay ? null : time(eventStart(event))
}

/** "10:00–22:00" se la fine è dichiarata, altrimenti solo "10:00". */
export function eventTimeLabel(event: CalendarEvent): string | null {
  const start = startTime(event)
  if (!start) return null
  const end = explicitEndTime(event)
  return end ? `${start}–${end}` : start
}

/** "oggi", "ieri", "3 giorni fa", poi la data secca. Per la riga "ultima
 *  modifica": a chi cura le locandine interessa se è roba di stamattina. */
export function relativeDay(value: Date, now: Date = new Date()): string {
  const days = Math.round((startOfDay(now).getTime() - startOfDay(value).getTime()) / DAY_MS)
  if (days <= 0) return 'oggi'
  if (days === 1) return 'ieri'
  if (days < 7) return `${days} giorni fa`
  return shortDate(value)
}

/** "Agosto 2026" — intestazione di sezione nell'elenco. */
export function monthLabel(d: Date): string {
  return cap(fmt(d, { month: 'long', year: 'numeric' }))
}

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export interface MonthGroup {
  key: string
  label: string
  events: CalendarEvent[]
}

/** Eventi divisi in capitoli mensili, in ordine di data. Lo stesso taglio lo
 *  usano l'elenco e l'indice dei mesi in cima: se lo calcolassero ognuno per
 *  conto suo, prima o poi mostrerebbero due cartelloni diversi. */
export function groupByMonth(events: CalendarEvent[]): MonthGroup[] {
  const sorted = [...events].sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())
  const groups: MonthGroup[] = []
  for (const event of sorted) {
    const start = eventStart(event)
    const key = monthKey(start)
    const last = groups[groups.length - 1]
    if (last?.key === key) last.events.push(event)
    else groups.push({ key, label: monthLabel(start), events: [event] })
  }
  return groups
}

/** Ancora del capitolo: l'indice dei mesi ci salta sopra. */
export function monthAnchorId(key: string): string {
  return `mese-${key}`
}

/** "Ago" — etichetta cortissima per l'indice dei mesi. */
export function shortMonthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return cap(fmt(new Date(y, m - 1, 1), { month: 'short' })).replace('.', '')
}

/** "3 giorni" / "1 giorno" — usato come pastiglia sulle sagre lunghe. */
export function formatDuration(event: CalendarEvent): string {
  const days = eventDayCount(event)
  return days === 1 ? '1 giorno' : `${days} giorni`
}
