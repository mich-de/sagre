import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  RefreshCw,
  AlertTriangle,
  ArrowRight,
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
import { SITE_PAYOFF, SITE_SPIRIT, SITE_TITLE, SITE_WHERE } from '../lib/site'
import { EventModal } from '../components/EventModal'
import { FilterBar } from '../components/FilterBar'
import { MonthRail } from '../components/MonthRail'
import { NoResults } from '../components/NoResults'
import { BackToTop } from '../components/BackToTop'
import { PrintMasthead } from '../components/PrintMasthead'
import { downloadIcs, icsFileName, subscriptionUrl, webcalUrl } from '../lib/ics'
import { categorize } from '../lib/categorize'
import { inTimeRange, sortEvents } from '../lib/filters'
import { collectPlaces, inPlace } from '../lib/places'
import { addDays, groupByMonth, isoDay, occursOn } from '../lib/dates'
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

  /* «Altri N appuntamenti»: filtra sul giorno E porta giù all'elenco.
     Solo filtrare, sul telefono, sembrava non fare niente: il pannello Oggi
     resta dov'è e il cartellone filtrato è sotto lo schermo. Si azzerano
     anche ricerca/categorie/paese, o il giorno potrebbe risultare vuoto
     per un filtro dimenticato. */
  const showDay = useCallback(
    (iso: string) => {
      set({ range: 'intervallo', from: iso, to: iso, view: 'list', query: '', categories: [], place: '' })
      window.setTimeout(() => {
        document.getElementById('cartellone')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 80)
    },
    [set]
  )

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
      <section className="no-print relative animate-ink-rise pt-6 pb-4 sm:pt-8">
        <p className="eyebrow ribbon leading-relaxed">Sagre · presepi viventi · tombolate scostumate · concerti</p>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h1 className="font-display text-[2.2rem] leading-[1.02] font-black tracking-tight text-vermiglio uppercase sm:text-6xl">
            Eventi <span className="italic text-vermiglio">&amp;</span> <span className="italic">Sagre</span>
            <span className="mt-1 block font-display text-[1.2rem] leading-tight font-semibold tracking-normal text-ottanio italic normal-case sm:text-2xl">
              in {SITE_WHERE}
            </span>
          </h1>
          <p className="hand pb-1 text-[1.45rem] leading-tight text-ottanio">
            appeso in piazza,
            <br />
            ma si aggiorna da solo
          </p>
        </div>

        {/* Lo spirito, detto una volta sola e senza rubare spazio al
            cartellone: payoff in grassetto, due righe di spiegazione e il
            rimando a Cos'è per chi vuole il resto. Niente pannelli nuovi:
            la home era già stata alleggerita per eccesso di roba. */}
        <p className="payoff-frame mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-ink-soft">
          <strong className="font-display text-[1.05rem] font-extrabold text-ink">
            {SITE_PAYOFF}
          </strong>{' '}
          {SITE_SPIRIT}{' '}
          <Link
            to="/cosa-e"
            className="font-bold whitespace-nowrap text-ink underline decoration-limone decoration-[3px] underline-offset-4 hover:text-vermiglio"
          >
            Perché esiste
          </Link>
        </p>

        {/* Una riga sola per tutto il resto: quanti appuntamenti, il meteo
            nella sua sezione, e l'aggiornamento del cartellone. */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t-2 border-ink/70 pt-3 text-[0.9rem] text-ink-soft">
          <span>
            <strong className="font-display text-[1.15rem] font-black text-vermiglio">
              {loading ? '—' : events.length}
            </strong>{' '}
            appuntamenti in cartellone
            {!loading && today.length > 0 && (
              <>
                {' · '}
                <strong className="font-display text-[1.15rem] font-black text-vermiglio">{today.length}</strong> oggi
              </>
            )}
          </span>
          {/* Sezioni chieste da Michele: tombolate scostumate e presepi
              viventi hanno una categoria loro; questi sono solo gli accessi
              rapidi, il filtro vero sta nel cassetto Filtri. Mostrano anche
              le passate (storico). */}
          {!loading &&
            (
              [
                ['tombolata', 'Tombolate scostumate', '#7A1F5C'],
                ['presepe-vivente', 'Presepi viventi', '#6B4423'],
              ] as const
            ).map(([key, label, color]) => {
              const n = events.filter(
                (e) => categorize(e.title, e.description, extrasOf(e.id).category).key === key
              ).length
              if (n === 0) return null
              const on = categories.includes(key)
              return (
                <button
                  key={key}
                  onClick={() =>
                    on
                      ? set({ categories: categories.filter((c) => c !== key) })
                      : set({ categories: [key], range: 'tutti', view: 'list' })
                  }
                  aria-pressed={on}
                  className={`tap tile-chip inline-flex items-center gap-1.5 border-2 px-3 py-1 font-bold ${
                    on ? 'border-transparent text-white' : 'border-ink/60 text-ink hover:text-vermiglio'
                  }`}
                  style={on ? { backgroundColor: color } : undefined}
                >
                  {label} · {n}
                </button>
              )
            })}
          <Link
            to="/meteo"
            className="group inline-flex items-center gap-1.5 font-bold text-ink underline decoration-limone decoration-[3px] underline-offset-4 hover:text-vermiglio"
          >
            <CloudSun size={16} className="text-ottanio" aria-hidden />
            Il meteo paese per paese
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
          <button
            onClick={() => {
              reload()
              reloadExtras()
            }}
            disabled={loading}
            className="tap ml-auto inline-flex items-center gap-1.5 font-bold text-ink-soft hover:text-vermiglio"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Aggiorna
          </button>
        </div>
      </section>

      {/* --------------------------------------------------------- oggi -- */}
      {/* Un pannello solo. Prima erano tre (Oggi, Domani, Fine settimana) più
          la festa in testa, e la stessa sagra compariva tre volte prima
          dell'elenco: il cartellone vero comincia subito sotto, i filtri
          coprono domani e il fine settimana. Se oggi è vuoto si mostra
          domani, chiamato col suo nome. */}
      {!loading && (today.length > 0 || tomorrow.length > 0) && (
        <section style={{ animationDelay: '60ms' }} className="no-print mb-9 animate-ink-rise">
          {today.length > 0 ? (
            <DayPanel
              title="Oggi"
              when={dayLabel(new Date())}
              events={today}
              extrasOf={extrasOf}
              onSelect={setSelected}
              weatherDay={todayIso}
              accent
              wide
              onMore={() => showDay(todayIso)}
              moreLabel="Vedi tutto oggi"
            />
          ) : (
            <DayPanel
              title="Domani"
              when={dayLabel(addDays(new Date(), 1))}
              events={tomorrow}
              extrasOf={extrasOf}
              onSelect={setSelected}
              weatherDay={tomorrowIso}
              accent
              wide
              onMore={() => showDay(tomorrowIso)}
              moreLabel="Vedi tutto domani"
            />
          )}
        </section>
      )}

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

      <footer className="mt-10 pt-2 pb-2">
        <div className="tile-strip mb-5" aria-hidden />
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
  accent?: boolean
  /** Pannello a tutta larghezza (Oggi): le righe vanno su due colonne dove
   *  c'è spazio, invece di una colonna stretta con titoli parola per parola. */
  wide?: boolean
  /** Porta al cartellone filtrato sullo stesso giorno del pannello. */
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
                hideDate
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
