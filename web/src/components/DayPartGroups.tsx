import { MoonStar, Sun, Sunrise, Sunset, CalendarRange, type LucideIcon } from 'lucide-react'
import type { CalendarEvent } from '../lib/googleCalendar'
import type { EventExtras } from '../lib/postersPure'
import { groupByDayPart, type DayPartId } from '../lib/dayparts'
import { EventCard } from './EventCard'
import { DayWeatherTag } from './DayWeatherTag'

const ICONS: Record<DayPartId, LucideIcon> = {
  giorno: CalendarRange,
  mattina: Sunrise,
  pomeriggio: Sun,
  sera: Sunset,
  notte: MoonStar,
}

/** Elenco di un giorno diviso per fascia (mattina/pomeriggio/sera/notte).
 *  Le intestazioni compaiono solo quando il giorno ha almeno due fasce:
 *  con una fascia sola sarebbero rumore sopra una lista già chiara. */
export function DayPartGroups({
  events, shownDay, extrasOf, onSelectEvent, weatherDay,
}: {
  events: CalendarEvent[]
  shownDay: Date
  extrasOf: (id: string) => EventExtras
  onSelectEvent: (e: CalendarEvent) => void
  weatherDay?: string
}) {
  const groups = groupByDayPart(events, shownDay)
  const showHeads = groups.length > 1
  return (
    <>
      {groups.map(({ part, events: partEvents }) => {
        const Icon = ICONS[part.id]
        return (
          <div key={part.id}>
            {showHeads && (
              <h4 className="mt-4 mb-1 flex items-center gap-2 first:mt-2" aria-label={`${part.label}, ${partEvents.length} appuntamenti`}>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.8rem] font-black tracking-wide uppercase ${part.chip}`}>
                  <Icon size={14} aria-hidden />
                  {part.label}
                </span>
                <span className="text-[0.82rem] font-semibold text-ink-faint tabular-nums">{part.range}</span>
                <span className="h-px flex-1 bg-ink/15" aria-hidden />
                <span className="text-[0.82rem] font-bold text-ink-soft tabular-nums">{partEvents.length}</span>
              </h4>
            )}
            <ul className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-6">
              {partEvents.map((e) => (
                <li key={e.id} className="min-w-0">
                  <EventCard event={e} extras={extrasOf(e.id)} onSelect={onSelectEvent} hideDate
                    weather={weatherDay && <DayWeatherTag event={e} day={weatherDay} />} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </>
  )
}
