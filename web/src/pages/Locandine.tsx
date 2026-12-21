import { useEffect, useMemo, useRef } from 'react'
import { currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import { Link, useSearchParams } from 'react-router-dom'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { CATEGORIES, categorize, categoryByKey } from '../lib/categorize'
import { collectPlaces, inPlace, placeOf } from '../lib/places'
import { resolvePoster } from '../lib/postersPure'
import { PosterImg } from '../components/PosterImg'
import { StandardPoster } from '../components/StandardPoster'
import { ExactDayPicker, PlacePicker } from '../components/FilterControls'
import { ListPagination } from '../components/ListPagination'
import { LIST_PAGE_SIZE } from '../lib/filters'
import { eventEndExclusive, eventEndInclusive, eventStart, isOngoing, isoDay, occursOn, parseEventDate, shortRange, startTime } from '../lib/dates'
import { OngoingBadge } from '../components/OngoingBadge'
import type { CalendarEvent } from '../lib/googleCalendar'
import { eventSlug } from '../lib/eventUrl'
import { AdminEventPostActions } from '../components/AdminPostActions'

interface PosterItem {
  event: CalendarEvent
  poster: string | null
  /** Chiave categoria (vedi lib/categorize), per il filtro sul muro. */
  category: string
  /** Tutte le date della serie che usano questa locandina. */
  dates: CalendarEvent[]
}

function posterDateLabel(event: CalendarEvent): string {
  const range = shortRange(event)
  const t = startTime(event)
  return t ? `${range} · ${t}` : range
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
  const wallRef = useRef<HTMLDivElement | null>(null)
  const setCategory = (key: string | null) => {
    const next = new URLSearchParams(params)
    if (key) next.set('categoria', key)
    else next.delete('categoria')
    next.delete('pagina')
    setParams(next, { replace: true })
  }

  /* Giorno preciso e paese stanno nell'indirizzo come sulla home:
     ?da=AAAA-MM-GG&a=AAAA-MM-GG&luogo=... + ?categoria=...
     Il muro mostra solo locandine in corso o in arrivo. */
  const rawDay = params.get('da') ?? ''
  const day = /^\d{4}-\d{2}-\d{2}$/.test(rawDay) ? rawDay : ''
  const place = params.get('luogo') ?? ''
  const setDay = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) {
      next.set('da', value)
      next.set('a', value)
    } else {
      next.delete('da')
      next.delete('a')
    }
    next.delete('pagina')
    setParams(next, { replace: true })
  }
  const setPlace = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set('luogo', value)
    else next.delete('luogo')
    next.delete('pagina')
    setParams(next, { replace: true })
  }
  const clearDayPlace = () => {
    const next = new URLSearchParams(params)
    next.delete('da')
    next.delete('a')
    next.delete('luogo')
    next.delete('pagina')
    setParams(next, { replace: true })
  }

  const { upcoming } = useMemo(() => {
    const now = new Date()
    const eligible = events
      .filter((event) => eventEndExclusive(event) > now)
      .map((event) => ({
        event,
        poster: resolvePoster(event, extrasOf(event.id)),
        category: categorize(event.title, event.description, extrasOf(event.id).category).key,
      }))
    /* Una locandina per serie: le feste ricorrenti riusano lo stesso
       manifesto, e appenderlo tre volte sul muro è un doppione, non
       informazione. Si raggruppa per immagine (senza i parametri di
       cache-busting) e le date finiscono tutte in didascalia.
       Chi non ha una locandina mostra quella standard YammIT! (una per evento).
       Ma i cartelloni di programma (Meta, Sant'Agnello) sono condivisi
       da eventi di categorie diverse: raggruppare solo per immagine
       nascondeva i concerti sotto la categoria del primo evento.
       La chiave include quindi la categoria. */
    /* Solo in corso/futuri, ordinati da oggi in avanti: prima gli eventi
       plurigiorno già iniziati (per data di fine, con badge IN CORSO),
       poi i futuri per inizio crescente. */
    const dedupe = (items: typeof eligible) => {
      const byPoster = new Map<string, PosterItem>()
      const sorted = [...items].sort(
        (a, b) => eventStart(a.event).getTime() - eventStart(b.event).getTime()
      )
      for (const item of sorted) {
        const key = item.poster
          ? `${item.poster.split('?')[0]}|${item.category}`
          : `standard|${item.event.id}|${item.category}`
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
      upcoming: dedupe(eligible),
    }
  }, [events, extrasOf])

  const places = useMemo(
    () => collectPlaces(upcoming.flatMap((item) => item.dates)),
    [upcoming]
  )
  const filteredUpcoming = useMemo(() => {
    const dayDate = day ? parseEventDate(day) : null
    return upcoming.filter((item) => {
      if (dayDate && !item.dates.some((d) => occursOn(d, dayDate))) return false
      if (place && !item.dates.some((d) => inPlace(d, place))) return false
      return true
    })
  }, [upcoming, day, place])

  /* Chip solo per le categorie davvero appese al muro, con conteggio
     sulle locandine (deduplicate) in arrivo. L'ordine è
     quello di CATEGORIES: Tombolata scostumata per prima. */
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of filteredUpcoming)
      map.set(item.category, (map.get(item.category) ?? 0) + 1)
    return map
  }, [filteredUpcoming])
  const present = CATEGORIES.filter((c) => counts.has(c.key) || c.key === active)
  const total = filteredUpcoming.length
  const shownUpcoming = active ? filteredUpcoming.filter((i) => i.category === active) : filteredUpcoming
  const activeLabel = active ? categoryByKey(active)?.label : null
  const dayActive = day || ''
  const placeActive = place || ''
  const todayIso = isoDay(new Date())
  const filtersActive = Boolean(dayActive || placeActive || active)

  /* Muro a pagine: anche qui il DOM tiene solo le locandine della pagina
     corrente, non centinaia di immagini tutte insieme nell'HTML. */
  const rawPage = Number(params.get('pagina'))
  const page = Number.isInteger(rawPage) && rawPage > 1 ? Math.floor(rawPage) : 1
  const totalPages = Math.max(1, Math.ceil(shownUpcoming.length / LIST_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedUpcoming = useMemo(() => {
    const start = (safePage - 1) * LIST_PAGE_SIZE
    return shownUpcoming.slice(start, start + LIST_PAGE_SIZE)
  }, [shownUpcoming, safePage])

  useEffect(() => {
    if (loading || shownUpcoming.length === 0) return
    if (page > totalPages) {
      const next = new URLSearchParams(params)
      if (totalPages > 1) next.set('pagina', String(totalPages))
      else next.delete('pagina')
      setParams(next, { replace: true })
    }
  }, [loading, shownUpcoming.length, page, totalPages, params, setParams])

  const goToPage = (nextPage: number) => {
    const next = new URLSearchParams(params)
    if (nextPage > 1) next.set('pagina', String(nextPage))
    else next.delete('pagina')
    setParams(next)
    window.requestAnimationFrame(() => {
      wallRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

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
          <div
            className="no-scrollbar -mx-4 mb-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            role="group"
            aria-label="Filtra le locandine per giorno e paese"
          >
            <ExactDayPicker value={dayActive} min={todayIso} onChange={setDay} />
            {places.length > 0 && (
              <PlacePicker value={placeActive} places={places} onChange={setPlace} />
            )}
            {(dayActive || placeActive) && (
              <button
                type="button"
                onClick={clearDayPlace}
                className="flex min-h-11 shrink-0 items-center gap-1 px-2.5 text-[0.85rem] font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4"
              >
                Azzera data e paese
              </button>
            )}
          </div>
          {(present.length > 1 || filtersActive) && (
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
          <div ref={wallRef} className="scroll-mt-24">
            <Wall
              title="In arrivo"
              items={pagedUpcoming}
              total={shownUpcoming.length}
              emptyText={
                activeLabel
                  ? `Nessuna locandina “${activeLabel}” in corso o in arrivo${dayActive || placeActive ? ' con questi filtri.' : '.'}`
                  : dayActive || placeActive
                    ? 'Nessuna locandina in corso o in arrivo con questi filtri.'
                    : undefined
              }
            />
            {totalPages > 1 && (
              <ListPagination
                page={safePage}
                totalPages={totalPages}
                total={shownUpcoming.length}
                pageSize={LIST_PAGE_SIZE}
                onChange={goToPage}
              />
            )}
          </div>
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
  total,
  muted,
  emptyText,
}: {
  title: string
  items: PosterItem[]
  /** Conteggio totale del muro, non solo della pagina visibile. */
  total?: number
  muted?: boolean
  emptyText?: string
}) {
  if (items.length === 0 && !emptyText) return null
  const count = total ?? items.length
  return (
    <section className="mt-8 first:mt-0">
      <div className="mb-5 flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
        <h2 className="font-display text-2xl leading-none font-black text-ink sm:text-3xl">
          {title}
        </h2>
        <span className="eyebrow shrink-0">
          {count} {count === 1 ? 'locandina' : 'locandine'}
        </span>
      </div>
      {items.length === 0 && (
        <p className="hand text-[1.15rem] text-ink-soft">{emptyText}</p>
      )}
      {/* Griglia in ordine di lettura: la cronologia si segue da sinistra a
          destra, riga per riga. Le colonne masonry la spezzavano. */}
      <div className="poster-wall grid grid-cols-2 items-start gap-x-4 gap-y-8 pt-2 sm:grid-cols-3 sm:gap-x-5">
        {items.map(({ event, poster, category, dates }) => {
          const place = placeOf(event.location)
          return (
            <div key={`${event.id}|${category}`} className="poster-cell min-w-0">
            <Link
              to={`/evento/${eventSlug(event)}?vista=list`}
              className="group block min-w-0"
            >
              <span className={`poster-pin block ${muted ? 'opacity-80' : ''}`}>
                {poster ? (
                  <PosterImg
                    src={poster}
                    fallback={poster === event.photoUrl ? null : event.photoUrl}
                    fallbackNode={
                      <StandardPoster
                        title={localizedTitle(event)}
                        dateLabel={posterDateLabel(event)}
                        location={localizedLocation(event)}
                        className="aspect-[4/5] w-full"
                      />
                    }
                    alt={`Locandina di ${localizedTitle(event)}`}
                    className="aspect-[4/5] w-full bg-white object-contain"
                  />
                ) : (
                  <StandardPoster
                    title={localizedTitle(event)}
                    dateLabel={posterDateLabel(event)}
                    location={localizedLocation(event)}
                    className="aspect-[4/5] w-full"
                  />
                )}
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
            <AdminEventPostActions event={event} poster={poster} className="mt-2" />
            </div>
          )
        })}
      </div>
    </section>
  )
}
