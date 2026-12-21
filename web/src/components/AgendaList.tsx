import { useMemo } from 'react'
import { currentLocale } from '../lib/i18n'
import { CalendarX } from 'lucide-react'
import type { CalendarEvent } from '../lib/googleCalendar'
import type { EventExtras } from '../lib/postersPure'
import { EventCard } from './EventCard'
import { DayPartGroups } from './DayPartGroups'
import { addDays, eventStart, isoDay, parseEventDate, startOfDay } from '../lib/dates'

interface AgendaListProps {
  events: CalendarEvent[]
  extrasOf: (eventId: string) => EventExtras
  onSelectEvent: (event: CalendarEvent) => void
  emptyText?: string
  /** Ordine scelto dal lettore (alfabetico, ultimi aggiunti): gli eventi
   *  arrivano già ordinati e i mesi non c'entrano più niente. */
  flat?: boolean
  /** Inizio di un intervallo su misura: chi è già iniziato prima si raggruppa
   *  qui invece che sotto il proprio giorno di partenza. */
  fromDay?: string
}

/** Elenco fatto in casa al posto di quello di FullCalendar: qui ci stanno la
 *  miniatura della locandina, i timbri di stato e le sagre lunghe raccontate
 *  per intero, cose che la vista `listMonth` non sa disegnare. */
export function AgendaList({ events, extrasOf, onSelectEvent, emptyText, flat, fromDay }: AgendaListProps) {
  /* Raggruppato per GIORNO, non per mese: chi sfoglia vuole sapere cosa
     c'è oggi e domani, non in che mese siamo. */
  const days = useMemo(() => {
    if (flat) return []
    const today = startOfDay(new Date())
    const tomorrow = addDays(today, 1)
    const anchor = fromDay ? startOfDay(parseEventDate(fromDay)) : null
    const groups: Array<{ key: string; label: string; date: Date; events: CalendarEvent[] }> = []
    for (const event of events) {
      const start = startOfDay(eventStart(event))
      let d = start < today ? today : start
      if (anchor && d < anchor) d = anchor
      const key = isoDay(d)
      const rel = d.getTime() === today.getTime() ? 'Oggi · ' : d.getTime() === tomorrow.getTime() ? 'Domani · ' : ''
      const label = rel + d.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' })
      const group = groups.find((g) => g.key === key)
      if (group) group.events.push(event)
      else groups.push({ key, label, date: d, events: [event] })
    }
    return groups.sort((a, b) => a.date.getTime() - b.date.getTime())
  }, [events, flat, fromDay])

  /* Quando una selezione filtrata (es. una categoria specifica) ha pochi eventi
     sparsi su molti giorni diversi, raggrupparli per mese in una griglia a due
     colonne con il timbro data su ogni riga evita decine di bande semivuote. */
  const compactByMonth = useMemo(() => {
    if (flat || days.length < 2 || events.length / days.length >= 1.8) return null
    const groups: Array<{ key: string; label: string; events: CalendarEvent[] }> = []
    for (const day of days) {
      const key = `${day.date.getFullYear()}-${String(day.date.getMonth() + 1).padStart(2, '0')}`
      const label = day.date.toLocaleDateString(currentLocale(), { month: 'long', year: 'numeric' })
      const group = groups.find((g) => g.key === key)
      if (group) group.events.push(...day.events)
      else groups.push({ key, label, events: [...day.events] })
    }
    return groups
  }, [flat, days, events.length])

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <CalendarX size={26} className="text-ink-faint" />
        <p className="hand max-w-xs text-[1.3rem] text-ink-soft">
          {emptyText ?? 'Nessun appuntamento in cartellone con questi filtri.'}
        </p>
      </div>
    )
  }

  if (flat) {
    return (
      <ul className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-6">
        {events.map((event) => (
          <li key={event.id} className="min-w-0">
            <EventCard event={event} extras={extrasOf(event.id)} onSelect={onSelectEvent} />
          </li>
        ))}
      </ul>
    )
  }

  if (compactByMonth) {
    return (
      <div className="space-y-6">
        {compactByMonth.map((month) => (
          <section key={month.key}>
            <div
              style={{ scrollMarginTop: 'calc(var(--header-h) + 0.75rem)' }}
              className="sticky top-[var(--header-h)] z-10 -mx-1 flex items-baseline justify-between gap-3 border-b-2 border-ink bg-paper px-2 py-2"
            >
              <h3 className="font-display text-[1.15rem] leading-tight font-black capitalize text-ink sm:text-2xl">
                {month.label}
              </h3>
              <span className="eyebrow shrink-0">
                {month.events.length} {month.events.length === 1 ? 'appuntamento' : 'appuntamenti'}
              </span>
            </div>
            <ul className="mt-1 grid grid-cols-1 lg:grid-cols-2 lg:gap-x-6">
              {month.events.map((event) => (
                <li key={event.id} className="min-w-0">
                  <EventCard event={event} extras={extrasOf(event.id)} onSelect={onSelectEvent} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {days.map((day) => (
        <section key={day.key}>
          <div
            style={{ scrollMarginTop: 'calc(var(--header-h) + 0.75rem)' }}
            className="sticky top-[var(--header-h)] z-10 -mx-1 flex items-baseline justify-between gap-3 border-b-2 border-ink bg-paper px-2 py-2"
          >
            <h3 className="font-display text-[1.15rem] leading-tight font-black capitalize text-ink sm:text-2xl">
              {day.label}
            </h3>
            <span className="eyebrow shrink-0">
              {day.events.length} {day.events.length === 1 ? 'appuntamento' : 'appuntamenti'}
            </span>
          </div>
          <div className="mt-1">
            <DayPartGroups events={day.events} shownDay={day.date} extrasOf={extrasOf} onSelectEvent={onSelectEvent} />
          </div>
        </section>
      ))}
    </div>
  )
}
