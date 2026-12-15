import { BrandMark, Wordmark } from '../components/BrandMark'
import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  RefreshCw,
  AlertTriangle,
  ArrowRight,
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
import { AgendaList } from '../components/AgendaList'
import { ChronoSections } from '../components/ChronoSections'
import { chronoCounts } from '../lib/chrono'
import { SegnalaFesta } from '../components/SegnalaFesta'
import { CreatorCredit } from '../components/CreatorCredit'
import { SocialLinks } from '../components/SocialLinks'
import { SITE_PAYOFF, SITE_SPIRIT, SITE_TITLE, SITE_WHERE } from '../lib/site'
import { EventModal } from '../components/EventModal'
import { NotFound } from './NotFound'
import { FilterBar } from '../components/FilterBar'
import { NoResults } from '../components/NoResults'
import { BackToTop } from '../components/BackToTop'
import { PrintMasthead } from '../components/PrintMasthead'
import { downloadIcs, icsFileName, subscriptionUrl, webcalUrl } from '../lib/ics'
import { categorize } from '../lib/categorize'
import { useSearchStats } from '../lib/searchStats'
import { inTimeRange, sortEvents } from '../lib/filters'
import { collectPlaces, inPlace } from '../lib/places'
import { isOver, occursOn } from '../lib/dates'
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
  const { query, categories, range, from, to, place, sort, view, ai } = filters
  useSearchStats('eventi', query)
  const setSelected = useCallback((event: CalendarEvent) => openEvent(event), [openEvent])

  /* Cartellone pubblico: solo eventi in corso o futuri. I passati restano
     nello storico del calendario, fuori da vista, filtri e conteggi. */
  const currentEvents = useMemo(() => events.filter((e) => !isOver(e)), [events])
  const places = useMemo(() => collectPlaces(currentEvents), [currentEvents])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const kept = currentEvents.filter((event) => {
      const extras = extrasOf(event.id)
      if (
        categories.length > 0 &&
        !categories.includes(categorize(event.title, event.description, extras.category).key)
      ) {
        return false
      }
      if (q && !`${event.title} ${event.location} ${event.description} ${Object.values(event.i18n || {}).map((t) => `${t.title} ${t.location} ${t.description}`).join(' ')}`.toLowerCase().includes(q)) {
        return false
      }
      if (ai && !event.autoAi) return false
      if (place && !inPlace(event, place)) return false
      /* La finestra temporale non vale nella griglia: lì il mese che si sta
         guardando è già la finestra. Sulla mappa invece serve, o i pallini
         raccontano anche le sagre di tre anni fa. */
      if (view !== 'grid' && !inTimeRange(event, range, from, to)) return false
      return true
    })
    return view === 'grid' ? kept : sortEvents(kept, sort)
  }, [currentEvents, extrasOf, categories, query, place, range, from, to, sort, view, ai])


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


  /* Vista predefinita: sezioni Oggi/Domani/Weekend/Prossimi, senza
     duplicazioni. Appena l'utente filtra/cerca, si passa all'elenco
     raggruppato per giorno. */
  const isDefaultList =
    view === 'list' && range === 'futuri' && sort === 'prossimi' && !query && categories.length === 0 && !place && !ai
  const counts = useMemo(() => chronoCounts(filtered), [filtered])
  const goSection = useCallback((id: string) => {
    set({ view: 'list', range: 'futuri', sort: 'prossimi', query: '', categories: [], place: '', ai: false })
    window.setTimeout(() => {
      ;(document.getElementById(id) ?? document.getElementById('oggi'))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
  }, [set])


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

  /* Link a un evento che non esiste più (o id sbagliato): 404 chiara invece
     del cartellone muto con l'indirizzo dell'evento rimasto in barra. */
  if (eventId && !loading && !error && events.length > 0 && !selected) {
    return <NotFound kind="event" />
  }

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* Testata che compare solo sulla carta: dice che foglio è, di quando è
          e dove sta l'originale che si aggiorna da solo. */}
      <PrintMasthead filters={filters} shown={filtered.length} total={currentEvents.length} />

      {/* ------------------------------------------------------ manifesto -- */}
      {/* Sul foglio la testata la fa `PrintMasthead`: questa è tutta roba da
          dito e da schermo, e il titolo cubitale due volte sarebbe uno spreco
          di mezza pagina. */}
      <section className="no-print relative animate-ink-rise pt-6 pb-4 sm:pt-8">
        <p className="eyebrow ribbon leading-relaxed">Sagre · presepi viventi · tombolate scostumate · concerti</p>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h1 className="font-display text-[2.2rem] leading-[1.02] tracking-tight text-ink sm:text-6xl">
            <BrandMark className="mr-3 inline-block h-[0.95em] w-auto align-[-0.12em]" />
            Yamm<span className="text-vermiglio">IT!</span>
            <span className="mt-1 block font-display text-[1.2rem] leading-tight font-semibold tracking-normal text-ottanio italic sm:text-2xl">
              sagre ed eventi in {SITE_WHERE}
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

        {/* Firma del creatore nella hero, su richiesta di Michele:
            visibile ma elegante, stessa riga del footer. */}
        <CreatorCredit className="mt-3" />

        {/* Una riga sola per tutto il resto: quanti appuntamenti, il meteo
            nella sua sezione, e l'aggiornamento del cartellone. */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t-2 border-ink/70 pt-3 text-[0.9rem] text-ink-soft">
          <span>
            <strong className="font-display text-[1.15rem] font-black text-vermiglio">
              {loading ? '—' : currentEvents.length}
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
              rapidi, il filtro vero sta nel cassetto Filtri. Solo in corso
              e futuri, come tutto il cartellone. */}
          {!loading &&
            (
              [
                ['tombolata', 'Tombolate scostumate', '#7A1F5C'],
                ['presepe-vivente', 'Presepi viventi', '#6B4423'],
                ['concerti', 'Concerti', '#3E3A8C'],
                ['brunch-natalizi', 'Brunch natalizi', '#8A5A12'],
                ['cenoni-capodanno', 'Cenoni di Capodanno', '#7A4A12'],
                ['sagra', 'Sagre ed eventi culinari', '#B83A1E'],
              ] as const
            ).map(([key, label, color]) => {
              const n = currentEvents.filter(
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
                      : set({ categories: [key], range: 'futuri', view: 'list' })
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

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-vermiglio" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigazione rapida per giorno: la prima cosa che chi arriva vuole
          sapere è cosa c'è oggi, domani e nel weekend. */}
      {!loading && (
        <nav aria-label="Vai a" className="no-print -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {([
            ['oggi', 'Oggi', counts.oggi],
            ['domani', 'Domani', counts.domani],
            ['weekend', 'Weekend', counts.weekend],
            ['prossimi', 'Settimana', counts.settimana],
          ] as const).map(([id, label, n]) => (
            <button key={id} onClick={() => goSection(id)}
              className="tap tile-chip shrink-0 border-2 border-ink/60 bg-paper-hi px-4 py-2 text-[0.95rem] font-extrabold text-ink hover:border-vermiglio hover:text-vermiglio">
              {label} <span className="text-vermiglio">· {n}</span>
            </button>
          ))}
        </nav>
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
                appende: sul foglio esce il cartellone, come nell'elenco. */}
            <div className="ink-box hidden p-3 print:block sm:p-6">
              <AgendaList events={filtered} extrasOf={extrasOf} onSelectEvent={setSelected} flat />
            </div>
          </>
        ) : (
          <div className="ink-box px-3 pb-3 sm:px-6 sm:pb-5">
            <div className="bunting -mx-3 mb-2 sm:-mx-6" aria-hidden />
            {isDefaultList ? (
              <ChronoSections events={filtered} extrasOf={extrasOf} onSelectEvent={setSelected} />
            ) : (
            <AgendaList
              events={filtered}
              extrasOf={extrasOf}
              onSelectEvent={setSelected}
              /* Con un ordine diverso dal cronologico i mesi non fanno più da
                 capitolo: l'elenco resta uno solo, nell'ordine chiesto. */
              flat={sort !== 'prossimi'}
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
        <p className="no-print mt-3 text-[0.85rem] font-bold">
          <a
            href="https://yammit.app/app/yammit-v1.2.apk"
            className="text-ink-soft transition-colors hover:text-vermiglio"
          >
            📲 Scarica l’app Android YammIT! gratuita
          </a>{' '}
          <Link to="/cosa-e" className="text-ink-faint transition-colors hover:text-vermiglio">
            · come si installa
          </Link>
        </p>
        <p className="no-print mt-3 text-[0.85rem] font-bold">
          <Link to="/aggiornamenti" className="text-ink-soft transition-colors hover:text-vermiglio">
            Ultimi aggiornamenti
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
            navIndex > 0 ? () => openEvent(filtered[navIndex - 1], { replace: true }) : null
          }
          onNext={
            navIndex >= 0 && navIndex < filtered.length - 1
              ? () => openEvent(filtered[navIndex + 1], { replace: true })
              : null
          }
          position={navIndex >= 0 ? { index: navIndex, total: filtered.length } : null}
        />
      )}
    </main>
  )
}
