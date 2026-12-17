import { MapPin, Star, CalendarRange, ChevronRight, Camera } from 'lucide-react'
import { currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import type { CalendarEvent } from '../lib/googleCalendar'
import { resolvePoster, type EventExtras } from '../lib/postersPure'
import { categorize } from '../lib/categorize'
import { instagramHandle } from '../lib/social'
import { DateRange } from './DateRange'
import { AiAutoBadge } from './AiAutoBadge'
import { OngoingBadge } from './OngoingBadge'
import { PosterImg } from './PosterImg'
import { eventStart, formatDuration, isMultiDay, isOngoing, isOver, eventTimeLabel } from '../lib/dates'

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

const MONTH = (d: Date) => d.toLocaleDateString(currentLocale(), { month: 'short' }).replace('.', '')

/** Riga di cartellone: fascetta di categoria, miniatura, data cubitale.
 *  La usano l'elenco su misura e il riquadro di oggi e domani. */
export function EventCard({ event, extras, onSelect, hideDate, weather }: EventCardProps) {
  const category = categorize(event.title, event.description, extras.category)
  const start = eventStart(event)
  const ongoing = isOngoing(event)
  const over = isOver(event)
  const cancelled = extras.status === 'annullato'
  const time = eventTimeLabel(event)
  /* Locandina dalla scheda evento o dal CSV, con fallback alla foto calendario. */
  const thumb = resolvePoster(event, extras)
  /* Il profilo Instagram dell'evento, in piccolo sotto il luogo: dice da
     dove viene la locandina senza aprire la scheda. */
  const handle = instagramHandle(event.description)

  return (
    <button
      onClick={() => onSelect(event)}
      className={`event-row group flex w-full items-stretch gap-2.5 border-b border-ink/15 bg-transparent px-0.5 py-3 sm:gap-4 sm:px-2 text-left transition-colors hover:bg-paper-hi sm:gap-4 sm:px-2 ${
        over && !ongoing ? 'opacity-55' : ''
      }`}
    >
      {/* Data da manifesto: numero grande in serif, giorno sotto. */}
      {!hideDate && (
        <span className="flex w-10 shrink-0 flex-col items-center pt-0.5 sm:w-14">
          <span className="font-display text-[1.55rem] leading-none sm:text-[1.9rem] font-black text-ink">{start.getDate()}</span>
          <span className="mt-1 text-[0.62rem] font-extrabold tracking-[0.14em] uppercase text-vermiglio">
            {MONTH(start)}
          </span>
          <span className="hand mt-0.5 text-[1.05rem] leading-none text-ink-soft">
            {start.toLocaleDateString(currentLocale(), { weekday: 'short' }).replace('.', '')}
          </span>
        </span>
      )}

      {/* La locandina affissa: verticale, intera il più possibile, con la
          sua cornicetta bianca. Senza locandina, un manifesto solo testo
          in miniatura: iniziale grande e colore della categoria. */}
      {thumb ? (
        <span className="poster-pin aspect-[3/4] w-14 shrink-0 self-start sm:w-24">
          <PosterImg
            src={thumb}
            fallback={thumb === event.photoUrl ? extras.thumb : event.photoUrl}
            alt=""
            className="h-full w-full bg-paper-2 object-contain"
          />
        </span>
      ) : (
        <span
          className="flex aspect-[3/4] w-14 shrink-0 flex-col items-center justify-center gap-1 self-start border border-ink/20 px-1 text-center sm:w-24"
          style={{ backgroundColor: `${category.color}14` }}
          aria-hidden
        >
          <span className="font-display text-3xl leading-none font-black" style={{ color: category.color }}>
            {start.getDate()}
          </span>
          <span className="text-[0.55rem] leading-tight font-extrabold tracking-[0.12em] uppercase text-ink-soft">
            {category.label}
          </span>
        </span>
      )}

      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-0.5">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span
            className="text-[0.72rem] font-extrabold tracking-[0.12em] uppercase"
            style={{ color: category.color }}
          >
            {category.label}
          </span>
          <AiAutoBadge autoAi={event.autoAi} />
          {ongoing && !cancelled && <OngoingBadge event={event} compact />}
          {cancelled && <span className="stamp-label text-ink">Annullato</span>}
          {extras.status === 'rinviato' && <span className="stamp-label text-ink-soft">Rinviato</span>}
          {extras.featured && (
            <span className="flex items-center gap-1 text-[0.72rem] font-extrabold tracking-[0.12em] uppercase text-senape">
              <Star size={10} fill="currentColor" />
              Segnalata
            </span>
          )}
        </span>

        <span
          className={`font-display text-[1.05rem] leading-[1.15] [overflow-wrap:anywhere] font-bold text-ink group-hover:underline group-hover:decoration-limone group-hover:decoration-[3px] group-hover:underline-offset-4 sm:text-[1.35rem] ${
            cancelled ? 'line-through decoration-vermiglio decoration-2' : ''
          }`}
        >
          <span data-no-translate>{localizedTitle(event)}</span>
        </span>

        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.88rem] text-ink-soft sm:text-[0.92rem]">
          {time ? (
            <span className="inline-flex items-center whitespace-nowrap border border-ink/25 bg-paper-hi px-2 py-0.5 font-display text-[0.95rem] font-black text-vermiglio tabular-nums">
              {time}
            </span>
          ) : (
            hideDate && <span className="font-semibold">Tutto il giorno</span>
          )}
          {weather}
          {!hideDate && isMultiDay(event) && (
            <span className="flex items-center gap-1 whitespace-nowrap">
              <CalendarRange size={12} />
              {formatDuration(event)}
            </span>
          )}
          {event.location && (
            <span className="flex min-w-0 items-start gap-1">
              <MapPin size={12} className="mt-1 shrink-0 text-vermiglio" />
              <span className="font-medium break-words" data-no-translate>{localizedLocation(event)}</span>
            </span>
          )}
          {handle && (
            <span className="flex items-center gap-1 text-[0.8rem] font-semibold text-ottanio">
              <Camera size={11} className="shrink-0" aria-hidden />
              @{handle}
            </span>
          )}
        </span>
      </span>

      <span className="flex shrink-0 flex-col items-end justify-center gap-1">
        {isMultiDay(event) && !hideDate && (
          <DateRange
            event={event}
            className="hidden font-display text-base font-bold whitespace-nowrap text-ink-soft lg:block"
          />
        )}
        <ChevronRight size={17} className="hidden text-ink-faint transition-transform group-hover:translate-x-0.5 sm:block" />
      </span>
    </button>
  )
}
