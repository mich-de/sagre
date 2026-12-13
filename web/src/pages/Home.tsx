import { lazy, Suspense, useCallback, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  RefreshCw,
  AlertTriangle,
  MapPin,
  ArrowRight,
  Star,
  CalendarX,
  Printer,
  CalendarArrowDown,
  CalendarCheck,
  Copy,
  Check,
  CloudSun,
} from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { useHomeFilters } from '../hooks/useHomeFilters'
import { CalendarView } from '../components/CalendarView'
import { AgendaList } from '../components/AgendaList'
import { EventCard } from '../components/EventCard'
import { DayWeatherTag } from '../components/DayWeatherTag'
import { SegnalaFesta } from '../components/SegnalaFesta'
import { SITE_TITLE, SITE_WHERE } from '../lib/site'
import { EventModal } from '../components/EventModal'
import { DateRange } from '../components/DateRange'
import { FilterBar } from '../components/FilterBar'
import { MonthRail } from '../components/MonthRail'
import { NoResults } from '../components/NoResults'
import { BackToTop } from '../components/BackToTop'
import { PrintMasthead } from '../components/PrintMasthead'
import { downloadIcs, icsFileName, subscriptionUrl, webcalUrl } from '../lib/ics'
import { categorize } from '../lib/categorize'
import { inTimeRange, sortEvents } from '../lib/filters'
import { collectPlaces, inPlace } from '../lib/places'
import {
  addDays,
  eventStart,
  eventEndExclusive,
  groupByMonth,
  isOngoing,
  isoDay,
  formatDuration,
  isMultiDay,
  occursOn,
  weekendWindow,
} from '../lib/dates'
import type { CalendarEvent } from '../lib/googleCalendar'
import type { EventExtras } from '../lib/posters'

/* Leaflet e il suo foglio di stile pesano più di tutto il resto del cartellone:
   chi resta su griglia ed elenco non se li scarica affatto. */
const PlacesMap = lazy(() => import('../components/PlacesMap').then((m) => ({ default: m.PlacesMap })))

export function Home() {
  const { events, loading, error, reload } = useCalendarEvents()
  const { extrasOf, reload: reloadExtras } = useEventExtras()

  /* Filtri, vista e scheda aperta stanno nell'indirizzo: il link è
     condivisibile e il tasto indietro torna a quel che c'era prima. */
  const { filters, set, clear, filtering, eventId, openEvent, closeEvent } = useHomeFilters()
  const { query, categories, range, from, to, place, sort, view } = filters
  const setSelected = useCallback((event: CalendarEvent) => openEvent(event.id), [openEvent])

  const places = useMemo(() => collectPlaces(events), [events])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const kept = events.filter((event) => {
      const extras = extrasOf(event.id)
      if (
        categories.length > 0 &&
        !categories.includes(categorize(event.title, event.description, extras.category).key)
      ) {
        return false
      }
      if (q && !`${event.title} ${event.location} ${event.description}`.toLowerCase().includes(q)) {
        return false
      }
      if (place && !inPlace(event, place)) return false
      /* La finestra temporale non vale nella griglia: lì il mese che si sta
         guardando è già la finestra. Sulla mappa invece serve, o i pallini
         raccontano anche le sagre di tre anni fa. */
      if (view !== 'grid' && !inTimeRange(event, range, from, to)) return false
      return true
    })
    return view === 'grid' ? kept : sortEvents(kept, sort)
  }, [events, extrasOf, categories, query, place, range, from, to, sort, view])

  /* Indice dei mesi: solo dove i mesi fanno ancora da capitolo, cioè
     nell'elenco in ordine cronologico, e solo se ce n'è più d'uno. */
  const months = useMemo(
    () => (view === 'list' && sort === 'prossimi' ? groupByMonth(filtered) : []),
    [filtered, view, sort]
  )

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

  /* Ordinati, non solo filtrati. Finché il pannello mostrava tutto, l'ordine
     era una questione di garbo; da quando ne mostra tre e annuncia il resto,
     *quali* tre è una decisione, e va presa qui invece di lasciarla all'ordine
     in cui il calendario ha risposto. */
  const today = useMemo(
    () => sortEvents(events.filter((e) => occursOn(e, new Date())), 'prossimi'),
    [events]
  )
  const tomorrow = useMemo(
    () => sortEvents(events.filter((e) => occursOn(e, addDays(new Date(), 1))), 'prossimi'),
    [events]
  )

  /* Le due date dei pannelli di un giorno solo, in aaaa-mm-gg. Le vogliono in
     due: il meteo, per pescare la previsione di quel giorno e non la prima che
     trova, e il «vedi tutti», per costruirsi l'intervallo. */
  const todayIso = isoDay(new Date())
  const tomorrowIso = isoDay(addDays(new Date(), 1))

  /* Il fine settimana in arrivo, o quello in corso se ci siamo già dentro. Chi
     guarda il cartellone di giovedì sta decidendo cosa fare sabato: è la
     domanda più frequente, e non deve costare tre tocchi di filtri. */
  const weekend = useMemo(() => {
    /* Niente doppioni: quel che è già nel pannello di oggi non si ripete nel
       fine settimana, altrimenti la stessa festa compare due volte nella
       prima schermata e sembra un errore. Ma la domenica, tolto oggi, del
       fine settimana in corso non resta niente: un pannello «Niente in
       programma» sotto sette feste di oggi è una bugia. In quel caso si
       guarda il fine settimana prossimo, e lo si chiama col suo nome. */
    const todayIds = new Set(today.map((e) => e.id))
    const inWindow = (from: Date, to: Date) =>
      sortEvents(
        events.filter(
          (e) =>
            !todayIds.has(e.id) &&
            eventEndExclusive(e) > new Date() &&
            eventStart(e) < addDays(to, 1) &&
            eventEndExclusive(e) > from
        ),
        'prossimi'
      )
    const current = weekendWindow()
    const currentList = inWindow(current.from, current.to)
    if (currentList.length > 0) return { ...current, events: currentList, next: false }
    const nextWindow = { from: addDays(current.from, 7), to: addDays(current.to, 7) }
    return { ...nextWindow, events: inWindow(nextWindow.from, nextWindow.to), next: true }
  }, [events, today])

  /* In cima va la festa segnalata dall'organizzatore; se non ce n'è, la
     prima in arrivo. Una sagra già iniziata ma non finita resta in testa. */
  const upcoming = useMemo(
    () =>
      [...events]
        .filter((e) => eventEndExclusive(e) > new Date())
        .sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime()),
    [events]
  )
  const headline = useMemo(
    () => upcoming.find((e) => extrasOf(e.id).featured) ?? upcoming[0] ?? null,
    [upcoming, extrasOf]
  )
  const headlineFeatured = headline ? extrasOf(headline.id).featured : false
  const headlineOngoing = headline ? isOngoing(headline) : false

  /* Abbonamento al calendario condiviso: `null` se il calendario non è
     configurato, e in quel caso i pulsanti non compaiono affatto. */
  const feed = subscriptionUrl()
  const webcal = webcalUrl()
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null)

  async function copyFeed() {
    if (!feed) return
    try {
      await navigator.clipboard.writeText(feed)
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
  }

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* Testata che compare solo sulla carta: dice che foglio è, di quando è
          e dove sta l'originale che si aggiorna da solo. */}
      <PrintMasthead filters={filters} shown={filtered.length} total={events.length} />

      {/* ------------------------------------------------------ manifesto -- */}
      {/* Sul foglio la testata la fa `PrintMasthead`: questa è tutta roba da
          dito e da schermo, e il titolo cubitale due volte sarebbe uno spreco
          di mezza pagina. */}
      <section className="no-print relative animate-ink-rise pt-7 pb-5 sm:pt-10">

        <div className="relative grid gap-5 sm:grid-cols-[1fr_15rem] sm:items-end">
          <div>
            <p className="eyebrow leading-relaxed">Sagre · feste patronali · mercatini · concerti in piazza</p>
            <h1 className="mt-2 font-display text-[2.35rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[5.2rem]">
              Eventi <span className="italic text-vermiglio">&amp;</span>
              <br />
              <span className="italic">Sagre</span>
              <span className="mt-3 block font-display text-[1.35rem] leading-tight font-semibold tracking-normal text-ink-soft italic sm:text-3xl">
                in {SITE_WHERE}
              </span>
            </h1>
          </div>

          {/* Nota a margine, come scritta a penna sul manifesto appeso. */}
          <div className="relative max-w-sm sm:pb-2 sm:text-right">
            <p className="hand text-[1.6rem] leading-tight text-ottanio">
              appeso in piazza,
              <br />
              ma si aggiorna da solo
            </p>
            <p className="mt-2 text-[0.92rem] leading-relaxed text-ink-soft">
              Dove si mangia, dove si balla, dove c’è la festa del paese — con le locandine vere,
              come le affiggono gli organizzatori.
            </p>
            <button
              onClick={() => {
                reload()
                reloadExtras()
              }}
              disabled={loading}
              className="stamp-btn tap tap-grow mt-3 inline-flex items-center gap-2 bg-ink px-4 py-2.5 text-[0.85rem] font-bold text-paper-hi"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Aggiorna il cartellone
            </button>
          </div>
        </div>

        {/* Colophon in una riga, come in fondo a un manifesto: niente
            stat-card, solo i numeri detti in chiaro. */}
        <dl className="relative mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t-2 border-ink/70 pt-3.5 text-[0.9rem] text-ink-soft">
          <Stat label="appuntamenti in cartellone" value={loading ? '—' : String(events.length)} />
          <Stat label="oggi" value={loading ? '—' : String(today.length)} />
          <Stat label="il prossimo" value={headline ? <DateRange event={headline} /> : '—'} />
          <span className="ml-auto hidden text-[0.72rem] font-semibold tracking-[0.1em] uppercase text-ink-faint sm:block">
            Fonte: calendario condiviso
          </span>
        </dl>
      </section>

      {/* Il meteo ha una sezione sua: in striscia non si leggeva. Qui resta
          solo il rimando, una riga chiara sotto la testata. */}
      <p className="no-print mb-8">
        <Link
          to="/meteo"
          className="group inline-flex items-center gap-2 text-[0.95rem] font-bold text-ink underline decoration-limone decoration-[3px] underline-offset-4 hover:text-vermiglio"
        >
          <CloudSun size={17} className="text-ottanio" aria-hidden />
          Che tempo fa in penisola? Il meteo paese per paese
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </p>

      {/* ------------------------------------------------- oggi e domani -- */}
      {!loading && (
        /* Un foglio appeso al bar ci resta due settimane: "oggi" e "domani"
           sono le prime due cose che diventano false. */
        <section
          style={{ animationDelay: '60ms' }}
          className="no-print mb-10 animate-ink-rise"
        >
          {/* Il "vedi tutti" di Oggi e Domani non ha bisogno di una finestra
              nuova nei filtri: `intervallo` con la stessa data ai due capi è
              già "solo quel giorno", e per sovrapposizione si porta dietro
              anche le sagre lunghe cominciate prima. */}
          <DayPanel
            title="Oggi"
            when={dayLabel(new Date())}
            events={today}
            extrasOf={extrasOf}
            onSelect={setSelected}
            weatherDay={todayIso}
            accent
            wide
            onMore={() => set({ range: 'intervallo', from: todayIso, to: todayIso, view: 'list' })}
            moreLabel="Vedi tutto oggi"
          />
          <div className="mt-9 grid gap-x-8 gap-y-9 md:grid-cols-2">
          <DayPanel
            title="Domani"
            when={dayLabel(addDays(new Date(), 1))}
            events={tomorrow}
            extrasOf={extrasOf}
            onSelect={setSelected}
            weatherDay={tomorrowIso}
            onMore={() =>
              set({ range: 'intervallo', from: tomorrowIso, to: tomorrowIso, view: 'list' })
            }
            moreLabel="Vedi tutto domani"
          />
          {weekend.events.length > 0 && (
          <DayPanel
            title={weekend.next ? 'Prossimo fine settimana' : 'Fine settimana'}
            when={weekendLabel(weekend.from, weekend.to)}
            events={weekend.events}
            extrasOf={extrasOf}
            onSelect={setSelected}
            /* Tre giorni: qui la data su ogni riga serve, e il meteo di un
               giorno solo direbbe una cosa per un'altra. */
            spansDays
            /* Sul telefono i pannelli stanno uno sotto l'altro e questo è il
               terzo: la griglia lo affianca solo dove c'è spazio davvero. */
            onMore={() =>
              weekend.next
                ? set({
                    range: 'intervallo',
                    from: isoDay(weekend.from),
                    to: isoDay(weekend.to),
                    view: 'list',
                  })
                : set({ range: 'weekend', view: 'list' })
            }
            moreLabel="Vedi il fine settimana"
          />
          )}
          </div>
        </section>
      )}

      {/* ------------------------------------------------- festa in testa -- */}
      {headline && !loading && (
        <button
          onClick={() => setSelected(headline)}
          style={{ animationDelay: '90ms' }}
          className="group no-print mb-10 flex w-full animate-ink-rise items-start gap-3 border-y-2 sm:gap-7 border-ink py-5 text-left sm:gap-7"
        >
          {/* La locandina della festa in testa, affissa un po' storta come
              sul muro del bar. Senza locandina, manifesto solo testo. */}
          {extrasOf(headline.id).thumb ?? headline.photoUrl ? (
            <span className="poster-pin w-24 shrink-0 sm:w-44">
              <img
                referrerPolicy="no-referrer"
                src={(extrasOf(headline.id).thumb ?? headline.photoUrl) as string}
                alt=""
                className="max-h-56 w-full bg-paper-2 object-contain sm:max-h-72"
              />
            </span>
          ) : (
            <span
              className="flex aspect-[3/4] w-24 shrink-0 flex-col items-center justify-center gap-1 border border-ink/25 px-2 text-center sm:w-44"
              style={{
                backgroundColor: `${categorize(headline.title, headline.description, extrasOf(headline.id).category).color}14`,
              }}
              aria-hidden
            >
              <span className="font-display text-5xl leading-none font-black text-ink">
                {eventStart(headline).getDate()}
              </span>
              <span className="text-[0.62rem] font-extrabold tracking-[0.14em] uppercase text-ink-soft">
                {eventStart(headline).toLocaleDateString('it-IT', { month: 'long' })}
              </span>
            </span>
          )}

          <span className="min-w-0 flex-1 pt-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="eyebrow">
                {headlineFeatured ? 'Segnalata dall’organizzatore' : headlineOngoing ? 'In corso ora' : 'La prossima festa'}
              </span>
              {headlineFeatured && <Star size={11} className="text-vermiglio" fill="currentColor" />}
            </span>
            <span className="mt-1.5 block font-display text-[1.7rem] leading-[1.05] font-black text-ink group-hover:underline group-hover:decoration-limone group-hover:decoration-4 group-hover:underline-offset-4 sm:text-4xl">
              {headline.title}
            </span>
            <span className="hand mt-2 block text-[1.5rem] leading-tight text-ottanio">
              {eventStart(headline).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}
              {isMultiDay(headline) ? ` · ${formatDuration(headline)} di festa` : ''}
            </span>
            {headline.location && (
              <span className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-soft">
                <MapPin size={13} className="shrink-0 text-vermiglio" />
                <span className="break-words">{headline.location}</span>
              </span>
            )}
            <span className="mt-3 inline-flex items-center gap-1.5 text-[0.85rem] font-extrabold text-vermiglio">
              Guarda la locandina
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
            </span>
          </span>
        </button>
      )}

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-vermiglio" />
          <span>{error}</span>
        </div>
      )}

      {/* ------------------------------------------------------ cartellone -- */}
      <section style={{ animationDelay: '160ms' }} className="animate-ink-rise">
        {!loading && (
          <div className="no-print mb-4">
            <FilterBar
              filters={filters}
              onChange={set}
              onClear={clear}
              places={places}
              filtering={filtering}
              shown={filtered.length}
              total={events.length}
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
          <CalendarView events={filtered} extrasOf={extrasOf} onSelectEvent={setSelected} />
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
                appende: sul foglio esce il cartellone, come nell'elenco. */}
            <div className="ink-box hidden p-3 print:block sm:p-6">
              <AgendaList events={filtered} extrasOf={extrasOf} onSelectEvent={setSelected} flat />
            </div>
          </>
        ) : (
          <div className="ink-box px-3 pb-3 sm:px-6 sm:pb-5">
            <div className="bunting -mx-3 mb-2 sm:-mx-6" aria-hidden />
            {months.length > 1 && <MonthRail months={months} />}
            <AgendaList
              events={filtered}
              extrasOf={extrasOf}
              onSelectEvent={setSelected}
              /* Con un ordine diverso dal cronologico i mesi non fanno più da
                 capitolo: l'elenco resta uno solo, nell'ordine chiesto. */
              flat={sort !== 'prossimi'}
            />
          </div>
        )}
      </section>

      {/* ------------------------------------------------ portare via -- */}
      {/* Il cartellone non finisce nel telefono di chi l'ha guardato: o si
          appende al muro, o si infila nell'agenda. Le due cose che il sito
          non sa fare da solo le fanno la stampante e un file .ics. */}
      {!loading && filtered.length > 0 && (
        <section style={{ animationDelay: '300ms' }} className="no-print mt-8 animate-ink-rise">
          <p className="eyebrow">Portalo via</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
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
                  filtered,
                  place ? `Sagre a ${place}` : SITE_TITLE,
                  icsFileName(place ? `sagre-${place}` : 'cartellone-sagre')
                )
              }
              className="stamp-btn tap tap-grow flex items-center gap-2 bg-paper-hi px-4 py-2.5 text-[0.85rem] font-bold text-ink"
            >
              <CalendarArrowDown size={14} />
              Scarica in agenda
            </button>
            {webcal && (
              <a
                href={webcal}
                className="stamp-btn tap tap-grow flex items-center gap-2 bg-senape px-4 py-2.5 text-[0.85rem] font-bold text-ink"
              >
                <CalendarCheck size={14} />
                Abbonati al cartellone
              </a>
            )}
            {feed && (
              <button
                onClick={() => void copyFeed()}
                className="stamp-btn tap tap-grow flex items-center gap-2 bg-paper-hi px-4 py-2.5 text-[0.85rem] font-bold text-ink"
              >
                {copied === 'ok' ? <Check size={14} /> : <Copy size={14} />}
                {copied === 'ok' ? 'Indirizzo copiato' : 'Copia l’indirizzo'}
              </button>
            )}
          </div>
          <p className="mt-2 text-[0.65rem] text-ink-faint">
            Sul foglio finisce quel che stai guardando adesso, filtri compresi.
            {' '}Il file .ics lo aprono iPhone, Outlook e Google Calendar.
            {feed && (
              <>
                {' '}L’abbonamento invece si aggiorna da solo e porta tutto il cartellone, non solo quel
                che stai guardando: le sagre aggiunte dopo compaiono in agenda senza rifare niente.
              </>
            )}
          </p>
          {copied === 'fail' && feed && (
            /* Il browser può negare la copia — su http, o senza permesso. Non
               si insiste: si mette l'indirizzo sotto il naso, da selezionare. */
            <input
              readOnly
              value={feed}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Indirizzo del calendario da copiare"
              className="mt-2 w-full rounded-xl border border-ink/10 bg-paper-hi px-3 py-2 font-mono text-[0.72rem] text-ink"
            />
          )}
        </section>
      )}

      <SegnalaFesta />

      <footer className="mt-10 border-t-[3px] border-double border-ink/40 pt-5 pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <p className="max-w-md text-[0.85rem] leading-relaxed text-ink-soft">
            <span className="hand text-[1.25rem] text-ottanio">stampato in proprio,</span>{' '}
            appeso qui e aggiornato da solo. Le locandine sono quelle degli organizzatori.
          </p>
          {/* Chi è appena arrivato non sa cos'è questo foglio, e chi organizza
              una festa non sa come farla mettere. La risposta a entrambi sta
              in fondo, dove si guarda quando si è finito di guardare. */}
          <Link
            to="/cosa-e"
            className="group no-print flex items-center gap-1.5 text-[0.85rem] font-bold text-ink-soft transition-colors hover:text-vermiglio"
          >
            Cos’è questo cartellone · La tua sagra qui
            <ArrowRight size={12} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </footer>

      {!selected && <BackToTop />}

      {selected && (
        <EventModal
          event={selected}
          onClose={closeEvent}
          /* Sfogliare non lascia tappe nella cronologia: chiudere deve
             riportare al cartellone, non alla sagra di prima. */
          onPrev={
            navIndex > 0 ? () => openEvent(filtered[navIndex - 1].id, { replace: true }) : null
          }
          onNext={
            navIndex >= 0 && navIndex < filtered.length - 1
              ? () => openEvent(filtered[navIndex + 1].id, { replace: true })
              : null
          }
          position={navIndex >= 0 ? { index: navIndex, total: filtered.length } : null}
        />
      )}
    </main>
  )
}

/* ------------------------------------------------------- oggi e domani -- */

/** Quante righe entrano in un pannello prima di rimandare all'elenco.
 *
 *  Serve per la forma della pagina, non per la pigrizia: i tre pannelli stanno
 *  su una griglia, e la riga si allunga sul più alto dei tre. Un fine settimana
 *  di ferragosto ne ha quindici e Oggi ne ha una: senza tetto, la colonna di
 *  Oggi diventa un riquadro vuoto alto mezzo schermo. Tre righe e il resto in
 *  fondo, detto a voce — «altri quattro» è un'informazione, un elenco tagliato
 *  in silenzio è una bugia. */
const PANEL_MAX = 3

function DayPanel({
  title,
  when,
  events,
  extrasOf,
  onSelect,
  weatherDay,
  spansDays,
  accent,
  wide,
  onMore,
  moreLabel,
}: {
  title: string
  /** La data in chiaro arriva da fuori: ricavarla dal titolo ("Oggi" → adesso)
   *  regge finché i pannelli sono due, e si rompe al terzo. */
  when: string
  events: CalendarEvent[]
  extrasOf: (eventId: string) => EventExtras
  onSelect: (event: CalendarEvent) => void
  /** Il giorno di cui mostrare il tempo su ogni riga, aaaa-mm-gg. Lo passano
   *  solo i pannelli di un giorno solo: nel fine settimana ce ne sono tre, e un
   *  numero al posto di tre direbbe una cosa per un'altra. Va dato da fuori
   *  perché la sagra può essere cominciata ieri: le previsioni partono da oggi,
   *  e la prima che hanno in mano non è quella del pannello. */
  weatherDay?: string
  /** Il pannello copre più di un giorno, e allora su ogni riga la data serve:
   *  sapere se è sabato o domenica è metà dell'informazione. Sta scritto qui e
   *  non dedotto da `weatherDay` perché sono due cose diverse che oggi vanno
   *  insieme per caso: il giorno che il meteo non risponde, le date non devono
   *  ricomparire da sole. */
  spansDays?: boolean
  accent?: boolean
  /** Pannello a tutta larghezza (Oggi): le righe vanno su due colonne dove
   *  c'è spazio, invece di una colonna stretta con titoli parola per parola. */
  wide?: boolean
  /** Porta al cartellone filtrato sullo stesso periodo del pannello. Ce l'hanno
   *  tutti e tre, perché tutti e tre possono avere più righe di quante ne
   *  mostrano. */
  onMore?: () => void
  /** Come si chiama quel posto dove si va, quando non c'è niente di nascosto da
   *  annunciare. */
  moreLabel?: string
}) {
  const shown = events.slice(0, PANEL_MAX)
  const hidden = events.length - shown.length
  return (
    /* `min-w-0`: senza, la cella della griglia non scende sotto la larghezza
       del titolo più lungo — che essendo su una riga sola non va a capo — e la
       pagina prende mezzo schermo di scorrimento laterale sul telefono. */
    /* `flex flex-col`: la griglia tira i tre riquadri alla stessa altezza, e
       così il piede — «altri quattro», «vedi il fine settimana» — si appoggia
       in basso invece di restare attaccato all'ultima riga. I tre piedi
       allineati sono la differenza tra tre riquadri e un cartellone. */
    <div className={`flex min-w-0 flex-col border-t-[3px] pt-3 ${accent ? 'border-vermiglio' : 'border-ink/70'}`}>
      <div className="flex items-start justify-between gap-2 pb-3">
        {/* Titolo e data su due righe, non affiancati: «Fine settimana» e
            «ven 28 – dom 30» nella stessa riga di una colonna stretta si
            pestano i piedi, e a rimetterci è sempre la data. */}
        <div className="min-w-0">
          {/* Il conteggio sta attaccato al titolo, non in un timbro lontano:
              «Oggi · 7» si legge in un colpo solo. */}
          <h2 className="font-display text-[1.7rem] leading-none font-black text-ink">
            {title}
            {events.length > 0 && (
              <span className={accent ? 'text-vermiglio' : 'text-ink-soft'}>
                {' · '}
                {events.length}
                <span className="sr-only">
                  {events.length === 1 ? ' appuntamento' : ' appuntamenti'}
                </span>
              </span>
            )}
          </h2>
          <p className="hand mt-1 text-[1.3rem] leading-tight text-ottanio">{when}</p>
        </div>
      </div>

      {events.length === 0 ? (
        <p className="flex items-center gap-2 py-3.5 text-xs text-ink-faint">
          <CalendarX size={14} className="shrink-0" />
          Niente in programma.
        </p>
      ) : (
        <ul className={wide ? 'mt-1 grid gap-x-8 sm:grid-cols-2' : 'mt-1'}>
          {shown.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                extras={extrasOf(event.id)}
                onSelect={onSelect}
                hideDate={!spansDays}
                weather={weatherDay && <DayWeatherTag event={event} day={weatherDay} />}
              />
            </li>
          ))}
        </ul>
      )}

      {onMore && events.length > 0 && (
        /* `mt-auto` sul contenitore e non sul bottone: sul bottone starebbe
           accanto a un `mt-2.5`, e due margini uguali in Tailwind non si
           decidono per ordine di scrittura — vince quello che sta più in basso
           nel foglio di stile, che non è una cosa da indovinare. */
        <div className="mt-auto pt-2.5">
          <button
            onClick={onMore}
            className={`tap group flex w-full items-center justify-center gap-1.5 border-t border-dashed border-ink/30 py-2.5 text-[0.85rem] font-extrabold transition hover:text-vermiglio ${
              /* Quel che è nascosto si annuncia più forte di un semplice
                 "vedi tutto": è l'unico caso in cui il pannello sta tenendo
                 qualcosa per sé, e chi legge deve accorgersene. */
              hidden > 0 ? 'text-ink' : 'text-ink-soft'
            }`}
          >
            {hidden > 0
              ? hidden === 1
                ? 'Un altro appuntamento'
                : `Altri ${hidden} appuntamenti`
              : moreLabel}
            <ArrowRight size={12} className="transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      )}
    </div>
  )
}

/** "24 agosto" per i pannelli di un giorno solo. */
function dayLabel(d: Date): string {
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })
}

/** "ven 28 – dom 30": nel pannello non c'è spazio per i mesi scritti per
 *  intero, e il giorno della settimana conta più della data. */
function weekendLabel(from: Date, to: Date): string {
  const short = (d: Date) =>
    d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }).replace(/\./g, '')
  return `${short(from)} – ${short(to)}`
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <dd className="font-display text-[1.35rem] leading-none font-black text-vermiglio">{value}</dd>
      <dt className="font-medium">{label}</dt>
    </span>
  )
}
