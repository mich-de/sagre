import { MapPin, Star, Image as ImageIcon, CalendarRange, ChevronRight } from 'lucide-react'
import type { CalendarEvent } from '../lib/googleCalendar'
import type { EventExtras } from '../lib/posters'
import { categorize } from '../lib/categorize'
import { DateRange } from './DateRange'
import { eventStart, formatDuration, isMultiDay, isOngoing, isOver, startTime } from '../lib/dates'

interface EventCardProps {
  event: CalendarEvent
  extras: EventExtras
  onSelect: (event: CalendarEvent) => void
  /** Nel riquadro "oggi e domani" la data è già nell'intestazione. */
  hideDate?: boolean
  /** Una voce in più nella riga dei dettagli, accanto all'ora e al luogo. La
   *  riga di cartellone la ospita senza sapere cos'è: il meteo lo va a chiedere
   *  chi la costruisce (`DayWeatherTag` nei pannelli di oggi e domani), così
   *  l'elenco lungo e la griglia non si portano dietro una domanda al servizio
   *  delle previsioni per ognuna delle cento sagre in cartellone. */
  weather?: React.ReactNode
}

const MONTH = (d: Date) => d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '')

/** Riga di cartellone: fascetta di categoria, miniatura, data cubitale.
 *  La usano l'elenco su misura e il riquadro di oggi e domani. */
export function EventCard({ event, extras, onSelect, hideDate, weather }: EventCardProps) {
  const category = categorize(event.title, event.description, extras.category)
  const start = eventStart(event)
  const ongoing = isOngoing(event)
  const over = isOver(event)
  const cancelled = extras.status === 'annullato'
  const time = startTime(event)
  /* Locandina dell'ufficio manifesti, o in mancanza la foto del calendario. */
  const thumb = extras.thumb ?? event.photoUrl

  return (
    <button
      onClick={() => onSelect(event)}
      className={`group flex w-full items-stretch overflow-hidden rounded-2xl border border-ink/10 bg-paper-hi text-left shadow-[0_10px_28px_-16px_rgba(15,40,38,0.35)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-16px_rgba(15,40,38,0.4)] ${
        over && !ongoing ? 'opacity-60' : ''
      }`}
    >
      <span className="w-1 shrink-0" style={{ backgroundColor: category.color }} aria-hidden />

      {!hideDate && (
        <span className="flex w-14 shrink-0 flex-col items-center justify-center py-2">
          <span className="font-display text-2xl leading-none font-extrabold text-ink">{start.getDate()}</span>
          <span className="mt-0.5 text-[0.55rem] font-bold tracking-[0.04em] uppercase text-ink-faint">
            {MONTH(start)}
          </span>
        </span>
      )}

      {thumb && (
        <span className="my-2 ml-1 w-16 shrink-0 overflow-hidden rounded-xl sm:w-20">
          <img referrerPolicy="no-referrer" src={thumb} alt="" className="aspect-[4/5] h-full w-full object-cover sm:aspect-auto" />
        </span>
      )}

      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3 py-2.5">
        <span className="flex flex-wrap items-center gap-1.5">
          {ongoing && !cancelled && (
            <span className="flex items-center gap-1 rounded-full bg-vermiglio px-2 py-0.5 text-[0.62rem] font-bold tracking-[0.04em] uppercase text-white">
              <span className="h-1 w-1 rounded-full bg-paper-hi" aria-hidden />
              In corso
            </span>
          )}
          {cancelled && (
            <span className="rounded-full bg-ink px-2 py-0.5 text-[0.62rem] font-bold tracking-[0.04em] uppercase text-white">
              Annullato
            </span>
          )}
          {extras.status === 'rinviato' && (
            <span className="rounded-full bg-paper-3 px-2 py-0.5 text-[0.62rem] font-bold tracking-[0.04em] uppercase text-ink">
              Rinviato
            </span>
          )}
          {extras.featured && (
            <span className="flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-[0.62rem] font-bold tracking-[0.04em] uppercase text-ink">
              <Star size={9} />
              In evidenza
            </span>
          )}
          <span
            className="rounded-full px-2 py-0.5 text-[0.62rem] font-bold tracking-[0.04em] uppercase"
            style={{ color: category.color, backgroundColor: `${category.color}1a` }}
          >
            {category.label}
          </span>
        </span>

        <span
          className={`line-clamp-2 font-display text-base leading-snug font-extrabold text-ink sm:text-lg ${
            cancelled ? 'line-through decoration-vermiglio decoration-2' : ''
          }`}
        >
          {event.title}
        </span>

        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.78rem] text-ink-soft">
          {time && <span className="font-semibold tabular-nums">{time}</span>}
          {hideDate && !time && <span className="font-semibold">Tutto il giorno</span>}
          {/* Davanti al luogo: il luogo è l'unica voce che si accorcia con i tre
              puntini, e quel che le sta dietro rischia di non vedersi mai. */}
          {weather}
          {!hideDate && isMultiDay(event) && (
            <span className="flex items-center gap-1 whitespace-nowrap">
              <CalendarRange size={11} />
              {formatDuration(event)}
            </span>
          )}
          {event.location && (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin size={11} className="shrink-0" />
              <span className="truncate">{event.location}</span>
            </span>
          )}
          {thumb && (
            <span className="flex items-center gap-1 text-ink-faint sm:hidden">
              <ImageIcon size={11} />
              Locandina
            </span>
          )}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2 pr-3">
        {isMultiDay(event) && !hideDate && (
          <DateRange
            event={event}
            className="hidden font-display text-sm font-extrabold whitespace-nowrap text-ink-faint lg:block"
          />
        )}
        <ChevronRight size={16} className="text-ink-faint transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  )
}
