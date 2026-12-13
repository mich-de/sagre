import { useEffect, useRef } from 'react'
/* `Map` si chiama come il tipo di JavaScript: rinominata, perché un giorno
   qualcuno scriverà `new Map()` in questo file e non capirà l'errore. */
import { Search, X, LayoutGrid, Rows3, Map as MapIcon, MapPin, ArrowDownWideNarrow } from 'lucide-react'
import { CATEGORIES } from '../lib/categorize'
import {
  RANGES,
  SORTS,
  toggleCategory,
  type CalendarViewMode,
  type SortKey,
  type TimeRange,
} from '../lib/filters'
import type { HomeFilters } from '../hooks/useHomeFilters'

interface FilterBarProps {
  filters: HomeFilters
  onChange: (patch: Partial<HomeFilters>, options?: { replace?: boolean }) => void
  onClear: () => void
  /** I paesi ricavati dagli eventi, non un elenco scritto a mano. */
  places: string[]
  filtering: boolean
  shown: number
  total: number
}

/** Barra dei filtri: ricerca, paese, finestra temporale, ordine, colori,
 *  griglia o elenco. I filtri valgono per entrambe le viste, così passando
 *  dall'una all'altra non si perde quello che si stava cercando. */
export function FilterBar({ filters, onChange, onClear, places, filtering, shown, total }: FilterBarProps) {
  const { query, categories, range, from, to, place, sort, view } = filters
  const list = view === 'list'
  /* La finestra temporale vale dove non c'è già un mese sotto gli occhi: nella
     griglia il mese che si sta guardando *è* la finestra, sulla mappa no. */
  const timed = view !== 'grid'
  const searchRef = useRef<HTMLInputElement | null>(null)

  /* "/" porta il cursore nella ricerca, come su ogni sito che si sfoglia
     davvero. Non mentre si sta già scrivendo da qualche parte, ovviamente. */
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      e.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="ink-box-sm p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            /* `replace`: un filtro che cambia a ogni tasto premuto non deve
               riempire la cronologia del browser. */
            onChange={(e) => onChange({ query: e.target.value }, { replace: true })}
            placeholder="Cerca una festa o un paese…"
            /* 16px pieni: sotto quella misura Safari su iPhone ingrandisce la
               pagina appena si tocca il campo e non la rimpicciolisce più. */
            className="w-full rounded-full border border-ink/10 bg-paper py-2.5 pr-9 pl-9 text-base text-ink outline-none transition placeholder:text-ink-faint focus:border-ottanio/50 focus:bg-paper-hi focus:ring-4 focus:ring-ottanio/15 sm:py-2 sm:text-sm"
          />
          {/* La scorciatoia si vede solo dove c'è una tastiera. */}
          {!query && (
            <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-ink/15 bg-paper-2 px-1.5 py-px text-[0.62rem] font-bold text-ink-faint sm:block">
              /
            </kbd>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 rounded-full border border-ink/10 bg-paper p-1">
          <ViewButton active={view === 'grid'} onClick={() => onChange({ view: 'grid' })} label="Griglia">
            <LayoutGrid size={13} />
          </ViewButton>
          <ViewButton active={list} onClick={() => onChange({ view: 'list' })} label="Elenco">
            <Rows3 size={13} />
          </ViewButton>
          <ViewButton active={view === 'map'} onClick={() => onChange({ view: 'map' })} label="Mappa">
            <MapIcon size={13} />
          </ViewButton>
        </div>
      </div>

      {/* ------------------------------------------------- paese e ordine -- */}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {places.length > 1 && (
          <label className="relative min-w-0 flex-1 basis-44">
            <MapPin size={13} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
            <span className="sr-only">Paese</span>
            <select
              value={place}
              onChange={(e) => onChange({ place: e.target.value })}
              className="w-full appearance-none rounded-full border border-ink/10 bg-paper py-2.5 pr-3 pl-9 text-base font-semibold text-ink outline-none transition focus:border-ottanio/50 focus:bg-paper-hi focus:ring-4 focus:ring-ottanio/15 sm:py-2 sm:text-[0.8rem]"
            >
              <option value="">Tutti i paesi</option>
              {places.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* L'ordine ha senso solo nell'elenco: la griglia è il calendario, e un
            calendario in ordine alfabetico non è più un calendario. */}
        {list && (
          <label className="relative min-w-0 flex-1 basis-44">
            <ArrowDownWideNarrow size={13} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
            <span className="sr-only">Ordine</span>
            <select
              value={sort}
              onChange={(e) => onChange({ sort: e.target.value as SortKey })}
              className="w-full appearance-none rounded-full border border-ink/10 bg-paper py-2.5 pr-3 pl-9 text-base font-semibold text-ink outline-none transition focus:border-ottanio/50 focus:bg-paper-hi focus:ring-4 focus:ring-ottanio/15 sm:py-2 sm:text-[0.8rem]"
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {timed && (
        <>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {RANGES.map((r) => (
              <button
                key={r.key}
                onClick={() => onChange({ range: r.key })}
                className={`tap-grow flex items-center rounded-full border px-3.5 py-1.5 text-[0.8rem] font-bold transition ${
                  range === r.key
                    ? 'border-ink bg-ink text-white shadow-[0_8px_18px_-10px_rgba(15,40,38,0.7)]'
                    : 'border-ink/15 bg-paper-hi text-ink-soft hover:border-ink/30 hover:text-ink'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {range === 'intervallo' && (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <DateField label="Dal giorno" value={from} onChange={(v) => onChange({ from: v })} />
              <DateField label="Al giorno" value={to} onChange={(v) => onChange({ to: v })} min={from} />
              {(from || to) && (
                <button
                  onClick={() => onChange({ from: '', to: '' })}
                  className="tap tap-grow flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[0.8rem] font-bold text-vermiglio hover:bg-vermiglio/10"
                >
                  <X size={11} />
                  Date
                </button>
              )}
            </div>
          )}
        </>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((c) => {
          const on = categories.includes(c.key)
          return (
            <button
              key={c.key}
              onClick={() => onChange({ categories: toggleCategory(categories, c.key) })}
              aria-pressed={on}
              className={`tap-grow flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.8rem] font-bold transition ${on ? 'border-transparent text-white shadow-[0_8px_18px_-10px_rgba(15,40,38,0.7)]' : 'border-ink/15 bg-paper-hi text-ink-soft hover:border-ink/30 hover:text-ink'}`}
              style={on ? { backgroundColor: c.color } : undefined}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: on ? 'transparent' : c.color }}
                aria-hidden
              />
              {c.label}
            </button>
          )
        })}

        {filtering && (
          <button
            onClick={onClear}
            className="tap tap-grow ml-auto flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[0.8rem] font-bold text-vermiglio hover:bg-vermiglio/10"
          >
            <X size={11} />
            Azzera
          </button>
        )}
      </div>

      <p className="mt-3 text-[0.78rem] text-ink-faint">
        {shown === total ? `${total} appuntamenti in cartellone` : `${shown} di ${total} appuntamenti`}
        {place && ` · ${place}`}
      </p>
    </div>
  )
}

function DateField({
  label,
  value,
  onChange,
  min,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
}) {
  return (
    <label className="min-w-0 flex-1 basis-36">
      <span className="eyebrow mb-1 block">{label}</span>
      <input
        type="date"
        value={value}
        min={min || undefined}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-2xl border border-ink/10 bg-paper px-3 py-2.5 text-base text-ink outline-none transition focus:border-ottanio/50 focus:bg-paper-hi focus:ring-4 focus:ring-ottanio/15 sm:py-2 sm:text-[0.8rem]"
      />
    </label>
  )
}

function ViewButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      title={label}
      /* Il bordo destro lo salta chiunque non sia l'ultimo: con tre pulsanti
         attaccati `first:` lascerebbe una riga doppia in mezzo. */
      className={`tap tap-grow flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.8rem] font-bold transition ${
        active ? 'bg-ink text-white shadow-[0_8px_18px_-10px_rgba(15,40,38,0.7)]' : 'text-ink-soft hover:text-ink'
      }`}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

export type { CalendarViewMode, TimeRange }
