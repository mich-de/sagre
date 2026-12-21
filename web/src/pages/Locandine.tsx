import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Image as ImageIcon, MapPin, Search, X } from 'lucide-react'
import { currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { CATEGORIES, categorize, categoryByKey } from '../lib/categorize'
import { PLACE_AREAS, collectPlaces, inPlace, normalizePlace, placeOf } from '../lib/places'
import { resolvePoster } from '../lib/postersPure'
import { PosterImg } from '../components/PosterImg'
import { StandardPoster } from '../components/StandardPoster'
import { ExactDayPicker, PlacePicker } from '../components/FilterControls'
import { ListPagination } from '../components/ListPagination'
import { EventModal } from '../components/EventModal'
import { BackToTop } from '../components/BackToTop'
import { LIST_PAGE_SIZE, inTimeRange } from '../lib/filters'
import {
  eventEndExclusive,
  eventEndInclusive,
  eventStart,
  isOngoing,
  isoDay,
  occursOn,
  parseEventDate,
  shortRange,
  startTime,
} from '../lib/dates'
import { OngoingBadge } from '../components/OngoingBadge'
import type { CalendarEvent } from '../lib/googleCalendar'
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

/** Il muro delle locandine: in corso o in arrivo, deduplicate per serie.
 *  Ricerca, zona rapida, finestra temporale e categorie subito a portata di
 *  mano; il tocco su una locandina apre la scheda sul posto con sfoglio
 *  Prima/Dopo senza perdere posizione né filtri. */
export function Locandine() {
  const { events, loading, error } = useCalendarEvents()
  const { extrasOf } = useEventExtras()
  const [params, setParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const wallRef = useRef<HTMLDivElement | null>(null)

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

  const rawDay = params.get('da') ?? ''
  const day = /^\d{4}-\d{2}-\d{2}$/.test(rawDay) ? rawDay : ''
  const when = params.get('quando') === 'weekend' ? 'weekend' : ''
  const place = params.get('luogo') ?? ''
  const query = params.get('q') ?? ''
  const onlyReal = params.get('solo') === 'originali'

  const updateParams = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (resetPage) next.delete('pagina')
    setParams(next, { replace: true })
  }

  const setCategory = (key: string | null) => updateParams({ categoria: key })
  const setDay = (value: string) =>
    updateParams({ da: value || null, a: value || null, quando: null })
  const setWeekend = (on: boolean) =>
    updateParams({ quando: on ? 'weekend' : null, da: null, a: null })
  const setPlace = (value: string) => updateParams({ luogo: value || null })
  const setQuery = (value: string) => updateParams({ q: value || null })
  const setOnlyReal = (on: boolean) => updateParams({ solo: on ? 'originali' : null })
  const clearAll = () =>
    updateParams({ da: null, a: null, quando: null, luogo: null, q: null, categoria: null, solo: null })

  const todayIso = isoDay(new Date())
  const isToday = day === todayIso

  const { upcoming } = useMemo(() => {
    const now = new Date()
    const eligible = events
      .filter((event) => eventEndExclusive(event) > now)
      .map((event) => ({
        event,
        poster: resolvePoster(event, extrasOf(event.id)),
        category: categorize(event.title, event.description, extrasOf(event.id).category).key,
      }))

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

  const baseFiltered = useMemo(() => {
    const dayDate = day ? parseEventDate(day) : null
    const tokens = query
      .trim()
      .toLowerCase()
      .replace(/’/g, "'")
      .split(/\s+/)
      .filter(Boolean)
    return upcoming.filter((item) => {
      if (onlyReal && !item.poster) return false
      if (dayDate && !item.dates.some((d) => occursOn(d, dayDate))) return false
      if (when === 'weekend' && !item.dates.some((d) => inTimeRange(d, 'weekend', '', ''))) return false
      if (place && !item.dates.some((d) => inPlace(d, place))) return false
      if (tokens.length > 0) {
        const catLabel = categoryByKey(item.category)?.label ?? ''
        const hay = `${catLabel} ${item.dates.map((d) => `${d.title} ${d.location} ${d.description}`).join(' ')}`
          .toLowerCase()
          .replace(/’/g, "'")
        const matchesAll = tokens.every((tok) => {
          if (hay.includes(tok)) return true
          if (/^tombol(?:a|ata|ate|e)$/.test(tok)) return /\btombol(?:a|ata|ate|e|on[ei]|in[aeio])\b/.test(hay)
          return false
        })
        if (!matchesAll) return false
      }
      return true
    })
  }, [upcoming, day, when, place, query, onlyReal])

  const realCount = useMemo(
    () => upcoming.filter((item) => Boolean(item.poster)).length,
    [upcoming]
  )

  const quickAreas = useMemo(
    () =>
      PLACE_AREAS.map((area) => ({
        name: area.name,
        count: upcoming.filter((item) => item.dates.some((d) => inPlace(d, area.name))).length,
      })),
    [upcoming]
  )

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of baseFiltered)
      map.set(item.category, (map.get(item.category) ?? 0) + 1)
    return map
  }, [baseFiltered])

  const present = CATEGORIES.filter((c) => counts.has(c.key) || c.key === active)
  const total = baseFiltered.length
  const shownUpcoming = useMemo(
    () => (active ? baseFiltered.filter((i) => i.category === active) : baseFiltered),
    [baseFiltered, active]
  )
  const activeLabel = active ? categoryByKey(active)?.label : null
  const filtersActive = Boolean(day || when || place || active || query.trim() || onlyReal)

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

  const selectedIndex = useMemo(
    () => (selectedId ? shownUpcoming.findIndex((item) => item.event.id === selectedId) : -1),
    [shownUpcoming, selectedId]
  )
  const selectedEvent = selectedIndex >= 0 ? shownUpcoming[selectedIndex].event : null

  return (
    <main className="page-x mx-auto max-w-7xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-4 pb-3 sm:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
          <div>
            <p className="eyebrow">Il muro del paese</p>
            <h1 className="mt-1 font-display text-[2rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[2.8rem]">
              Le <span className="italic text-vermiglio">locandine</span>
            </h1>
            <p className="mt-1.5 max-w-2xl text-[0.9rem] leading-snug text-ink-soft">
              Tocca una locandina per aprire la scheda completa e sfogliarle una dopo l’altra senza perdere i filtri.
            </p>
          </div>
          {!loading && !error && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="border-2 border-ink bg-limone px-3 py-1.5 text-[0.8rem] font-black tabular-nums text-ink shadow-[2px_2px_0_#1b2340]">
                {shownUpcoming.length} {shownUpcoming.length === 1 ? 'locandina' : 'locandine'}
              </span>
              <button
                type="button"
                onClick={() => setOnlyReal(!onlyReal)}
                aria-pressed={onlyReal}
                className={`tap inline-flex items-center gap-1.5 border-2 px-3 py-1.5 text-[0.8rem] font-extrabold transition ${
                  onlyReal
                    ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                    : 'border-ink/40 bg-paper-hi text-ink hover:border-ink hover:bg-paper-2'
                }`}
              >
                <ImageIcon size={14} aria-hidden />
                <span>Solo originali · {realCount}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse bg-paper-2" />
          ))}
        </div>
      ) : error ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">{error}</p>
      ) : (
        <>
          {/* Barra filtri compatta: ricerca, tempo, zona/paese e categorie */}
          <div className="mb-5 space-y-2.5 border-2 border-ink bg-paper-hi/90 p-3 shadow-[3px_3px_0_rgba(27,35,64,0.14)] sm:p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-full sm:basis-60">
                <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cerca locandina, festa o paese…"
                  className="min-h-10 w-full border border-ink/35 bg-paper py-2 pr-8 pl-9 text-sm font-medium text-ink outline-none placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Cancella ricerca"
                    className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-ink-soft hover:text-vermiglio"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtra per data">
                <button
                  type="button"
                  onClick={() => setDay(isToday ? '' : todayIso)}
                  aria-pressed={isToday}
                  className={`tap inline-flex min-h-10 items-center gap-1 border-2 px-2.5 text-[0.8rem] font-extrabold transition ${
                    isToday
                      ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                      : 'border-ink/30 bg-paper text-ink hover:border-ink hover:bg-limone/35'
                  }`}
                >
                  <CalendarDays size={13} aria-hidden />
                  Oggi
                </button>
                <button
                  type="button"
                  onClick={() => setWeekend(when !== 'weekend')}
                  aria-pressed={when === 'weekend'}
                  className={`tap inline-flex min-h-10 items-center border-2 px-2.5 text-[0.8rem] font-extrabold transition ${
                    when === 'weekend'
                      ? 'border-ink bg-limone text-ink shadow-[2px_2px_0_#1b2340]'
                      : 'border-ink/30 bg-paper text-ink hover:border-ink hover:bg-limone/35'
                  }`}
                >
                  Weekend
                </button>
                <ExactDayPicker value={day} min={todayIso} onChange={setDay} />
              </div>
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0" role="group" aria-label="Filtra per zona o paese">
              <button
                type="button"
                onClick={() => setPlace('')}
                aria-pressed={!place}
                className={`tap shrink-0 border-2 px-2.5 py-1 text-[0.78rem] font-extrabold whitespace-nowrap transition ${
                  !place
                    ? 'border-ink bg-ink text-limone'
                    : 'border-ink/30 bg-paper text-ink hover:border-ink'
                }`}
              >
                Tutti i paesi
              </button>
              {quickAreas.map((area) => {
                const on = Boolean(place) && normalizePlace(place) === normalizePlace(area.name)
                return (
                  <button
                    key={area.name}
                    type="button"
                    onClick={() => setPlace(on ? '' : area.name)}
                    aria-pressed={on}
                    className={`tap inline-flex shrink-0 items-center gap-1 border-2 px-2.5 py-1 text-[0.78rem] font-black whitespace-nowrap transition ${
                      on
                        ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                        : 'border-ink bg-limone/75 text-ink hover:bg-limone'
                    }`}
                  >
                    <MapPin size={12} aria-hidden />
                    <span data-no-translate>{area.name}</span>
                    <span className={`tabular-nums ${on ? 'text-limone' : 'text-vermiglio'}`}>{area.count}</span>
                  </button>
                )
              })}
              {places.length > 0 && (
                <PlacePicker value={place} places={places} onChange={setPlace} />
              )}
              {filtersActive && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="tap ml-auto inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[0.8rem] font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4 hover:text-ink"
                >
                  <X size={13} aria-hidden />
                  Azzera filtri
                </button>
              )}
            </div>

            {(present.length > 1 || filtersActive) && (
              <div
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-dashed border-ink/20 pt-2 sm:flex-wrap sm:overflow-visible"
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
          </div>

          <div ref={wallRef} className="scroll-mt-24">
            <Wall
              items={pagedUpcoming}
              onSelect={(ev) => setSelectedId(ev.id)}
              emptyText={
                activeLabel
                  ? `Nessuna locandina “${activeLabel}” in corso o in arrivo${day || when || place || query ? ' con questi filtri.' : '.'}`
                  : filtersActive
                    ? 'Nessuna locandina in corso o in arrivo con questi filtri.'
                    : 'Nessuna locandina in arrivo al momento.'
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

      {!selectedEvent && <BackToTop />}

      {selectedEvent && (
        <EventModal
          event={selectedEvent}
          onClose={() => setSelectedId(null)}
          onPrev={
            selectedIndex > 0
              ? () => setSelectedId(shownUpcoming[selectedIndex - 1].event.id)
              : null
          }
          onNext={
            selectedIndex >= 0 && selectedIndex < shownUpcoming.length - 1
              ? () => setSelectedId(shownUpcoming[selectedIndex + 1].event.id)
              : null
          }
          position={
            selectedIndex >= 0 ? { index: selectedIndex, total: shownUpcoming.length } : null
          }
        />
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
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`tap-grow tile-chip flex shrink-0 items-center gap-1.5 border px-2.5 py-1 text-[0.78rem] font-bold whitespace-nowrap transition ${
        on
          ? 'border-ink text-white shadow-[2px_2px_0_#1b2340]'
          : 'border-ink/30 bg-paper text-ink-soft hover:border-ink hover:text-ink'
      }`}
      style={on ? { backgroundColor: color ?? '#1b2340' } : undefined}
    >
      {color && (
        <span
          className="h-2 w-2 rotate-45"
          style={{ backgroundColor: on ? '#fff' : color }}
          aria-hidden
        />
      )}
      {label} · {count}
    </button>
  )
}

function Wall({
  items,
  onSelect,
  emptyText,
}: {
  items: PosterItem[]
  onSelect: (event: CalendarEvent) => void
  emptyText: string
}) {
  if (items.length === 0) {
    return (
      <div className="border-2 border-ink/20 bg-paper-hi/70 px-6 py-14 text-center">
        <p className="hand text-[1.25rem] text-ink-soft">{emptyText}</p>
      </div>
    )
  }

  return (
    <div className="poster-wall grid grid-cols-2 items-stretch gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {items.map(({ event, poster, category, dates }) => {
        const place = placeOf(event.location)
        const cat = categoryByKey(category)
        const ongoing = isOngoing(event)
        return (
          <div
            key={`${event.id}|${category}`}
            className="poster-cell flex min-w-0 flex-col border-2 border-ink/25 bg-paper-hi p-2 transition hover:-translate-y-0.5 hover:border-ink hover:shadow-[4px_4px_0_#1b2340]"
          >
            <button
              type="button"
              onClick={() => onSelect(event)}
              className="group flex min-w-0 flex-1 flex-col text-left"
            >
              <span className="relative block w-full overflow-hidden border border-ink/20 bg-white">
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
                    className="aspect-[4/5] w-full bg-white object-contain transition duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <StandardPoster
                    title={localizedTitle(event)}
                    dateLabel={posterDateLabel(event)}
                    location={localizedLocation(event)}
                    className="aspect-[4/5] w-full"
                  />
                )}
                {dates.length > 1 && (
                  <span className="absolute right-1.5 bottom-1.5 border border-ink bg-ink/90 px-1.5 py-0.5 text-[0.62rem] font-extrabold text-limone">
                    {dates.length} date
                  </span>
                )}
              </span>

              <span className="mt-2 flex flex-1 flex-col px-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  {cat && (
                    <span
                      className="px-1.5 py-px text-[0.62rem] font-black tracking-[0.08em] text-white uppercase"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.label}
                    </span>
                  )}
                  {ongoing && <OngoingBadge event={event} compact />}
                </span>
                <span className="mt-1.5 block font-display text-[0.98rem] leading-snug font-bold text-ink line-clamp-2 group-hover:text-vermiglio sm:text-[1.02rem]" data-no-translate>
                  {localizedTitle(event)}
                </span>
                <span className="mt-auto pt-1.5 text-[0.76rem] font-bold text-ottanio">
                  {ongoing && dates.length === 1
                    ? `${eventStart(event).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' })} – ${eventEndInclusive(event).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' })}`
                    : dates
                        .slice(0, 3)
                        .map((d) =>
                          eventStart(d).toLocaleDateString(currentLocale(), {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })
                        )
                        .join(' · ')}
                  {dates.length > 3 ? ` +${dates.length - 3}` : ''}
                </span>
                {place && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[0.74rem] font-semibold text-ink-soft" data-no-translate>
                    <MapPin size={11} className="shrink-0 text-vermiglio" aria-hidden />
                    <span className="truncate">{place}</span>
                  </span>
                )}
              </span>
            </button>
            <AdminEventPostActions event={event} poster={poster} className="mt-2 border-t border-ink/10 pt-2" />
          </div>
        )
      })}
    </div>
  )
}
