import { useMemo } from 'react'
import { currentLocale } from '../lib/i18n'
import { localizedTitle } from '../lib/eventI18n'
import { Link, useSearchParams } from 'react-router-dom'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { CATEGORIES, categorize, categoryByKey } from '../lib/categorize'
import { placeOf } from '../lib/places'
import { resolvePoster } from '../lib/postersPure'
import { PosterImg } from '../components/PosterImg'
import { eventEndExclusive, eventEndInclusive, eventStart, isOngoing } from '../lib/dates'
import { OngoingBadge } from '../components/OngoingBadge'
import type { CalendarEvent } from '../lib/googleCalendar'
import { eventSlug } from '../lib/eventUrl'

interface PosterItem {
  event: CalendarEvent
  poster: string
  /** Chiave categoria (vedi lib/categorize), per il filtro sul muro. */
  category: string
  /** Tutte le date della serie che usano questa locandina. */
  dates: CalendarEvent[]
}

/** Il muro delle locandine: solo quelle vere, intere, come affisse.
 *  Solo feste in corso o in arrivo: le passate non stanno sul muro.
 *  Toccare una locandina apre la scheda della festa sul cartellone
 *  (parametro `e`, lo stesso della home). */
export function Locandine() {
  const { events, loading, error } = useCalendarEvents()
  const { extrasOf } = useEventExtras()
  /* Filtro per categoria nell'indirizzo (?categoria=tombolata), così si
     può linkare dritto la sezione, es. le tombolate scostumate. */
  const [params, setParams] = useSearchParams()
  const rawCategory = params.get('categoria')
  const active =
    categoryByKey(rawCategory)?.key ??
    (rawCategory === 'tombolata-scostumata'
      ? 'tombolata'
      : rawCategory === 'sagre' || rawCategory === 'culinari'
        ? 'sagra'
        : rawCategory === 'brunch'
          ? 'brunch-natalizi'
          : rawCategory === 'cenoni' || rawCategory === 'capodanno'
            ? 'cenoni-capodanno'
            : null)
  const setCategory = (key: string | null) => {
    const next = new URLSearchParams(params)
    if (key) next.set('categoria', key)
    else next.delete('categoria')
    setParams(next, { replace: true })
  }

  const { upcoming } = useMemo(() => {
    const now = new Date()
    const withPoster = events
      .map((event) => ({
        event,
        poster: resolvePoster(event, extrasOf(event.id)),
        category: categorize(event.title, event.description, extrasOf(event.id).category).key,
      }))
      .filter(
        (x): x is { event: CalendarEvent; poster: string; category: string } =>
          Boolean(x.poster)
      )
    /* Una locandina per serie: le feste ricorrenti riusano lo stesso
       manifesto, e appenderlo tre volte sul muro è un doppione, non
       informazione. Si raggruppa per immagine (senza i parametri di
       cache-busting) e le date finiscono tutte in didascalia.
       Ma i cartelloni di programma (Meta, Sant'Agnello) sono condivisi
       da eventi di categorie diverse: raggruppare solo per immagine
       nascondeva i concerti sotto la categoria del primo evento.
       La chiave include quindi la categoria. */
    /* Solo in corso/futuri, ordinati da oggi in avanti: prima gli eventi
       plurigiorno già iniziati (per data di fine, con badge IN CORSO),
       poi i futuri per inizio crescente. Causa del bug segnalato: le
       locandine di eventi lunghi iniziati settimane prima (es. Luci
       d'Artista dal 7 novembre) stavano in testa con la sola data di
       inizio passata e sembravano eventi finiti. */
    const dedupe = (items: typeof withPoster) => {
      const byPoster = new Map<string, PosterItem>()
      const sorted = [...items].sort(
        (a, b) => eventStart(a.event).getTime() - eventStart(b.event).getTime()
      )
      for (const item of sorted) {
        const key = `${item.poster.split('?')[0]}|${item.category}`
        const group = byPoster.get(key)
        if (group) group.dates.push(item.event)
        else byPoster.set(key, { ...item, dates: [item.event] })
      }
      const groups = [...byPoster.values()]
      for (const group of groups) {
        group.dates.sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())
        /* Scheda rappresentativa: la prima data in corso o futura. */
        group.event = group.dates[0]
      }
      return groups.sort((a, b) => {
        const ao = isOngoing(a.event, now), bo = isOngoing(b.event, now)
        if (ao !== bo) return ao ? -1 : 1
        if (ao && bo)
          return eventEndInclusive(a.event).getTime() - eventEndInclusive(b.event).getTime()
        return eventStart(a.event).getTime() - eventStart(b.event).getTime()
      })
    }
    return {
      upcoming: dedupe(withPoster.filter((x) => eventEndExclusive(x.event) > now)),
    }
  }, [events, extrasOf])

  /* Chip solo per le categorie davvero appese al muro, con conteggio
     sulle locandine (deduplicate) in arrivo. L'ordine è
     quello di CATEGORIES: Tombolata scostumata per prima. */
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of upcoming)
      map.set(item.category, (map.get(item.category) ?? 0) + 1)
    return map
  }, [upcoming])
  const present = CATEGORIES.filter((c) => counts.has(c.key))
  const total = upcoming.length
  const shownUpcoming = active ? upcoming.filter((i) => i.category === active) : upcoming
  const activeLabel = active ? categoryByKey(active)?.label : null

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
          {present.length > 1 && (
            <div
              className="no-scrollbar -mx-4 mb-7 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
              role="group"
              aria-label="Filtra le locandine per categoria"
            >
              <CategoryChip
                label="Tutte"
                count={total}
                on={!active}
                onClick={() => setCategory(null)}
              />
              {present.map((c) => (
                <CategoryChip
                  key={c.key}
                  label={c.label}
                  count={counts.get(c.key) ?? 0}
                  color={c.color}
                  on={active === c.key}
                  onClick={() => setCategory(active === c.key ? null : c.key)}
                />
              ))}
            </div>
          )}
          <Wall
            title="In arrivo"
            items={shownUpcoming}
            emptyText={
              activeLabel
                ? `Nessuna locandina “${activeLabel}” in corso o in arrivo.`
                : undefined
            }
          />
        </>
      )}
    </main>
  )
}

function CategoryChip({
  label,
  count,
  color,
  on,
  onClick,
}: {
  label: string
  count: number
  color?: string
  on: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`tap-grow tile-chip flex shrink-0 items-center gap-1.5 border px-3 py-1.5 text-[0.82rem] font-bold whitespace-nowrap transition ${
        on
          ? 'border-transparent text-white'
          : 'border-ink/30 bg-paper-hi text-ink-soft hover:border-ink hover:text-ink'
      }`}
      style={on ? { backgroundColor: color ?? '#26190f' } : undefined}
    >
      {color && (
        <span
          className="h-2 w-2 rotate-45"
          style={{ backgroundColor: on ? 'transparent' : color }}
          aria-hidden
        />
      )}
      {label} · {count}
    </button>
  )
}

function Wall({
  title,
  items,
  muted,
  emptyText,
}: {
  title: string
  items: PosterItem[]
  muted?: boolean
  emptyText?: string
}) {
  if (items.length === 0 && !emptyText) return null
  return (
    <section className="mt-8 first:mt-0">
      <div className="mb-5 flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
        <h2 className="font-display text-2xl leading-none font-black text-ink sm:text-3xl">
          {title}
        </h2>
        <span className="eyebrow shrink-0">
          {items.length} {items.length === 1 ? 'locandina' : 'locandine'}
        </span>
      </div>
      {items.length === 0 && (
        <p className="hand text-[1.15rem] text-ink-soft">{emptyText}</p>
      )}
      {/* Griglia in ordine di lettura: la cronologia si segue da sinistra a
          destra, riga per riga. Le colonne masonry la spezzavano. */}
      <div className="poster-wall grid grid-cols-2 items-start gap-x-4 gap-y-8 pt-2 sm:grid-cols-3 sm:gap-x-5">
        {items.map(({ event, poster, dates }) => {
          const place = placeOf(event.location)
          return (
            <Link
              key={event.id}
              to={`/evento/${eventSlug(event)}?vista=list`}
              className="group block min-w-0"
            >
              <span className={`poster-pin block ${muted ? 'opacity-80' : ''}`}>
                <PosterImg
                  src={poster}
                  fallback={poster === event.photoUrl ? null : event.photoUrl}
                  alt={`Locandina di ${localizedTitle(event)}`}
                  className="aspect-[4/5] w-full bg-white object-contain"
                />
              </span>
              <span className="mt-2.5 block px-0.5">
                {isOngoing(event) && (
                  <span className="mb-1 block"><OngoingBadge event={event} compact /></span>
                )}
                <span className="hand block text-[1.1rem] leading-tight text-ottanio">
                  {isOngoing(event) && dates.length === 1
                    ? `${eventStart(event).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' })} – ${eventEndInclusive(event).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' })} · In corso`
                    : dates
                        .map((d) =>
                          eventStart(d).toLocaleDateString(currentLocale(), {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })
                        )
                        .join(' · ')}
                  {place ? ` — ${place}` : ''}
                </span>
                <span className="mt-0.5 block font-display text-[1.05rem] leading-snug font-bold text-ink group-hover:underline group-hover:decoration-limone group-hover:decoration-[3px] group-hover:underline-offset-4">
                  {localizedTitle(event)}
                </span>
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
