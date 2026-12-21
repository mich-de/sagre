import { BrandMark, Wordmark } from '../components/BrandMark'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  Printer,
  CalendarArrowDown,
  CloudSun,
  Coffee,
  Images,
  MapPin,
  Smartphone,
  X,
} from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { useHomeFilters } from '../hooks/useHomeFilters'
import { AgendaList } from '../components/AgendaList'
import { ChronoSections } from '../components/ChronoSections'
import { SegnalaFesta } from '../components/SegnalaFesta'
import { CreatorCredit } from '../components/CreatorCredit'
import { SocialLinks } from '../components/SocialLinks'
import { SITE_PAYOFF, SITE_TITLE, SITE_WHERE } from '../lib/site'
import { EventModal } from '../components/EventModal'
import { NotFound } from './NotFound'
import { FilterBar } from '../components/FilterBar'
import { ListPagination } from '../components/ListPagination'
import { NoResults } from '../components/NoResults'
import { BackToTop } from '../components/BackToTop'
import { PrintMasthead } from '../components/PrintMasthead'
import { downloadIcs, icsFileName } from '../lib/ics'
import { SubscribeCalendar } from '../components/SubscribeCalendar'
import { categorize, categoryByKey } from '../lib/categorize'
import { useSearchStats } from '../lib/searchStats'
import { LIST_PAGE_SIZE, RANGES, inTimeRange, sortEvents, toggleCategory } from '../lib/filters'
import { PLACE_AREAS, QUICK_TOWNS, collectPlaces, inPlace, normalizePlace, placeOf } from '../lib/places'
import { addDays, eventDayCount, eventStart, isOngoing, isOver, isoDay, occursOn, shortRange } from '../lib/dates'
import { resolvePoster } from '../lib/postersPure'
import { PosterImg } from '../components/PosterImg'
import { StandardPoster } from '../components/StandardPoster'
import type { CalendarEvent } from '../lib/googleCalendar'
import { localizedDescription, localizedLocation, localizedTitle } from '../lib/eventI18n'

/* Leaflet e il suo foglio di stile pesano più di tutto il resto del cartellone:
   chi resta su griglia ed elenco non se li scarica affatto. */
const CalendarView = lazy(() => import('../components/CalendarView').then((m) => ({ default: m.CalendarView })))
const PlacesMap = lazy(() => import('../components/PlacesMap').then((m) => ({ default: m.PlacesMap })))

export function Home() {
  const { events, loading, error, reload } = useCalendarEvents()
  const { extrasOf, reload: reloadExtras } = useEventExtras()

  /* Filtri, vista e scheda aperta stanno nell'indirizzo: il link è
     condivisibile e il tasto indietro torna a quel che c'era prima. */
  const { filters, set, clear, filtering, eventId, openEvent, closeEvent } = useHomeFilters()
  const { query, categories, range, from, to, place, sort, view, ai, page } = filters
  useSearchStats('eventi', query)
  const setSelected = useCallback((event: CalendarEvent) => openEvent(event), [openEvent])
  const listRef = useRef<HTMLDivElement | null>(null)
  /* Si stampa sempre il cartellone intero, non la pagina che sta sullo
     schermo: la lista completa esiste nel DOM solo durante la stampa. */
  const [printAll, setPrintAll] = useState(false)
  useEffect(() => {
    const before = () => flushSync(() => setPrintAll(true))
    const after = () => setPrintAll(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])

  /* Cartellone pubblico: solo eventi in corso o futuri. I passati restano
     nello storico del calendario, fuori da vista, filtri e conteggi. */
  const currentEvents = useMemo(() => events.filter((e) => !isOver(e)), [events])
  const places = useMemo(() => collectPlaces(currentEvents), [currentEvents])

  /* Base filtrata solo per contenuto (categoria, testo, Auto AI): serve a
     mostrare conteggi coerenti sia nella barra Zona/paese sia nei 4 riquadri
     temporali quando c'è già un filtro attivo. */
  const baseContentEvents = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .replace(/’/g, "'")
      .split(/\s+/)
      .filter(Boolean)
    return currentEvents.filter((event) => {
      const extras = extrasOf(event.id)
      const cat = categorize(event.title, event.description, extras.category)
      if (categories.length > 0 && !categories.includes(cat.key)) {
        return false
      }
      if (tokens.length > 0) {
        const hay = `${event.title} ${event.location} ${event.description} ${cat.label} ${Object.values(event.i18n || {}).map((t) => `${t.title} ${t.location} ${t.description}`).join(' ')}`
          .toLowerCase()
          .replace(/’/g, "'")
        const matchesAll = tokens.every((tok) => {
          if (hay.includes(tok)) return true
          /* Chi cerca "tombolata" trova anche "tombola" e viceversa. */
          if (/^tombol(?:a|ata|ate|e)$/.test(tok)) return /\btombol(?:a|ata|ate|e|on[ei]|in[aeio])\b/.test(hay)
          return false
        })
        if (!matchesAll) return false
      }
      if (ai && !event.autoAi) return false
      return true
    })
  }, [currentEvents, extrasOf, categories, query, ai])

  const timeBaseEvents = useMemo(
    () => (place ? baseContentEvents.filter((e) => inPlace(e, place)) : baseContentEvents),
    [baseContentEvents, place]
  )

  const filtered = useMemo(() => {
    /* La finestra temporale non vale nella griglia: lì il mese che si sta
       guardando è già la finestra. Sulla mappa invece serve, o i pallini
       raccontano anche le sagre di tre anni fa. */
    const kept =
      view !== 'grid' ? timeBaseEvents.filter((event) => inTimeRange(event, range, from, to)) : timeBaseEvents
    return view === 'grid' ? kept : sortEvents(kept, sort)
  }, [timeBaseEvents, range, from, to, sort, view])


  /* La scheda aperta arriva dall'indirizzo, non da uno stato a parte: così un
     link condiviso apre già la sagra giusta. */
  const selected = useMemo(
    () => (eventId ? (events.find((e) => e.id === eventId) ?? null) : null),
    [events, eventId]
  )
  /* Si sfoglia il cartellone filtrato. Una sagra aperta da "oggi" o dalla
     testa del giornale può non starci dentro: lì le frecce non compaiono. */
  const navIndex = useMemo(
    () => (selected ? filtered.findIndex((e) => e.id === selected.id) : -1),
    [filtered, selected]
  )

  const nowDate = useMemo(() => new Date(), [])
  const todayIso = useMemo(() => isoDay(nowDate), [nowDate])
  const tomorrowDate = useMemo(() => addDays(nowDate, 1), [nowDate])
  const tomorrowIso = useMemo(() => isoDay(tomorrowDate), [tomorrowDate])

  const today = useMemo(
    () => sortEvents(timeBaseEvents.filter((e) => occursOn(e, nowDate)), 'prossimi'),
    [timeBaseEvents, nowDate]
  )
  const tonightCount = useMemo(
    () => timeBaseEvents.filter((e) => inTimeRange(e, 'stasera', '', '')).length,
    [timeBaseEvents]
  )
  const tomorrowCount = useMemo(
    () => timeBaseEvents.filter((e) => occursOn(e, tomorrowDate)).length,
    [timeBaseEvents, tomorrowDate]
  )
  const weekendCount = useMemo(
    () => timeBaseEvents.filter((e) => inTimeRange(e, 'weekend', '', '')).length,
    [timeBaseEvents]
  )

  /* Conteggi rapidi per zona e paese sulla finestra temporale e sulle categorie
     attive (così filtrando es. Tombole vedi subito quante ce ne sono in
     Penisola Sorrentina o in ogni singolo paese). */
  const placeBaseEvents = useMemo(
    () => (view !== 'grid' ? baseContentEvents.filter((e) => inTimeRange(e, range, from, to)) : baseContentEvents),
    [baseContentEvents, view, range, from, to]
  )

  const quickAreas = useMemo(
    () =>
      PLACE_AREAS.map((area) => ({
        name: area.name,
        count: placeBaseEvents.filter((e) => inPlace(e, area.name)).length,
      })),
    [placeBaseEvents]
  )

  const quickTownChips = useMemo(() => {
    const out: Array<{ name: string; count: number }> = []
    const seen = new Set<string>(PLACE_AREAS.map((a) => normalizePlace(a.name)))
    for (const town of QUICK_TOWNS) {
      const count = placeBaseEvents.filter((e) => inPlace(e, town)).length
      const active = Boolean(place) && normalizePlace(place) === normalizePlace(town)
      if (count > 0 || active) {
        out.push({ name: town, count })
        seen.add(normalizePlace(town))
      }
    }
    if (place && !seen.has(normalizePlace(place))) {
      out.unshift({
        name: place,
        count: placeBaseEvents.filter((e) => inPlace(e, place)).length,
      })
    }
    return out
  }, [placeBaseEvents, place])

  /* Striscia rapida di 6 locandine vere (deduplicate per immagine) subito
     visibile in home: priorità alle feste fresche di oggi e dei prossimi giorni,
     non alle mostre plurimese iniziate settimane fa. */
  const featuredPosters = useMemo(() => {
    const seen = new Set<string>()
    const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime()
    const rankOf = (ev: CalendarEvent) => {
      const startMs = eventStart(ev).getTime()
      const days = eventDayCount(ev)
      const isLongExhibition = isOngoing(ev) && days > 5 && startMs < todayStart
      if (isLongExhibition) return 2
      if (occursOn(ev, nowDate)) return 0
      return 1
    }
    const sorted = [...currentEvents].sort((a, b) => {
      const ra = rankOf(a), rb = rankOf(b)
      if (ra !== rb) return ra - rb
      return eventStart(a).getTime() - eventStart(b).getTime()
    })
    const out: Array<{ event: CalendarEvent; poster: string }> = []
    for (const ev of sorted) {
      const poster = resolvePoster(ev, extrasOf(ev.id))
      if (!poster) continue
      const key = poster.split('?')[0]
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ event: ev, poster })
      if (out.length >= 6) break
    }
    return out
  }, [currentEvents, extrasOf, nowDate])


  /* Vista predefinita: sezioni Oggi/Domani/Weekend/Prossimi, senza
     duplicazioni. Appena l'utente filtra/cerca, si passa all'elenco
     raggruppato per giorno. */
  const isDefaultList =
    view === 'list' && range === 'futuri' && sort === 'prossimi' && !query && categories.length === 0 && !place && !ai

  /* Elenco a pagine: il DOM tiene solo le righe della pagina corrente.
     Fuori dall'elenco (griglia, mappa) e in stampa restano tutti gli eventi. */
  const totalPages = view === 'list' ? Math.max(1, Math.ceil(filtered.length / LIST_PAGE_SIZE)) : 1
  const safePage = Math.min(page, totalPages)
  const listed = useMemo(() => {
    if (view !== 'list' || printAll) return filtered
    const start = (safePage - 1) * LIST_PAGE_SIZE
    return filtered.slice(start, start + LIST_PAGE_SIZE)
  }, [view, printAll, filtered, safePage])

  /* Link vecchi con pagina fuori scala: si riporta all'ultima valida. */
  useEffect(() => {
    if (view !== 'list' || loading || filtered.length === 0) return
    if (page > totalPages) set({ page: totalPages }, { replace: true })
  }, [view, loading, filtered.length, page, totalPages, set])

  const goToPage = useCallback(
    (nextPage: number) => {
      set({ page: Math.max(1, Math.min(nextPage, totalPages)) })
      window.requestAnimationFrame(() => {
        listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    },
    [set, totalPages]
  )

  const pageOfIndex = useCallback(
    (index: number) => (view === 'list' ? Math.floor(index / LIST_PAGE_SIZE) + 1 : undefined),
    [view]
  )



  /* Link a un evento che non esiste più (o id sbagliato): 404 chiara invece
     del cartellone muto con l'indirizzo dell'evento rimasto in barra. */
  if (eventId && !loading && !error && events.length > 0 && !selected) {
    return <NotFound kind="event" />
  }

  const isTodayActive = range === 'intervallo' && from === todayIso && to === todayIso
  const isTomorrowActive = range === 'intervallo' && from === tomorrowIso && to === tomorrowIso
  const activeRangeLabel = isTodayActive
    ? 'Oggi'
    : isTomorrowActive
      ? 'Domani'
      : range === 'intervallo'
        ? from && to && from !== to
          ? `${from} → ${to}`
          : from || to || 'Intervallo'
        : range !== 'futuri'
          ? (RANGES.find((r) => r.key === range)?.label ?? range)
          : ''

  const activeCategoryItems = categories
    .map((key) => categoryByKey(key))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))

  const activeHeadingParts: string[] = []
  if (activeCategoryItems.length > 0) activeHeadingParts.push(activeCategoryItems.map((c) => c.label).join(', '))
  if (place) activeHeadingParts.push(place)
  if (activeRangeLabel) activeHeadingParts.push(activeRangeLabel)
  if (query.trim()) activeHeadingParts.push(`“${query.trim()}”`)
  if (ai) activeHeadingParts.push('Auto AI')
  const activeHeading = activeHeadingParts.join(' · ')

  return (
    <main className="page-x mx-auto max-w-7xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* Testata che compare solo sulla carta: dice che foglio è, di quando è
          e dove sta l'originale che si aggiorna da solo. */}
      <PrintMasthead filters={filters} shown={filtered.length} total={currentEvents.length} />

      {/* ----------------------------------------------- panoramica rapida -- */}
      {/* Niente seconda testata gigante sopra la piega (il marchio Banditore è
          già nell'header rosso): subito contatori cliccabili, locandine e
          cartellone degli eventi. */}
      <section className="no-print animate-ink-rise pt-2.5 pb-2.5 sm:pt-3.5">
        <h1 className="sr-only">
          YammIT! — sagre ed eventi in {SITE_WHERE}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-ink/20 pb-2 text-[0.82rem] text-ink-soft">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <strong className="font-display text-[0.95rem] font-black text-ink">{SITE_PAYOFF}</strong>
            <Link
              to="/cosa-e"
              className="font-bold text-vermiglio underline decoration-limone decoration-2 underline-offset-4 hover:text-ink"
            >
              Perché esiste
            </Link>
            <span className="hidden text-ink/30 sm:inline" aria-hidden>·</span>
            <CreatorCredit className="hidden text-[0.8rem] lg:inline" />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              to="/meteo"
              className="group inline-flex items-center gap-1 font-bold text-ink underline decoration-limone decoration-2 underline-offset-4 hover:text-vermiglio"
            >
              <CloudSun size={15} className="text-ottanio" aria-hidden />
              <span>Il meteo paese per paese</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                reload()
                reloadExtras()
              }}
              disabled={loading}
              className="tap inline-flex items-center gap-1.5 font-bold text-ink-soft hover:text-vermiglio"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Aggiorna</span>
            </button>
          </div>
        </div>

        {/* 4 riquadri immediati: cosa c'è oggi, stasera, domani e nel weekend */}
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
          <QuickWindowCard
            label="Oggi"
            sub="in giornata"
            count={loading ? null : today.length}
            active={isTodayActive}
            accent="bg-vermiglio text-white"
            onClick={() =>
              isTodayActive
                ? set({ range: 'futuri', from: '', to: '' })
                : set({ range: 'intervallo', from: todayIso, to: todayIso, view: view === 'grid' ? 'list' : view })
            }
          />
          <QuickWindowCard
            label="Stasera"
            sub="dalle 18 in poi"
            count={loading ? null : tonightCount}
            active={range === 'stasera'}
            accent="bg-ink text-limone"
            onClick={() =>
              set({ range: range === 'stasera' ? 'futuri' : 'stasera', from: '', to: '', view: view === 'grid' ? 'list' : view })
            }
          />
          <QuickWindowCard
            label="Domani"
            sub="tutto il giorno"
            count={loading ? null : tomorrowCount}
            active={isTomorrowActive}
            accent="bg-ottanio text-white"
            onClick={() =>
              isTomorrowActive
                ? set({ range: 'futuri', from: '', to: '' })
                : set({ range: 'intervallo', from: tomorrowIso, to: tomorrowIso, view: view === 'grid' ? 'list' : view })
            }
          />
          <QuickWindowCard
            label="Weekend"
            sub="sabato e domenica"
            count={loading ? null : weekendCount}
            active={range === 'weekend'}
            accent="bg-limone text-ink"
            onClick={() =>
              set({ range: range === 'weekend' ? 'futuri' : 'weekend', from: '', to: '', view: view === 'grid' ? 'list' : view })
            }
          />
        </div>

        {/* Filtro rapido per zona e paese: Penisola Sorrentina raggruppa tutti
            i comuni della penisola in un solo tocco. */}
        <div className="mt-2 flex items-center gap-2 border-2 border-ink/80 bg-paper-hi/90 px-2.5 py-2 shadow-[2px_2px_0_rgba(27,35,64,0.12)]">
          <span className="hidden shrink-0 items-center gap-1 text-[0.72rem] font-black tracking-[0.08em] text-ink-soft uppercase sm:inline-flex">
            <MapPin size={13} className="text-vermiglio" aria-hidden />
            Zona / paese
          </span>
          <div
            role="group"
            aria-label="Filtra rapidamente per zona o paese"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible"
          >
            <button
              type="button"
              onClick={() => set({ place: '' })}
              aria-pressed={!place}
              className={`tap shrink-0 border-2 px-2.5 py-1 text-[0.78rem] font-extrabold whitespace-nowrap transition ${
                !place
                  ? 'border-ink bg-ink text-limone shadow-[2px_2px_0_#d93a2b]'
                  : 'border-ink/30 bg-paper text-ink hover:border-ink hover:bg-limone/30'
              }`}
            >
              Tutti · {loading ? '—' : placeBaseEvents.length}
            </button>
            {quickAreas.map((area) => {
              const active = Boolean(place) && normalizePlace(place) === normalizePlace(area.name)
              return (
                <button
                  key={area.name}
                  type="button"
                  onClick={() => set({ place: active ? '' : area.name })}
                  aria-pressed={active}
                  title={`Tutti i paesi di ${area.name}`}
                  className={`tap inline-flex shrink-0 items-center gap-1 border-2 px-2.5 py-1 text-[0.78rem] font-black whitespace-nowrap transition ${
                    active
                      ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                      : 'border-ink bg-limone/80 text-ink shadow-[2px_2px_0_rgba(27,35,64,0.2)] hover:bg-limone'
                  }`}
                >
                  <MapPin size={12} strokeWidth={2.6} aria-hidden />
                  <span data-no-translate>{area.name}</span>
                  <span className={`ml-0.5 tabular-nums ${active ? 'text-limone' : 'text-vermiglio'}`}>
                    {loading ? '—' : area.count}
                  </span>
                </button>
              )
            })}
            <span aria-hidden className="mx-0.5 hidden h-5 w-px shrink-0 bg-ink/25 sm:inline-block" />
            {quickTownChips.map((town) => {
              const active = Boolean(place) && normalizePlace(place) === normalizePlace(town.name)
              return (
                <button
                  key={town.name}
                  type="button"
                  onClick={() => set({ place: active ? '' : town.name })}
                  aria-pressed={active}
                  className={`tap shrink-0 border px-2.5 py-1 text-[0.76rem] font-bold whitespace-nowrap transition ${
                    active
                      ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                      : 'border-ink/25 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                >
                  <span data-no-translate>{town.name}</span>
                  <span className={`ml-1 text-[0.7rem] tabular-nums ${active ? 'text-white/90' : 'text-ink-faint'}`}>
                    {town.count}
                  </span>
                </button>
              )
            })}
            <Link
              to="/paesi"
              className="shrink-0 px-1.5 text-[0.75rem] font-extrabold whitespace-nowrap text-vermiglio hover:underline"
            >
              Tutti i paesi →
            </Link>
          </div>
        </div>

        {/* Vetrina compatta delle locandine, visibile subito senza scorrere */}
        {!loading && featuredPosters.length > 0 && isDefaultList && safePage === 1 && (
          <div className="mt-2.5 border-2 border-ink bg-paper-hi/85 p-2.5 shadow-[3px_3px_0_rgba(27,35,64,0.14)]">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-display text-[0.9rem] font-black text-ink">
                <Images size={15} className="text-vermiglio" aria-hidden />
                Locandine in evidenza
              </span>
              <Link
                to="/locandine"
                className="group inline-flex items-center gap-1 text-[0.78rem] font-extrabold text-vermiglio hover:underline"
              >
                <span>Vedi tutte le locandine</span>
                <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </div>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 sm:grid sm:grid-cols-6 sm:overflow-visible sm:px-0 sm:pb-0">
              {featuredPosters.map(({ event: ev, poster }) => {
                const town = placeOf(ev.location)
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelected(ev)}
                    className="group flex w-28 shrink-0 flex-col text-left sm:w-auto sm:min-w-0"
                  >
                    <span className="relative h-32 w-full overflow-hidden border border-ink/35 bg-white shadow-[2px_2px_0_rgba(27,35,64,0.18)] transition group-hover:-translate-y-0.5 group-hover:border-ink sm:h-36">
                      <PosterImg
                        src={poster}
                        fallback={ev.photoUrl}
                        fallbackNode={<StandardPoster title={localizedTitle(ev)} compact className="h-full w-full" />}
                        alt={localizedTitle(ev)}
                        className="h-full w-full object-contain"
                      />
                      {isOngoing(ev) && (
                        <span className="absolute top-1 left-1 border border-ink bg-limone px-1 py-px text-[0.52rem] font-black text-ink uppercase">
                          In corso
                        </span>
                      )}
                    </span>
                    <span className="mt-1 line-clamp-1 text-[0.66rem] font-extrabold text-vermiglio">
                      {shortRange(ev)}
                      {town ? ` · ${town}` : ''}
                    </span>
                    <span
                      className="line-clamp-1 font-display text-[0.74rem] leading-tight font-bold text-ink group-hover:text-vermiglio"
                      data-no-translate
                    >
                      {localizedTitle(ev)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Riepilogo chiaro quando ci sono filtri attivi (es. link condiviso
            ?luogo=Penisola+Sorrentina&cat=tombolata): titolo, conteggio e
            chip removibili con un solo tocco, subito sopra i risultati. */}
        {!loading && filtering && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 border-2 border-ink bg-ink px-3.5 py-2.5 text-paper-hi shadow-[3px_3px_0_#d93a2b]">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="font-display text-[1.05rem] leading-tight font-black text-limone sm:text-[1.2rem]">
                {activeHeading || 'Selezione attiva'}
              </span>
              <span className="border border-paper-hi/35 bg-paper-hi/10 px-2 py-0.5 text-[0.76rem] font-extrabold tabular-nums text-paper-hi">
                {filtered.length} {filtered.length === 1 ? 'appuntamento' : 'appuntamenti'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {place && (
                <button
                  type="button"
                  onClick={() => set({ place: '' })}
                  className="tap inline-flex items-center gap-1 border border-limone/70 bg-paper-hi/10 px-2 py-1 text-[0.75rem] font-bold text-paper-hi transition hover:bg-vermiglio"
                >
                  <MapPin size={11} aria-hidden />
                  <span data-no-translate>{place}</span>
                  <X size={12} aria-hidden />
                </button>
              )}
              {activeCategoryItems.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => set({ categories: toggleCategory(categories, c.key) })}
                  className="tap inline-flex items-center gap-1 border border-paper-hi/40 px-2 py-1 text-[0.75rem] font-bold text-white transition hover:opacity-85"
                  style={{ backgroundColor: c.color }}
                >
                  <span>{c.label}</span>
                  <X size={12} aria-hidden />
                </button>
              ))}
              {activeRangeLabel && (
                <button
                  type="button"
                  onClick={() => set({ range: 'futuri', from: '', to: '' })}
                  className="tap inline-flex items-center gap-1 border border-paper-hi/45 bg-paper-hi/10 px-2 py-1 text-[0.75rem] font-bold text-paper-hi transition hover:bg-vermiglio"
                >
                  <span>{activeRangeLabel}</span>
                  <X size={12} aria-hidden />
                </button>
              )}
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => set({ query: '' })}
                  className="tap inline-flex items-center gap-1 border border-paper-hi/45 bg-paper-hi/10 px-2 py-1 text-[0.75rem] font-bold text-paper-hi transition hover:bg-vermiglio"
                >
                  <span data-no-translate>“{query.trim()}”</span>
                  <X size={12} aria-hidden />
                </button>
              )}
              {ai && (
                <button
                  type="button"
                  onClick={() => set({ ai: false })}
                  className="tap inline-flex items-center gap-1 border border-paper-hi/45 bg-ottanio px-2 py-1 text-[0.75rem] font-bold text-white transition hover:bg-vermiglio"
                >
                  <span>Auto AI</span>
                  <X size={12} aria-hidden />
                </button>
              )}
              <button
                type="button"
                onClick={clear}
                className="tap ml-1 border border-limone bg-limone px-2.5 py-1 text-[0.75rem] font-black text-ink transition hover:bg-paper-hi"
              >
                Mostra tutto
              </button>
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-vermiglio" />
          <span>{error}</span>
        </div>
      )}

      {/* ------------------------------------------------------ cartellone -- */}
      <section id="cartellone" style={{ animationDelay: '160ms' }} className="animate-ink-rise scroll-mt-24">
        {!loading && (
          <div className="no-print mb-4">
            <FilterBar
              filters={filters}
              onChange={set}
              onClear={clear}
              places={places}
              filtering={filtering}
              shown={filtered.length}
              total={currentEvents.length}
            />
          </div>
        )}

        {loading ? (
          <div className="ink-box p-4">
            <div className="mb-4 h-8 w-1/3 animate-pulse bg-paper-3" />
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 35 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse bg-paper-2"
                  style={{ animationDelay: `${(i % 7) * 60}ms` }}
                />
              ))}
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="ink-box p-3 sm:p-6">
            <NoResults filters={filters} onChange={set} onClear={clear} />
          </div>
        ) : view === 'grid' ? (
          <Suspense fallback={<div className="ink-box no-print h-[58vh] animate-pulse bg-paper-2" />}><CalendarView events={filtered} extrasOf={extrasOf} onSelectEvent={setSelected} /></Suspense>
        ) : view === 'map' ? (
          <>
            <Suspense
              fallback={
                <div className="ink-box no-print p-4">
                  <div className="h-[58vh] max-h-[34rem] min-h-[18rem] animate-pulse bg-paper-2" />
                  <p className="mt-3 text-[0.62rem] tracking-[0.04em] uppercase text-ink-faint">
                    Sto aprendo la mappa…
                  </p>
                </div>
              }
            >
              <PlacesMap
                events={filtered}
                extrasOf={extrasOf}
                onSelectEvent={setSelected}
                onPickPlace={(p) => set({ place: p })}
                place={place}
              />
            </Suspense>
            {/* Una mappa stampata è un rettangolo di mattonelle che nessuno
                appende: sul foglio esce il cartellone, come nell'elenco.
                La lista completa nasce solo quando si stampa. */}
            {printAll && (
              <div className="ink-box hidden p-3 print:block sm:p-6">
                <AgendaList events={filtered} extrasOf={extrasOf} onSelectEvent={setSelected} flat />
              </div>
            )}
          </>
        ) : (
          <div ref={listRef} className="ink-box scroll-mt-28 px-3 pb-3 sm:px-6 sm:pb-5">
            <div className="bunting -mx-3 mb-2 sm:-mx-6" aria-hidden />
            {isDefaultList ? (
              <ChronoSections
                events={listed}
                allEvents={filtered}
                extrasOf={extrasOf}
                onSelectEvent={setSelected}
                hideEmpty={safePage > 1}
              />
            ) : (
            <AgendaList
              events={listed}
              extrasOf={extrasOf}
              onSelectEvent={setSelected}
              /* Con un ordine diverso dal cronologico i mesi non fanno più da
                 capitolo: l'elenco resta uno solo, nell'ordine chiesto. */
              flat={sort !== 'prossimi'}
              fromDay={range === 'intervallo' ? from : ''}
            />
            )}
            {totalPages > 1 && !printAll && (
              <ListPagination
                page={safePage}
                totalPages={totalPages}
                total={filtered.length}
                pageSize={LIST_PAGE_SIZE}
                onChange={goToPage}
              />
            )}
          </div>
        )}
      </section>

      {/* ------------------------------------------------ portare via -- */}
      {/* Il cartellone non finisce nel telefono di chi l'ha guardato: o si
          appende al muro, o si infila nell'agenda. Le due cose che il sito
          non sa fare da solo le fanno la stampante e un file .ics. */}
      {!loading && filtered.length > 0 && (
        <section style={{ animationDelay: '300ms' }} className="no-print mt-8 animate-ink-rise">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="eyebrow mr-1">Portalo via</span>
            <button
              onClick={() => window.print()}
              className="stamp-btn tap tap-grow flex items-center gap-2 bg-paper-hi px-4 py-2.5 text-[0.85rem] font-bold text-ink"
            >
              <Printer size={14} />
              Stampa il cartellone
            </button>
            <button
              onClick={() =>
                downloadIcs(
                  filtered.map((e) => ({
                    ...e,
                    title: localizedTitle(e),
                    description: localizedDescription(e),
                    location: localizedLocation(e),
                  })),
                  place ? `Sagre a ${place}` : SITE_TITLE,
                  icsFileName(place ? `sagre-${place}` : 'cartellone-sagre')
                )
              }
              className="stamp-btn tap tap-grow flex items-center gap-2 bg-paper-hi px-4 py-2.5 text-[0.85rem] font-bold text-ink"
            >
              <CalendarArrowDown size={14} />
              Scarica in agenda
            </button>
          </div>
          <div className="mt-4">
            <SubscribeCalendar />
          </div>
        </section>
      )}

      <SegnalaFesta />

      <section className="no-print mt-6 flex flex-wrap items-center justify-between gap-4 border-2 border-ink bg-paper-hi p-4 shadow-[3px_3px_0_#1b2340] sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-[0.68rem] font-black tracking-[0.14em] text-vermiglio uppercase">
            Solo per Android · gratuita e senza pubblicità
          </p>
          <p className="mt-0.5 font-display text-lg leading-snug font-black text-ink sm:text-xl">
            C’è anche l’app YammIT! per Android
          </p>
          <p className="mt-1 text-[0.84rem] leading-relaxed text-ink-soft">
            Con schermate, muro locandine, Swipe night e promemoria sagre. Fuori dal Play Store per questione di budget:
            si scarica gratis da qui.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/app"
            className="stamp-btn tap inline-flex items-center gap-2 border-2 border-ink bg-vermiglio px-4 py-2.5 text-[0.85rem] font-black text-white shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink hover:text-limone"
          >
            <Smartphone size={16} strokeWidth={2.5} aria-hidden />
            <span>Schermate e download APK</span>
          </Link>
          <Link
            to="/app?sezione=caffe"
            className="stamp-btn tap inline-flex items-center gap-1.5 border-2 border-ink bg-limone px-3.5 py-2.5 text-[0.84rem] font-extrabold text-ink shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-paper"
          >
            <Coffee size={15} strokeWidth={2.5} aria-hidden />
            <span>Offrimi un caffè</span>
          </Link>
        </div>
      </section>

      <footer className="mt-10 pt-2 pb-2">
        <div className="tile-strip mb-5" aria-hidden />
        <div className="mb-3 flex items-center gap-2.5">
          <BrandMark className="h-8 w-auto" />
          <Wordmark className="text-xl" />
          <span className="text-[0.8rem] font-semibold text-ink-soft">Le feste belle ci sono. A volte manca solo chi le racconta.</span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <p className="max-w-md text-[0.85rem] leading-relaxed text-ink-soft">
            <span className="hand text-[1.25rem] text-ottanio">stampato in proprio,</span>{' '}
            appeso qui e aggiornato da solo. Le locandine sono quelle degli organizzatori: se
            una festa ti piace, mandane la scheda a chi vuoi portare con te.
          </p>
          {/* Chi è appena arrivato non sa cos'è questo foglio, e chi organizza
              una festa non sa come farla mettere. La risposta a entrambi sta
              in fondo, dove si guarda quando si è finito di guardare. */}
          <Link
            to="/cosa-e"
            className="group no-print flex items-center gap-1.5 text-[0.85rem] font-bold text-ink-soft transition-colors hover:text-vermiglio"
          >
            Cos’è YammIT! · La tua sagra qui
            <ArrowRight size={12} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
        <p className="no-print mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.85rem] font-bold">
          <Link
            to="/app"
            className="text-ink-soft transition-colors hover:text-vermiglio"
          >
            📲 App Android YammIT! (schermate e APK gratuito)
          </Link>
          <Link to="/app?sezione=caffe" className="text-vermiglio transition-colors hover:underline">
            · ☕ Offrimi un caffè
          </Link>
        </p>
        <p className="no-print mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.85rem] font-bold">
          <Link to="/aggiornamenti" className="text-ink-soft transition-colors hover:text-vermiglio">
            Ultimi aggiornamenti
          </Link>
          <span className="text-ink-faint" aria-hidden>·</span>
          <Link to="/privacy" className="text-ink-soft transition-colors hover:text-vermiglio">
            Privacy, Cookie e Note Legali
          </Link>
        </p>
        <SocialLinks className="mt-3" />
        <CreatorCredit className="mt-3" />
      </footer>

      {!selected && <BackToTop />}

      {selected && (
        <EventModal
          event={selected}
          onClose={closeEvent}
          /* Sfogliare non lascia tappe nella cronologia: chiudere deve
             riportare al cartellone, non alla sagra di prima. */
          onPrev={
            navIndex > 0
              ? () => openEvent(filtered[navIndex - 1], { replace: true, page: pageOfIndex(navIndex - 1) })
              : null
          }
          onNext={
            navIndex >= 0 && navIndex < filtered.length - 1
              ? () => openEvent(filtered[navIndex + 1], { replace: true, page: pageOfIndex(navIndex + 1) })
              : null
          }
          position={navIndex >= 0 ? { index: navIndex, total: filtered.length } : null}
        />
      )}
    </main>
  )
}

function QuickWindowCard({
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
      className={`tap group flex items-center justify-between gap-2 border-2 border-ink px-2.5 py-2 text-left transition ${
        active
          ? `${accent} shadow-[3px_3px_0_#1b2340]`
          : 'bg-paper-hi text-ink shadow-[2px_2px_0_rgba(27,35,64,0.16)] hover:-translate-y-0.5 hover:bg-limone/35 hover:shadow-[3px_3px_0_#1b2340]'
      }`}
    >
      <span className="min-w-0">
        <span className="block font-display text-[0.95rem] leading-tight font-black sm:text-[1.02rem]">{label}</span>
        <span
          className={`block truncate text-[0.7rem] font-semibold ${
            active ? 'opacity-90' : 'text-ink-soft'
          }`}
        >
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
