import { CalendarX } from 'lucide-react'
import { currentLocale } from '../lib/i18n'
import type { CalendarEvent } from '../lib/googleCalendar'
import type { EventExtras } from '../lib/postersPure'
import { DayPartGroups } from './DayPartGroups'
import { addDays, eventStart, isoDay, startOfDay, weekendWindow } from '../lib/dates'
import { relevantDay } from '../lib/chrono'

/* Vista predefinita del cartellone: ogni appuntamento compare UNA volta sola,
   nella prima sezione che lo riguarda. Niente pannello "Oggi" sopra e stesso
   elenco sotto: era la duplicazione che rendeva la home confusionaria. */

interface Props {
  events: CalendarEvent[]
  /** Elenco completo filtrato: distingue una sezione davvero vuota da una
   *  che ha appuntamenti solo in un'altra pagina. */
  allEvents?: CalendarEvent[]
  extrasOf: (id: string) => EventExtras
  onSelectEvent: (e: CalendarEvent) => void
  /** Oltre la prima pagina Oggi e Domani, se vuoti, non si mostrano:
   *  sono già passati, non sono "niente in programma". */
  hideEmpty?: boolean
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const fullDay = (d: Date) =>
  cap(d.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' }))
const shortDay = (d: Date) =>
  cap(d.toLocaleDateString(currentLocale(), { weekday: 'short', day: 'numeric', month: 'short' })).replace('.', '')


function Section({
  id, title, subtitle, events, extrasOf, onSelectEvent, accent, emptyText, groupByDay, weatherDay,
}: {
  id: string; title: string; subtitle: string; events: CalendarEvent[]
  extrasOf: Props['extrasOf']; onSelectEvent: Props['onSelectEvent']
  accent?: boolean; emptyText?: string; groupByDay?: boolean; weatherDay?: string
}) {
  const today = startOfDay(new Date())
  const days: Array<{ key: string; label: string; date: Date; events: CalendarEvent[] }> = []
  if (groupByDay) {
    for (const e of events) {
      const d = relevantDay(e, today)
      const key = isoDay(d)
      const last = days[days.length - 1]
      if (last?.key === key) last.events.push(e)
      else days.push({ key, label: fullDay(d), date: d, events: [e] })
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
            <DayPartGroups events={day.events} shownDay={day.date} extrasOf={extrasOf} onSelectEvent={onSelectEvent} />
          </div>
        ))
      ) : (
        <DayPartGroups events={events} shownDay={weatherDay ? new Date(weatherDay + 'T12:00:00') : today}
          extrasOf={extrasOf} onSelectEvent={onSelectEvent} weatherDay={weatherDay} />
      )}
    </section>
  )
}

export function ChronoSections({ events, allEvents, extrasOf, onSelectEvent, hideEmpty }: Props) {
  const today = startOfDay(new Date())
  const tomorrow = addDays(today, 1)
  const wk = weekendWindow(today)
  const bucketsOf = (list: CalendarEvent[]) => {
    const sorted = [...list].sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())
    const bucket = (pred: (d: Date) => boolean) => sorted.filter((e) => pred(relevantDay(e, today)))
    return {
      oggi: bucket((d) => d.getTime() === today.getTime()),
      domani: bucket((d) => d.getTime() === tomorrow.getTime()),
      weekend: bucket((d) => d >= wk.from && d <= wk.to && d.getTime() !== today.getTime() && d.getTime() !== tomorrow.getTime()),
      prossimi: bucket((d) => d > tomorrow && !(d >= wk.from && d <= wk.to)),
    }
  }
  const shown = bucketsOf(events)
  const whole = bucketsOf(allEvents ?? events)
  const { oggi, domani, weekend, prossimi } = shown
  const wkLabel = `${shortDay(wk.from)} – ${shortDay(wk.to)}`

  return (
    <div className="space-y-9">
      {(oggi.length > 0 || (whole.oggi.length === 0 && !hideEmpty)) && (
        <Section id="oggi" title="Oggi" subtitle={fullDay(today)} events={oggi} accent
          extrasOf={extrasOf} onSelectEvent={onSelectEvent} weatherDay={isoDay(today)}
          emptyText="Oggi niente in programma: guarda domani qui sotto." />
      )}
      {(domani.length > 0 || (whole.domani.length === 0 && !hideEmpty)) && (
        <Section id="domani" title="Domani" subtitle={fullDay(tomorrow)} events={domani}
          extrasOf={extrasOf} onSelectEvent={onSelectEvent} weatherDay={isoDay(tomorrow)}
          emptyText="Domani niente in programma." />
      )}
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
