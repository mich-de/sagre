import { currentLocale } from '../lib/i18n'
import { eventEndInclusive, isMultiDay, isOngoing } from '../lib/dates'
import type { CalendarEvent } from '../lib/googleCalendar'

/** Badge per eventi plurigiorno già iniziati: senza, una locandina con
 *  data di inizio passata (es. Luci d'Artista dal 7 novembre) sembra
 *  un evento finito. Mostra sempre fino a quando resta in corso. */
export function OngoingBadge({ event, compact = false }: { event: CalendarEvent; compact?: boolean }) {
  if (!isOngoing(event)) return null
  const until = eventEndInclusive(event).toLocaleDateString(currentLocale(), {
    day: 'numeric',
    month: 'short',
    ...(compact ? {} : { year: 'numeric' }),
  })
  return (
    <span className="inline-flex items-center gap-1.5 bg-vermiglio px-2 py-0.5 text-[0.68rem] font-black tracking-[0.12em] text-white uppercase shadow-[2px_2px_0_#1b2340]">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden />
      <span>{isMultiDay(event) ? `IN CORSO · fino al ${until}` : 'IN CORSO'}</span>
    </span>
  )
}
