import { CalendarX } from 'lucide-react'
import type { CalendarEvent } from '../lib/googleCalendar'
import type { EventExtras } from '../lib/postersPure'
import { EventCard } from './EventCard'
import { DayWeatherTag } from './DayWeatherTag'
import { addDays, eventStart, isoDay, startOfDay, weekendWindow } from '../lib/dates'
import { relevantDay } from '../lib/chrono'

/* Vista predefinita del cartellone: ogni appuntamento compare UNA volta sola,
   nella prima sezione che lo riguarda. Niente pannello "Oggi" sopra e stesso
   elenco sotto: era la duplicazione che rendeva la home confusionaria. */

interface Props {
  events: CalendarEvent[]
  extrasOf: (id: string) => EventExtras
  onSelectEvent: (e: CalendarEvent) => void
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const fullDay = (d: Date) =>
  cap(d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }))
const shortDay = (d: Date) =>
  cap(d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })).replace('.', '')


function Section({
  id, title, subtitle, events, extrasOf, onSelectEvent, accent, emptyText, groupByDay, weatherDay,
}: {
  id: string; title: string; subtitle: string; events: CalendarEvent[]
  extrasOf: Props['extrasOf']; onSelectEvent: Props['onSelectEvent']
  accent?: boolean; emptyText?: string; groupByDay?: boolean; weatherDay?: string
}) {
  const today = startOfDay(new Date())
  const days: Array<{ key: string; label: string; events: CalendarEvent[] }> = []
  if (groupByDay) {
    for (const e of events) {
      const d = relevantDay(e, today)
      const key = isoDay(d)
      const last = days[days.length - 1]
      if (last?.key === key) last.events.push(e)
      else days.push({ key, label: fullDay(d), events: [e] })
    }
  }
  return (
    <section id={id} className="scroll-mt-32" aria-label={title}>
      <header className={`flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t-[3px] pt-3 pb-1 ${accent ? 'border-vermiglio' : 'border-ink/70'}`}>
        <h2 className="font-display text-[1.65rem] leading-none font-black tracking-tight text-ink uppercase sm:text-3xl">
          {title}
          <span className={accent ? 'text-vermiglio' : 'text-ink-soft'}> · {events.length}</span>
        </h2>
        <p className="text-[0.92rem] font-semibold text-ottanio">{subtitle}</p>
      </header>
      {events.length === 0 ? (
        <p className="flex items-center gap-2 py-4 text-[0.95rem] font-medium text-ink-soft">
          <CalendarX size={16} className="shrink-0 text-ink-faint" aria-hidden />
          {emptyText ?? 'Niente in programma.'}
        </p>
      ) : groupByDay ? (
        days.map((day) => (
          <div key={day.key}>
            <h3 className="sticky top-[var(--header-h)] z-10 -mx-1 flex items-baseline justify-between gap-3 border-b border-ink/25 bg-paper px-2 py-2">
              <span className="font-display text-[1.05rem] font-black text-ink capitalize sm:text-lg">{day.label}</span>
              <span className="eyebrow shrink-0">{day.events.length} {day.events.length === 1 ? 'appuntamento' : 'appuntamenti'}</span>
            </h3>
            <ul>
              {day.events.map((e) => (
                <li key={e.id}><EventCard event={e} extras={extrasOf(e.id)} onSelect={onSelectEvent} hideDate /></li>
              ))}
            </ul>
          </div>
        ))
      ) : (
        <ul>
          {events.map((e) => (
            <li key={e.id}>
              <EventCard event={e} extras={extrasOf(e.id)} onSelect={onSelectEvent} hideDate
                weather={weatherDay && <DayWeatherTag event={e} day={weatherDay} />} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function ChronoSections({ events, extrasOf, onSelectEvent }: Props) {
  const today = startOfDay(new Date())
  const tomorrow = addDays(today, 1)
  const wk = weekendWindow(today)
  const sorted = [...events].sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())
  const bucket = (pred: (d: Date) => boolean) => sorted.filter((e) => pred(relevantDay(e, today)))
  const oggi = bucket((d) => d.getTime() === today.getTime())
  const domani = bucket((d) => d.getTime() === tomorrow.getTime())
  const weekend = bucket((d) => d >= wk.from && d <= wk.to && d.getTime() !== today.getTime() && d.getTime() !== tomorrow.getTime())
  const prossimi = bucket((d) => d > tomorrow && !(d >= wk.from && d <= wk.to))
  const wkLabel = `${shortDay(wk.from)} – ${shortDay(wk.to)}`

  return (
    <div className="space-y-9">
      <Section id="oggi" title="Oggi" subtitle={fullDay(today)} events={oggi} accent
        extrasOf={extrasOf} onSelectEvent={onSelectEvent} weatherDay={isoDay(today)}
        emptyText="Oggi niente in programma: guarda domani qui sotto." />
      <Section id="domani" title="Domani" subtitle={fullDay(tomorrow)} events={domani}
        extrasOf={extrasOf} onSelectEvent={onSelectEvent} weatherDay={isoDay(tomorrow)}
        emptyText="Domani niente in programma." />
      {weekend.length > 0 && (
        <Section id="weekend" title="Questo weekend" subtitle={wkLabel} events={weekend} groupByDay
          extrasOf={extrasOf} onSelectEvent={onSelectEvent} />
      )}
      {prossimi.length > 0 && (
        <Section id="prossimi" title="Prossimi giorni" subtitle="in ordine di data" events={prossimi} groupByDay
          extrasOf={extrasOf} onSelectEvent={onSelectEvent} />
      )}
    </div>
  )
}
