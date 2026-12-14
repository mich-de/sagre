import { useMemo, useState } from 'react'
import { currentLocale } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Search, X } from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { groupByPlace } from '../lib/places'
import { eventEndExclusive, eventStart } from '../lib/dates'
import { normalizePlace } from '../lib/places'
import { useSearchStats } from '../lib/searchStats'

/** Voci che non sono paesi: il campo luogo a volte finisce col nome del
 *  posto o dell'ente («Hotel Cesare Augusto», «Parrocchia…», «Villa
 *  Fiorentino») e nella tab Paesi farebbero la figura degli intrusi.
 *  Si riconoscono dalle parole da insegna, non da un elenco di comuni:
 *  il cartellone può allargarsi a paesi nuovi senza doverli registrare. */
const NOT_A_TOWN =
  /\b(hotel|albergo|ristorante|pizzeria|bar|cafe|caffe|parrocchia|chiesa|santuario|oratorio|teatro|museo|villa|palazzo|castello|centro|comune|pro loco|associazione|fondazione|campetto|piazza|piazzale|largo|via|corso|lungomare|porto|spiaggia|parco|giardino|chiostro|convento|scuola|liceo|istituto|azienda|agriturismo|cantina|stabilimento|terme|stadio|campo|anfiteatro|auditorium|biblioteca|mercato|fiera)\b/

/** Solo vere frazioni/località abitate. Mai dedurle dai segmenti liberi
 * dell'indirizzo: Zazà, Antico Frantoio, Ibisco, una cattedrale o una sala
 * teatrale sono location/locali, non frazioni. */
const FRAZIONI: Array<[string, string[]]> = [
  ['Casarlano', ['casarlano']],
  ['Priora', ['priora']],
  ['Capo di Sorrento', ['capo di sorrento']],
  ['Colli di Fontanelle', ['colli di fontanelle']],
  ['Mortora', ['mortora']],
  ['Marina di Cassano', ['marina di cassano']],
  ['Alberi', ['alberi']],
  ['Seiano', ['seiano']],
  ['Massaquano', ['massaquano']],
  ['Moiano', ['moiano']],
  ['Arola', ['arola']],
  ['Bonea', ['bonea']],
  ['Fornacelle', ['fornacelle']],
  ['Preazzano', ['preazzano']],
  ['Ticciano', ['ticciano']],
  ['Santa Maria del Castello', ['santa maria del castello']],
  ['San Salvatore', ['san salvatore', 's. salvatore']],
  ['Monte Faito', ['monte faito']],
  ['Pacognano', ['pacognano']],
  ['Montechiaro', ['montechiaro']],
  ['Patierno', ['patierno']],
  ['Sant’Agata sui Due Golfi', ['sant’agata sui due golfi', "sant'agata sui due golfi", 's.agata sui due golfi', 's agata sui due golfi']],
  ['Monticchio', ['monticchio']],
  ['Schiazzano', ['schiazzano']],
  ['Torca', ['torca']],
  ['Marina della Lobra', ['marina della lobra']],
  ['Marina del Cantone', ['marina del cantone']],
  ['Nerano', ['nerano']],
  ['Termini', ['termini']],
  ['Acquara', ['acquara']],
  ['Marciano', ['marciano']],
  ['Montepertuso', ['montepertuso']],
  ['Nocelle', ['nocelle']],
  ['Bomerano', ['bomerano']],
  ['Campora', ['campora']],
  ['Pianillo', ['pianillo']],
  ['San Lazzaro', ['san lazzaro']],
  ['Santa Maria la Manna', ['santa maria la manna']],
  ['Tralia', ['tralia']],
  ['Caprile', ['caprile']],
  ['Aurano', ['aurano']],
  ['Vettica Maggiore', ['vettica maggiore']],
  ['Marina di Praia', ['marina di praia']],
  ['Tovere', ['tovere']],
  ['Pogerola', ['pogerola']],
  ['Pastena', ['pastena']],
  ['Vettica Minore', ['vettica minore']],
  ['Gete', ['gete']],
  ['Torello', ['torello']],
  ['Erchie', ['erchie']],
]

function frazioneOf(location: string): string | null {
  const text = ` ${normalizePlace(location).replace(/[’]/g, "'")} `
  for (const [name, aliases] of FRAZIONI) {
    if (aliases.some((a) => text.includes(` ${normalizePlace(a).replace(/[’]/g, "'")} `) || text.includes(` ${normalizePlace(a).replace(/[’]/g, "'")},`))) return name
  }
  return null
}

/** I paesi del cartellone, uno per riga: quante feste arrivano e qual è la
 *  prossima. Toccare un paese apre il cartellone già filtrato su quel paese
 *  (parametro `luogo`, lo stesso dei filtri della home). */
export function Paesi() {
  const { events, loading, error } = useCalendarEvents()
  const [query, setQuery] = useState('')
  useSearchStats('paesi', query)

  const paesi = useMemo(() => {
    const now = new Date()
    return groupByPlace(events)
      .map((group) => {
        const upcoming = group.events
          .filter((e) => eventEndExclusive(e) > now)
          .sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())
        /* Le frazioni (Casarlano, Seiano, Sant'Agata…): i segmenti del
           luogo prima del comune, tolte le insegne. Servono a cercare e
           a filtrare la frazione, non solo il paese. */
        const counts = new Map<string, { name: string; n: number }>()
        for (const e of upcoming) {
          const frazione = frazioneOf(e.location)
          if (!frazione || normalizePlace(frazione) === group.key) continue
          const key = normalizePlace(frazione)
          const hit = counts.get(key)
          if (hit) hit.n++
          else counts.set(key, { name: frazione, n: 1 })
        }
        const frazioni = [...counts.values()]
          .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'it'))
          .slice(0, 10)
          .map((f) => f.name)
        return { ...group, upcoming, next: upcoming[0] ?? null, frazioni }
      })
      /* Solo paesi veri con feste in arrivo: le voci a zero e i non-paesi
         (luoghi, enti, insegne) qui non servono a nessuno. */
      .filter((g) => g.upcoming.length > 0 && !NOT_A_TOWN.test(normalizePlace(g.name)))
      .sort(
        (a, b) =>
          b.upcoming.length - a.upcoming.length || a.name.localeCompare(b.name, 'it')
      )
  }, [events])

  /* Ricerca su paese, frazioni (Casarlano, Seiano…) e titoli delle feste
     in arrivo: chi cerca «casarlano» o «zeppolata» trova il paese. */
  const filtered = useMemo(() => {
    const q = normalizePlace(query)
    if (!q) return paesi
    return paesi.filter(
      (p) =>
        normalizePlace(p.name).includes(q) ||
        p.frazioni.some((f) => normalizePlace(f).includes(q)) ||
        p.upcoming.some(
          (e) =>
            normalizePlace(e.title).includes(q) ||
            normalizePlace(e.location).includes(q)
        )
    )
  }, [paesi, query])

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Paese per paese</p>
        <h1 className="mt-2 font-display text-[2.6rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.8rem]">
          Dove si fa <span className="italic text-vermiglio">festa</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
          Ogni paese col suo conto: quante feste stanno arrivando e qual è la prossima.
          Tocca un nome e il cartellone si apre già filtrato su quel paese.
        </p>
        <div className="relative mt-6 max-w-xl">
          <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca paese o frazione… es. Casarlano"
            aria-label="Cerca paese o frazione"
            /* 16px pieni: sotto quella misura Safari su iPhone ingrandisce la pagina. */
            className="w-full rounded-[4px] border border-ink/30 bg-paper-hi py-2.5 pr-10 pl-9 text-base text-ink outline-none transition placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:py-2 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Cancella ricerca"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1.5 text-ink-faint hover:text-ink"
            >
              <X size={16} />
            </button>
          )}
        </div>
        {query && !loading && !error && (
          <p className="mt-2 text-sm text-ink-soft" role="status">
            {filtered.length === 1
              ? '1 paese trovato'
              : `${filtered.length} paesi trovati`}
          </p>
        )}
      </section>

      {loading ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse bg-paper-2" />
          ))}
        </div>
      ) : error ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">{error}</p>
      ) : filtered.length === 0 ? (
        <p className="border-t-2 border-ink py-6 text-[0.95rem] text-ink-soft">
          {query ? (
            <>
              Nessun paese per «{query}».{' '}
              <button type="button" onClick={() => setQuery('')} className="font-bold text-vermiglio underline underline-offset-4">
                Mostra tutti
              </button>
            </>
          ) : (
            'Per ora nessun paese ha feste in arrivo sul cartellone.'
          )}
        </p>
      ) : (
        <ul className="border-t-2 border-ink">
          {filtered.map((paese) => (
            <li key={paese.key} className="border-b border-ink/15">
              <Link
                to={`/?luogo=${encodeURIComponent(paese.name)}&vista=list`}
                className="group flex items-center gap-4 py-4 sm:gap-6"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <MapPin size={15} className="shrink-0 translate-y-0.5 text-vermiglio" />
                    <span className="font-display text-[1.45rem] leading-tight font-black text-ink group-hover:underline group-hover:decoration-limone group-hover:decoration-[3px] group-hover:underline-offset-4 sm:text-3xl">
                      {paese.name}
                    </span>
                  </span>
                  {paese.next ? (
                    <span className="mt-1 block text-[0.9rem] leading-relaxed text-ink-soft">
                      Prossima:{' '}
                      <strong className="font-bold text-ink">{paese.next.title}</strong>
                      {' · '}
                      {eventStart(paese.next).toLocaleDateString(currentLocale(), {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      })}
                    </span>
                  ) : (
                    <span className="mt-1 block text-[0.9rem] text-ink-faint">
                      Niente in arrivo per ora.
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-3xl leading-none font-black text-vermiglio tabular-nums">
                    {paese.upcoming.length}
                  </span>
                  <span className="mt-1 block text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">
                    {paese.upcoming.length === 1 ? 'festa in arrivo' : 'feste in arrivo'}
                  </span>
                </span>
                <ArrowRight
                  size={17}
                  className="shrink-0 text-ink-faint transition-transform group-hover:translate-x-1"
                />
              </Link>
              {paese.frazioni.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5 pb-4 pl-6 sm:pl-8">
                  <span className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">
                    Frazioni
                  </span>
                  {paese.frazioni.map((f) => (
                    <Link
                      key={f}
                      to={`/?luogo=${encodeURIComponent(f)}&vista=list`}
                      className={`rounded-full border px-2.5 py-0.5 text-[0.8rem] font-bold transition ${
                        query && normalizePlace(f).includes(normalizePlace(query))
                          ? 'border-vermiglio bg-vermiglio text-paper-hi'
                          : 'border-ink/25 text-ink-soft hover:border-vermiglio hover:text-vermiglio'
                      }`}
                    >
                      {f}
                    </Link>
                  ))}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
