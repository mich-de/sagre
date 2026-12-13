import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { placeOf } from '../lib/places'
import { eventEndExclusive, eventStart } from '../lib/dates'
import type { CalendarEvent } from '../lib/googleCalendar'

/** Il muro delle locandine: solo quelle vere, intere, come affisse.
 *  Prima le feste in arrivo, poi l'archivio di quelle già passate.
 *  Toccare una locandina apre la scheda della festa sul cartellone
 *  (parametro `e`, lo stesso della home). */
export function Locandine() {
  const { events, loading, error } = useCalendarEvents()
  const { extrasOf } = useEventExtras()

  const { upcoming, archive } = useMemo(() => {
    const now = new Date()
    const withPoster = events
      .map((event) => ({ event, poster: extrasOf(event.id).thumb ?? event.photoUrl }))
      .filter((x): x is { event: CalendarEvent; poster: string } => Boolean(x.poster))
    return {
      upcoming: withPoster
        .filter((x) => eventEndExclusive(x.event) > now)
        .sort((a, b) => eventStart(a.event).getTime() - eventStart(b.event).getTime()),
      archive: withPoster
        .filter((x) => eventEndExclusive(x.event) <= now)
        .sort((a, b) => eventStart(b.event).getTime() - eventStart(a.event).getTime()),
    }
  }, [events, extrasOf])

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Il muro del paese</p>
        <h1 className="mt-2 font-display text-[2.6rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.8rem]">
          Le <span className="italic text-vermiglio">locandine</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
          Quelle vere, come le affiggono gli organizzatori. Tocca una locandina per aprire
          la scheda della festa, con date, luogo e programma.
        </p>
      </section>

      {loading ? (
        <div className="columns-2 gap-4 sm:columns-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="mb-4 aspect-[3/4] animate-pulse bg-paper-2" />
          ))}
        </div>
      ) : error ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">{error}</p>
      ) : (
        <>
          <Wall title="In arrivo" items={upcoming} />
          {archive.length > 0 && <Wall title="Già affisse" items={archive} muted />}
        </>
      )}
    </main>
  )
}

function Wall({
  title,
  items,
  muted,
}: {
  title: string
  items: { event: CalendarEvent; poster: string }[]
  muted?: boolean
}) {
  if (items.length === 0) return null
  return (
    <section className="mt-4 first:mt-0">
      <div className="mb-5 flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
        <h2 className="font-display text-2xl leading-none font-black text-ink sm:text-3xl">
          {title}
        </h2>
        <span className="eyebrow shrink-0">
          {items.length} {items.length === 1 ? 'locandina' : 'locandine'}
        </span>
      </div>
      {/* Colonne masonry: ogni locandina tiene la sua forma vera, niente
          ritagli per farle stare in una griglia uguale. */}
      <div className="columns-2 gap-4 sm:columns-3 sm:gap-5">
        {items.map(({ event, poster }) => {
          const place = placeOf(event.location)
          return (
            <Link
              key={event.id}
              to={`/?e=${encodeURIComponent(event.id)}&vista=list`}
              className="group mb-6 block break-inside-avoid"
            >
              <span className={`poster-pin block ${muted ? 'opacity-80' : ''}`}>
                <img
                  referrerPolicy="no-referrer"
                  src={poster}
                  alt={`Locandina di ${event.title}`}
                  loading="lazy"
                  className="w-full bg-white object-contain"
                />
              </span>
              <span className="mt-2.5 block px-0.5">
                <span className="hand block text-[1.1rem] leading-tight text-ottanio">
                  {eventStart(event).toLocaleDateString('it-IT', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                  {place ? ` · ${place}` : ''}
                </span>
                <span className="mt-0.5 block font-display text-[1.05rem] leading-snug font-bold text-ink group-hover:underline group-hover:decoration-limone group-hover:decoration-[3px] group-hover:underline-offset-4">
                  {event.title}
                </span>
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
