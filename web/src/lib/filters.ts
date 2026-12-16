import type { CalendarEvent } from './googleCalendar'
import {
  addDays,
  eventEndInclusive,
  eventStart,
  isOngoing,
  isOver,
  parseEventDate,
  startOfDay,
  weekendWindow,
} from './dates'

/* ---------------------------------------------------------------------------
 * Filtri e ordinamento del cartellone, tenuti fuori dai componenti perché li
 * usano in tre: la barra dei filtri per disegnarsi, la home per filtrare,
 * l'indirizzo del browser per ricordarseli.
 * ------------------------------------------------------------------------- */

export type CalendarViewMode = 'grid' | 'list' | 'map'
export type TimeRange = 'futuri' | 'weekend' | 'settimana' | 'intervallo'
export type SortKey = 'prossimi' | 'recenti' | 'alfabetico'

/** Righe per pagina nell'elenco: abbastanza da vedere una giornata intera,
 *  poche da non gonfiare il DOM con centinaia di schede. */
export const LIST_PAGE_SIZE = 24

export const RANGES: Array<{ key: TimeRange; label: string }> = [
  { key: 'futuri', label: 'In arrivo' },
  { key: 'weekend', label: 'Questo fine settimana' },
  { key: 'settimana', label: 'Prossimi 7 giorni' },
  { key: 'intervallo', label: 'Data o periodo' },
]

export const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: 'prossimi', label: 'Prima i prossimi' },
  { key: 'recenti', label: 'Ultimi aggiunti' },
  { key: 'alfabetico', label: 'Ordine alfabetico' },
]

/** Finestra temporale dell'elenco. L'intervallo su misura si misura sulla
 *  sovrapposizione, non sull'inizio: una sagra di tre giorni che comincia il
 *  giorno prima del "da" è comunque in cartellone dentro l'intervallo. */
export function inTimeRange(
  event: CalendarEvent,
  range: TimeRange,
  from: string,
  to: string,
  now: Date = new Date()
): boolean {
  /* Vista pubblica: solo in corso e futuri, in ogni filtro. Lo storico
     resta nel calendario sorgente, non sul cartellone. */
  if (isOver(event, now)) return false
  if (range === 'intervallo') {
    if (from && startOfDay(eventEndInclusive(event)) < parseEventDate(from)) return false
    if (to && startOfDay(eventStart(event)) > parseEventDate(to)) return false
    return true
  }
  if (range === 'settimana' && eventStart(event) >= addDays(startOfDay(now), 8)) return false
  if (range === 'weekend') {
    /* Come l'intervallo su misura, per sovrapposizione: una sagra che comincia
       il giovedì e finisce la domenica è una sagra del fine settimana. */
    const { from: saturday, to: sunday } = weekendWindow(now)
    if (startOfDay(eventEndInclusive(event)) < saturday) return false
    if (startOfDay(eventStart(event)) > sunday) return false
  }
  return true
}

/** Una sola categoria alla volta: ogni evento ha una classificazione,
 *  quindi accendere «Brunch» e «Tombolata» insieme faceva sembrare un
 *  brunch anche una tombolata. Ricliccare quella attiva la spegne. */
export function toggleCategory(categories: string[], key: string): string[] {
  return categories.length === 1 && categories[0] === key ? [] : [key]
}

/** `recenti` guarda quando l'evento è stato scritto sul calendario, non quando
 *  si svolge: serve a vedere cosa è comparso da poco. */
export function sortEvents(events: CalendarEvent[], sort: SortKey): CalendarEvent[] {
  const list = [...events]
  if (sort === 'alfabetico') return list.sort((a, b) => a.title.localeCompare(b.title, 'it'))
  if (sort === 'recenti') return list.sort((a, b) => (b.created ?? '').localeCompare(a.created ?? ''))
  /* In corso prima (per data di fine: chi chiude prima va visto prima),
     poi futuri per inizio crescente. Senza, un evento iniziato a novembre
     e ancora aperto sembrava passato in testa all'elenco. */
  const now = new Date()
  return list.sort((a, b) => {
    const ao = isOngoing(a, now), bo = isOngoing(b, now)
    if (ao !== bo) return ao ? -1 : 1
    if (ao && bo) return eventEndInclusive(a).getTime() - eventEndInclusive(b).getTime()
    return eventStart(a).getTime() - eventStart(b).getTime()
  })
}
