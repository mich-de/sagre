import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  MapPin,
  Megaphone,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { currentLang, currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import { resolvePoster } from '../lib/postersPure'
import { categorize } from '../lib/categorize'
import { PLACE_AREAS, collectPlaces, inPlace, normalizePlace, placeOf } from '../lib/places'
import { PosterImg } from '../components/PosterImg'
import { SegnalaFesta } from '../components/SegnalaFesta'
import { instagramHandle } from '../lib/social'
import { StandardPoster } from '../components/StandardPoster'
import { ListPagination } from '../components/ListPagination'
import { PlacePicker } from '../components/FilterControls'
import { EventModal } from '../components/EventModal'
import { BackToTop } from '../components/BackToTop'
import { LIST_PAGE_SIZE } from '../lib/filters'
import { AiAutoBadge } from '../components/AiAutoBadge'
import { changelogUrl } from '../lib/dataSource'
import { isOver, shortRange, startTime } from '../lib/dates'
import { useAdminSession } from '../hooks/useAdminSession'
import { adminCompactBtn, AdminEventPostActions } from '../components/AdminPostActions'
import { ChangelogPostModal } from '../components/ChangelogPostModal'
import { CommitLine, Notice } from '../components/AdminUi'
import type { ChangelogEntry } from '../lib/changelog'
import type { SaveChangelogEntryResponse, CommitInfo } from '../lib/adminApi'
import type { CalendarEvent } from '../lib/googleCalendar'

type Item =
  | { kind: 'novita'; date: Date; entry: ChangelogEntry }
  | { kind: 'nuovo' | 'aggiornato'; date: Date; event: CalendarEvent }

type FilterKind = 'tutto' | 'nuovo' | 'aggiornato' | 'novita'

/** Ultimi aggiornamenti: cosa è cambiato sul cartellone, in ordine
 *  cronologico decrescente. Riquadri rapidi per separare nuovi eventi,
 *  schede aggiornate e novità sito/app, filtro per zona/ricerca e scheda
 *  apribile sul posto con sfoglio Prima/Dopo. */
export function Aggiornamenti() {
  const { events, loading, error } = useCalendarEvents()
  const { extrasOf } = useEventExtras()
  const isAdmin = useAdminSession()
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([])
  const [editingPost, setEditingPost] = useState<ChangelogEntry | null>(null)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string; commit?: CommitInfo | null } | null>(
    null,
  )
  const lang = currentLang()
  const [params, setParams] = useSearchParams()
  const listRef = useRef<HTMLDivElement | null>(null)

  const rawTipo = params.get('tipo')
  const kindFilter: FilterKind =
    rawTipo === 'nuovo' || rawTipo === 'aggiornato' || rawTipo === 'novita' ? rawTipo : 'tutto'
  const place = params.get('luogo') ?? ''
  const query = params.get('q') ?? ''

  const updateParams = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (resetPage) next.delete('pagina')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      for (const url of changelogUrl()) {
        try {
          const res = await fetch(url)
          if (!res.ok) continue
          const data = (await res.json()) as ChangelogEntry[]
          if (!cancelled && Array.isArray(data)) setChangelog(data)
          return
        } catch {
          /* prova la copia locale */
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const allItems = useMemo<Item[]>(() => {
    const fromEvents: Item[] = events
      .filter((event) => !isOver(event))
      .map((event) => {
        const created = event.created ? new Date(event.created) : null
        const updated = event.updated ? new Date(event.updated) : null
        const auto = event.autoAi ? new Date(event.autoAi) : null
        const date = auto && updated ? (auto > updated ? auto : updated) : updated || created
        if (!date || Number.isNaN(date.getTime())) return null
        const isNew = !created || !updated || updated.getTime() - created.getTime() < 3_600_000
        return { kind: isNew ? ('nuovo' as const) : ('aggiornato' as const), date, event }
      })
      .filter((x): x is Extract<Item, { event: CalendarEvent }> => Boolean(x))
    const fromChangelog: Item[] = changelog.map((entry) => ({
      kind: 'novita' as const,
      date: new Date(entry.date),
      entry,
    }))
    return [...fromEvents, ...fromChangelog]
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 120)
  }, [events, changelog])

  const eventItemsAll = useMemo(
    () => allItems.filter((x): x is Extract<Item, { event: CalendarEvent }> => x.kind !== 'novita'),
    [allItems]
  )
  const places = useMemo(() => collectPlaces(eventItemsAll.map((i) => i.event)), [eventItemsAll])

  const counts = useMemo(() => {
    let nuovo = 0
    let aggiornato = 0
    let novita = 0
    for (const item of allItems) {
      if (item.kind === 'nuovo') nuovo++
      else if (item.kind === 'aggiornato') aggiornato++
      else novita++
    }
    return { tutto: allItems.length, nuovo, aggiornato, novita }
  }, [allItems])

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allItems.filter((item) => {
      if (kindFilter !== 'tutto' && item.kind !== kindFilter) return false
      if (item.kind === 'novita') {
        if (place) return false
        if (q) {
          const text = `${item.entry.title.it} ${item.entry.text.it} ${item.entry.title[lang] ?? ''} ${item.entry.text[lang] ?? ''}`.toLowerCase()
          if (!text.includes(q)) return false
        }
        return true
      }
      if (place && !inPlace(item.event, place)) return false
      if (q) {
        const hay = `${item.event.title} ${item.event.location} ${item.event.description}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allItems, kindFilter, place, query, lang])

  const dayLabel = (d: Date) =>
    d.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const timeLabel = (d: Date) =>
    d.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })

  const rawPage = Number(params.get('pagina'))
  const page = Number.isInteger(rawPage) && rawPage > 1 ? Math.floor(rawPage) : 1
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / LIST_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * LIST_PAGE_SIZE
    return filteredItems.slice(start, start + LIST_PAGE_SIZE)
  }, [filteredItems, safePage])

  /* Raggruppa per giorno così su desktop ogni giorno mostra una griglia
     ordinata a 2 colonne per gli eventi e schede a tutta larghezza per le novità. */
  const groupedDays = useMemo(() => {
    const groups: Array<{ day: string; items: Item[] }> = []
    for (const item of pagedItems) {
      const day = dayLabel(item.date)
      const prev = groups[groups.length - 1]
      if (prev && prev.day === day) prev.items.push(item)
      else groups.push({ day, items: [item] })
    }
    return groups
  }, [pagedItems])

  const navigableEvents = useMemo(
    () =>
      filteredItems
        .filter((item): item is Extract<Item, { event: CalendarEvent }> => item.kind !== 'novita')
        .map((item) => item.event),
    [filteredItems]
  )
  const selectedIndex = useMemo(
    () => (selectedEventId ? navigableEvents.findIndex((e) => e.id === selectedEventId) : -1),
    [navigableEvents, selectedEventId]
  )
  const selectedEvent = selectedIndex >= 0 ? navigableEvents[selectedIndex] : null

  useEffect(() => {
    if (loading || filteredItems.length === 0) return
    if (page > totalPages) {
      const next = new URLSearchParams(params)
      if (totalPages > 1) next.set('pagina', String(totalPages))
      else next.delete('pagina')
      setParams(next, { replace: true })
    }
  }, [loading, filteredItems.length, page, totalPages, params, setParams])

  const goToPage = (nextPage: number) => {
    const next = new URLSearchParams(params)
    if (nextPage > 1) next.set('pagina', String(nextPage))
    else next.delete('pagina')
    setParams(next)
    window.requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  function handlePostSaved(res: SaveChangelogEntryResponse) {
    setChangelog(res.entries)
    setEditingPost(null)
    setNotice({
      kind: 'ok',
      text: res.unchanged ? 'Nessuna modifica al post.' : `Post aggiornato: ${res.entry.title.it || 'Novità'}.`,
      commit: res.commit,
    })
  }

  const hasFilters = kindFilter !== 'tutto' || Boolean(place) || Boolean(query.trim())

  return (
    <main className="page-x mx-auto max-w-6xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-4 pb-3 sm:pt-6">
        <div className="border-b-2 border-ink pb-3">
          <p className="eyebrow">Il cartellone, giorno per giorno</p>
          <h1 className="mt-1 font-display text-[2rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[2.8rem]">
            Ultimi <span className="italic text-vermiglio">aggiornamenti</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[0.9rem] leading-snug text-ink-soft">
            Separa subito i nuovi eventi appena inseriti, le schede aggiornate e le novità del sito e dell’app.
          </p>
        </div>

        {/* 4 riquadri rapidi cliccabili per tipo di aggiornamento */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
          <SummaryFilterCard
            label="Tutto"
            sub="tutta la cronologia"
            count={loading ? null : counts.tutto}
            active={kindFilter === 'tutto'}
            accent="bg-ink text-limone"
            onClick={() => updateParams({ tipo: null })}
          />
          <SummaryFilterCard
            label="Nuovi eventi"
            sub="appena aggiunti"
            count={loading ? null : counts.nuovo}
            active={kindFilter === 'nuovo'}
            accent="bg-ottanio text-white"
            onClick={() => updateParams({ tipo: kindFilter === 'nuovo' ? null : 'nuovo' })}
          />
          <SummaryFilterCard
            label="Aggiornati"
            sub="orari e locandine"
            count={loading ? null : counts.aggiornato}
            active={kindFilter === 'aggiornato'}
            accent="bg-vermiglio text-white"
            onClick={() => updateParams({ tipo: kindFilter === 'aggiornato' ? null : 'aggiornato' })}
          />
          <SummaryFilterCard
            label="Novità sito e app"
            sub="migliorie e rilasci"
            count={loading ? null : counts.novita}
            active={kindFilter === 'novita'}
            accent="bg-limone text-ink"
            onClick={() => updateParams({ tipo: kindFilter === 'novita' ? null : 'novita', luogo: null })}
          />
        </div>

        {/* Barra ricerca e filtro zona/paese */}
        {!loading && !error && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-2 border-ink/80 bg-paper-hi/90 p-2.5 shadow-[2px_2px_0_rgba(27,35,64,0.12)]">
            <div className="relative min-w-0 flex-1 basis-full sm:basis-56">
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => updateParams({ q: e.target.value || null })}
                placeholder="Cerca negli aggiornamenti…"
                className="min-h-10 w-full border border-ink/35 bg-paper py-1.5 pr-8 pl-9 text-sm font-medium text-ink outline-none placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => updateParams({ q: null })}
                  aria-label="Cancella ricerca"
                  className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-ink-soft hover:text-vermiglio"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {kindFilter !== 'novita' && (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
                {PLACE_AREAS.map((area) => {
                  const on = Boolean(place) && normalizePlace(place) === normalizePlace(area.name)
                  return (
                    <button
                      key={area.name}
                      type="button"
                      onClick={() => updateParams({ luogo: on ? null : area.name })}
                      aria-pressed={on}
                      className={`tap inline-flex shrink-0 items-center gap-1 border-2 px-2.5 py-1 text-[0.76rem] font-black whitespace-nowrap transition ${
                        on
                          ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                          : 'border-ink bg-limone/75 text-ink hover:bg-limone'
                      }`}
                    >
                      <MapPin size={11} aria-hidden />
                      <span data-no-translate>{area.name}</span>
                    </button>
                  )
                })}
                {places.length > 0 && (
                  <PlacePicker value={place} places={places} onChange={(v) => updateParams({ luogo: v || null })} />
                )}
              </div>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={() => updateParams({ tipo: null, luogo: null, q: null })}
                className="tap ml-auto inline-flex items-center gap-1 px-2 text-[0.78rem] font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4 hover:text-ink"
              >
                <X size={13} aria-hidden />
                Azzera
              </button>
            )}
          </div>
        )}
      </section>

      {notice && (
        <div className="mb-4">
          <Notice kind={notice.kind}>
            <p className="font-semibold">{notice.text}</p>
            <CommitLine commit={notice.commit || null} />
          </Notice>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse bg-paper-2" />
          ))}
        </div>
      ) : error ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">{error}</p>
      ) : groupedDays.length === 0 ? (
        <div className="border-2 border-ink/20 bg-paper-hi/70 px-6 py-14 text-center">
          <p className="hand text-[1.25rem] text-ink-soft">
            Nessun aggiornamento corrisponde a questi filtri.
          </p>
        </div>
      ) : (
        <div ref={listRef} className="scroll-mt-24 space-y-6">
          {groupedDays.map((group) => (
            <section key={group.day}>
              <div
                style={{ scrollMarginTop: 'calc(var(--header-h) + 0.75rem)' }}
                className="sticky top-[var(--header-h)] z-10 mb-3 flex items-baseline justify-between gap-3 border-b-2 border-ink bg-paper py-2"
              >
                <h2 className="font-display text-[1.15rem] leading-tight font-black capitalize text-ink sm:text-xl">
                  {group.day}
                </h2>
                <span className="eyebrow shrink-0">
                  {group.items.length} {group.items.length === 1 ? 'voce' : 'voci'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {group.items.map((item, idx) => {
                  if (item.kind === 'novita') {
                    return (
                      <article
                        key={`novita-${item.entry.date}-${idx}`}
                        className="border-2 border-ink bg-paper-hi p-4 shadow-[4px_4px_0_#1b2340] md:col-span-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="inline-flex items-center gap-2 text-[0.72rem] font-extrabold tracking-[0.12em] text-vermiglio uppercase">
                            <span className="inline-flex items-center gap-1 border border-ink bg-limone px-2 py-0.5 text-ink">
                              <Megaphone size={12} aria-hidden /> Novità sito e app
                            </span>
                            <span className="font-bold text-ink-faint normal-case tabular-nums">
                              {timeLabel(item.date)}
                            </span>
                          </p>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setNotice(null)
                                setEditingPost(item.entry)
                              }}
                              className={adminCompactBtn}
                              aria-label={`Modifica post: ${item.entry.title.it || 'Novità'}`}
                            >
                              <Pencil size={13} aria-hidden />
                              Modifica post
                            </button>
                          )}
                        </div>
                        <h3 className="mt-2 font-display text-xl leading-snug font-black text-ink" data-no-translate>
                          {item.entry.title[lang] || item.entry.title.it}
                        </h3>
                        <p className="mt-1.5 text-[0.94rem] leading-relaxed text-ink-soft" data-no-translate>
                          {item.entry.text[lang] || item.entry.text.it}
                        </p>
                      </article>
                    )
                  }

                  const extras = extrasOf(item.event.id)
                  const poster = resolvePoster(item.event, extras)
                  const cat = categorize(item.event.title, item.event.description, extras.category)
                  const town = placeOf(item.event.location)
                  const time = startTime(item.event)
                  const handle = instagramHandle(item.event.description)

                  return (
                    <div
                      key={`${item.event.id}-${idx}`}
                      className="flex flex-col border-2 border-ink/25 bg-paper-hi/85 transition hover:border-ink hover:bg-paper-hi hover:shadow-[3px_3px_0_#1b2340]"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedEventId(item.event.id)}
                        className="group flex flex-1 gap-3 p-3 text-left sm:gap-3.5"
                      >
                        <span className="poster-pin aspect-[3/4] w-16 shrink-0 self-start sm:w-[4.5rem]">
                          {poster ? (
                            <PosterImg
                              src={poster}
                              fallback={item.event.photoUrl}
                              fallbackNode={<StandardPoster title={localizedTitle(item.event)} compact className="h-full w-full" />}
                              alt=""
                              className="h-full w-full bg-paper-2 object-contain"
                            />
                          ) : (
                            <StandardPoster title={localizedTitle(item.event)} compact className="h-full w-full" />
                          )}
                        </span>

                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="flex flex-wrap items-center gap-1.5 text-[0.68rem] font-extrabold tracking-[0.08em] uppercase">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-white ${
                                item.kind === 'nuovo' ? 'bg-ottanio' : 'bg-vermiglio'
                              }`}
                            >
                              {item.kind === 'nuovo' ? (
                                <><Sparkles size={11} aria-hidden /> Nuovo</>
                              ) : (
                                <><RefreshCw size={11} aria-hidden /> Aggiornato</>
                              )}
                            </span>
                            <span
                              className="px-1.5 py-0.5 text-white"
                              style={{ backgroundColor: cat.color }}
                            >
                              {cat.label}
                            </span>
                            <AiAutoBadge autoAi={item.event.autoAi} />
                            <span className="ml-auto font-bold text-ink-faint normal-case tabular-nums">
                              {timeLabel(item.date)}
                            </span>
                          </span>

                          <span
                            className="mt-1.5 block font-display text-[1.04rem] leading-snug font-bold text-ink line-clamp-2 group-hover:text-vermiglio"
                            data-no-translate
                          >
                            {localizedTitle(item.event)}
                          </span>

                          <span className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-2 text-[0.78rem] text-ink-soft">
                            <span className="inline-flex items-center gap-1 border border-ink/25 bg-paper px-1.5 py-0.5 font-extrabold text-ink">
                              <CalendarDays size={11} className="text-vermiglio" aria-hidden />
                              <span>{shortRange(item.event)}</span>
                              {time && <span className="text-vermiglio tabular-nums">· {time}</span>}
                            </span>
                            {handle && (
                              <span className="inline-flex items-center gap-1 font-semibold text-ottanio">
                                <span aria-hidden>@</span>{handle}
                              </span>
                            )}
                            {(town || item.event.location) && (
                              <span className="inline-flex min-w-0 items-center gap-1 font-semibold">
                                <MapPin size={11} className="shrink-0 text-vermiglio" aria-hidden />
                                <span className="truncate" data-no-translate>
                                  {town || localizedLocation(item.event)}
                                </span>
                              </span>
                            )}
                          </span>
                        </span>
                      </button>

                      {isAdmin && (
                        <div className="border-t border-ink/10 px-3 py-2">
                          <AdminEventPostActions
                            event={item.event}
                            poster={poster}
                            className="justify-end"
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}

          {totalPages > 1 && (
            <ListPagination
              page={safePage}
              totalPages={totalPages}
              total={filteredItems.length}
              pageSize={LIST_PAGE_SIZE}
              onChange={goToPage}
            />
          )}
        </div>
      )}

      {/* Restyling Stitch 26/12: invito a segnalare anche da qui. */}
      <SegnalaFesta />

      {!selectedEvent && <BackToTop />}

      {selectedEvent && (
        <EventModal
          event={selectedEvent}
          onClose={() => setSelectedEventId(null)}
          onPrev={
            selectedIndex > 0
              ? () => setSelectedEventId(navigableEvents[selectedIndex - 1].id)
              : null
          }
          onNext={
            selectedIndex >= 0 && selectedIndex < navigableEvents.length - 1
              ? () => setSelectedEventId(navigableEvents[selectedIndex + 1].id)
              : null
          }
          position={
            selectedIndex >= 0 ? { index: selectedIndex, total: navigableEvents.length } : null
          }
        />
      )}

      {editingPost && (
        <ChangelogPostModal
          entry={editingPost}
          onClose={() => setEditingPost(null)}
          onSaved={handlePostSaved}
        />
      )}
    </main>
  )
}

function SummaryFilterCard({
  label,
  sub,
  count,
  active,
  accent,
  onClick,
}: {
  label: string
  sub: string
  count: number | null
  active: boolean
  accent: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`tap flex items-center justify-between gap-2 border-2 border-ink px-2.5 py-2 text-left transition ${
        active
          ? `${accent} shadow-[3px_3px_0_#1b2340]`
          : 'bg-paper-hi text-ink shadow-[2px_2px_0_rgba(27,35,64,0.16)] hover:-translate-y-0.5 hover:bg-limone/35 hover:shadow-[3px_3px_0_#1b2340]'
      }`}
    >
      <span className="min-w-0">
        <span className="block font-display text-[0.94rem] leading-tight font-black sm:text-[1rem]">{label}</span>
        <span className={`block truncate text-[0.7rem] font-semibold ${active ? 'opacity-90' : 'text-ink-soft'}`}>
          {sub}
        </span>
      </span>
      <span
        className={`flex h-8 min-w-8 shrink-0 items-center justify-center border-[1.5px] border-ink px-1.5 font-display text-[1rem] leading-none font-black tabular-nums ${
          active ? 'bg-paper-hi text-ink' : accent
        }`}
      >
        {count === null ? '—' : count}
      </span>
    </button>
  )
}
