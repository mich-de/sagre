import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { CalendarViewMode, SortKey, TimeRange } from '../lib/filters'
import { eventIdFromParam, eventSlug } from '../lib/eventUrl'
import type { CalendarEvent } from '../lib/googleCalendar'

/* ---------------------------------------------------------------------------
 * I filtri stanno nell'indirizzo, non in uno stato qualunque: così il link si
 * manda a un amico o si mette nei preferiti e riapre la stessa vista, e il
 * tasto indietro del browser torna ai filtri di prima invece di uscire dal
 * sito. L'indirizzo è l'unica verità — lo stato di React non ne tiene copia.
 *
 * Si scrive solo quel che si discosta dai valori normali, altrimenti bastano
 * due clic per avere una barra dell'indirizzo lunga un metro.
 * ------------------------------------------------------------------------- */

const VIEW_KEY = 'sagre.view'

export interface HomeFilters {
  query: string
  categories: string[]
  range: TimeRange
  /** Estremi dell'intervallo su misura, in formato aaaa-mm-gg. */
  from: string
  to: string
  place: string
  sort: SortKey
  view: CalendarViewMode
  /** Solo eventi caricati/controllati automaticamente da AI: per controllo. */
  ai: boolean
  /** Pagina dell'elenco (1 in poi): nell'indirizzo solo quando è > 1. */
  page: number
}

const RANGE_KEYS: TimeRange[] = ['futuri', 'stasera', 'domani-sera', 'weekend', 'settimana', 'intervallo']
const SORT_KEYS: SortKey[] = ['prossimi', 'recenti', 'alfabetico']
const VIEW_KEYS: CalendarViewMode[] = ['grid', 'list', 'map']

function pick<T extends string>(value: string | null, allowed: T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

/** La vista che il browser si ricorda. Sul telefono la griglia è illeggibile,
 *  quindi senza preferenze salvate si parte dall'elenco. */
function preferredView(): CalendarViewMode {
  const saved = localStorage.getItem(VIEW_KEY)
  if (saved === 'grid' || saved === 'list' || saved === 'map') return saved
  return 'list' // Oggi/Domani subito, anche desktop: griglia su richiesta
}

export interface UseHomeFiltersResult {
  filters: HomeFilters
  /** `replace` per quel che cambia a ogni tasto premuto: la ricerca non deve
   *  lasciare trenta tappe nella cronologia. */
  set: (patch: Partial<HomeFilters>, options?: { replace?: boolean }) => void
  clear: () => void
  filtering: boolean
  /** L'evento aperto sta nell'indirizzo: il link porta l'amico dritto alla
   *  sagra, e il tasto indietro chiude la scheda invece di uscire dal sito. */
  eventId: string
  /** `replace` per lo sfogliare da una scheda all'altra: venti sagre lette di
   *  fila non devono lasciare venti tappe da annullare per uscire. */
  openEvent: (
    event: Pick<CalendarEvent, 'id' | 'title' | 'location'>,
    options?: { replace?: boolean; page?: number }
  ) => void
  closeEvent: () => void
}

export function useHomeFilters(): UseHomeFiltersResult {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { slug: routeSlug } = useParams()

  const filters = useMemo<HomeFilters>(
    () => ({
      query: params.get('q') ?? '',
      /* Vecchi link con più categorie: ne resta una sola, la prima,
         coerente con la classificazione singola di ogni evento. */
      categories: (params.get('cat') ?? '').split(',').filter(Boolean).slice(0, 1),
      range: pick(params.get('quando'), RANGE_KEYS, 'futuri'),
      from: params.get('da') ?? '',
      to: params.get('a') ?? '',
      place: params.get('luogo') ?? '',
      sort: pick(params.get('ordine'), SORT_KEYS, 'prossimi'),
      view: pick(params.get('vista'), VIEW_KEYS, preferredView()),
      ai: params.get('ai') === '1',
      page: Number.isInteger(Number(params.get('pagina'))) && Number(params.get('pagina')) > 1
        ? Math.floor(Number(params.get('pagina')))
        : 1,
    }),
    [params]
  )

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, filters.view)
  }, [filters.view])

  const set = useCallback<UseHomeFiltersResult['set']>(
    (patch, options) => {
      const next = new URLSearchParams(params)
      const put = (key: string, value: string, fallback = '') => {
        if (!value || value === fallback) next.delete(key)
        else next.set(key, value)
      }

      if (patch.query !== undefined) put('q', patch.query)
      if (patch.categories !== undefined) put('cat', patch.categories.join(','))
      if (patch.place !== undefined) put('luogo', patch.place)
      if (patch.sort !== undefined) put('ordine', patch.sort, 'prossimi')
      if (patch.view !== undefined) put('vista', patch.view)
      if (patch.ai !== undefined) put('ai', patch.ai ? '1' : '')
      if (patch.range !== undefined) {
        put('quando', patch.range, 'futuri')
        /* Uscendo dall'intervallo su misura le due date non servono più, e
           lasciarle vuol dire ritrovarsele addosso al prossimo giro. */
        if (patch.range !== 'intervallo') {
          next.delete('da')
          next.delete('a')
        }
      }
      /* Scegliere una data *è* scegliere l'intervallo su misura: chiedere due
         gesti per una cosa sola è il modo migliore per non farla capire. */
      if (patch.from !== undefined) {
        put('da', patch.from)
        if (patch.from) next.set('quando', 'intervallo')
      }
      if (patch.to !== undefined) {
        put('a', patch.to)
        if (patch.to) next.set('quando', 'intervallo')
      }
      if (patch.page !== undefined) {
        put('pagina', patch.page > 1 ? String(Math.floor(patch.page)) : '')
      } else if (
        patch.query !== undefined ||
        patch.categories !== undefined ||
        patch.place !== undefined ||
        patch.sort !== undefined ||
        patch.range !== undefined ||
        patch.from !== undefined ||
        patch.to !== undefined ||
        patch.ai !== undefined
      ) {
        /* Cambiare filtro o ordine riparte dalla prima pagina: restare a
           pagina 7 di un elenco che ora ne ha due non vuol dire niente. */
        next.delete('pagina')
      }

      setParams(next, { replace: options?.replace ?? false })
    },
    [params, setParams]
  )

  const clear = useCallback(() => {
    const next = new URLSearchParams()
    /* La vista non è un filtro: azzerare non deve rispedire nella griglia chi
       stava leggendo l'elenco. */
    const view = params.get('vista')
    if (view) next.set('vista', view)
    setParams(next)
  }, [params, setParams])

  /* Aprire una scheda aggiunge una tappa: così il tasto indietro la chiude.
     Chiuderla col pulsante torna indietro di quella tappa invece di
     aggiungerne un'altra, altrimenti per uscire dal sito servirebbero tanti
     "indietro" quante schede si sono aperte. Chi arriva da un link condiviso
     non ha nessuna tappa da annullare: lì si toglie e basta. */
  const legacyEvent = params.get('e') ?? ''
  const eventId = eventIdFromParam(routeSlug ?? legacyEvent)
  const pushed = useRef(false)

  /* Vecchi link #/?e=...: redirect immediato alla forma /evento/<slug>,
     conservando gli altri filtri. Da ora e= non si genera più. */
  useEffect(() => {
    if (!legacyEvent || routeSlug) return
    const next = new URLSearchParams(params)
    next.delete('e')
    const qs = next.toString()
    navigate(`/evento/${legacyEvent}${qs ? `?${qs}` : ''}`, { replace: true })
  }, [legacyEvent, routeSlug, params, navigate])

  useEffect(() => {
    if (!eventId) pushed.current = false
  }, [eventId])

  const openEvent = useCallback<UseHomeFiltersResult['openEvent']>(
    (event, options) => {
      const next = new URLSearchParams(params)
      next.delete('e')
      if (options?.page !== undefined) {
        if (options.page > 1) next.set('pagina', String(Math.floor(options.page)))
        else next.delete('pagina')
      }
      const qs = next.toString()
      const replace = options?.replace ?? false
      navigate(`/evento/${eventSlug(event)}${qs ? `?${qs}` : ''}`, { replace })
      if (!replace) pushed.current = true
    },
    [params, navigate]
  )

  const closeEvent = useCallback(() => {
    if (pushed.current) {
      pushed.current = false
      navigate(-1)
      return
    }
    const next = new URLSearchParams(params)
    next.delete('e')
    const qs = next.toString()
    navigate(`/${qs ? `?${qs}` : ''}`, { replace: true })
  }, [navigate, params])

  const filtering =
    filters.query.trim().length > 0 ||
    filters.categories.length > 0 ||
    filters.range !== 'futuri' ||
    filters.place.length > 0 ||
    filters.sort !== 'prossimi' ||
    filters.ai

  return { filters, set, clear, filtering, eventId, openEvent, closeEvent }
}
