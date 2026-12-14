import { useEffect, useRef, useState } from 'react'
/* `Map` si chiama come il tipo di JavaScript: rinominata, perché un giorno
   qualcuno scriverà `new Map()` in questo file e non capirà l'errore. */
import { Search, X, LayoutGrid, Rows3, Map as MapIcon, MapPin, ArrowDownWideNarrow, SlidersHorizontal, ChevronDown, Bot } from 'lucide-react'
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
  const { query, categories, range, from, to, place, sort, view, ai } = filters
  const list = view === 'list'
  const todayIso = new Date().toLocaleDateString('en-CA')
  /* La finestra temporale vale dove non c'è già un mese sotto gli occhi: nella
     griglia il mese che si sta guardando *è* la finestra, sulla mappa no. */
  const timed = view !== 'grid'
  const searchRef = useRef<HTMLInputElement | null>(null)
  /* I filtri secondari stanno chiusi finché non servono: in home si cerca e
     si sceglie la vista, il resto è un cassetto. Si apre da solo se si arriva
     con un filtro già attivo (un link condiviso, il «vedi tutto oggi»). */
  const [drawerOpen, setDrawerOpen] = useState(filtering)
  const activeCount =
    categories.length + (place ? 1 : 0) + (range !== 'futuri' ? 1 : 0) + (sort !== 'prossimi' ? 1 : 0) + (ai ? 1 : 0)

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
    <div className="border-y-2 border-ink bg-paper-hi/70 px-3 py-3.5 sm:px-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-full sm:basis-56">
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
            className="w-full rounded-[4px] border border-ink/30 bg-paper-hi py-2.5 pr-9 pl-9 text-base text-ink outline-none transition placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:py-2 sm:text-sm"
          />
          {/* La scorciatoia si vede solo dove c'è una tastiera. */}
          {!query && (
            <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-ink/15 bg-paper-2 px-1.5 py-px text-[0.62rem] font-bold text-ink-faint sm:block">
              /
            </kbd>
          )}
        </div>

        <div className="flex w-full shrink-0 items-center border border-ink/35 bg-paper-hi sm:w-auto">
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

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => setDrawerOpen((open) => !open)}
          aria-expanded={drawerOpen}
          className="tap flex items-center gap-1.5 text-[0.85rem] font-extrabold text-ink underline decoration-limone decoration-[3px] underline-offset-4 hover:text-vermiglio"
        >
          <SlidersHorizontal size={13} className="text-ottanio" aria-hidden />
          Filtri{activeCount > 0 ? ` · ${activeCount} attivi` : ''}
          <ChevronDown
            size={13}
            aria-hidden
            className={`transition-transform ${drawerOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {filtering && (
          <button
            onClick={onClear}
            className="tap flex items-center gap-1 text-[0.85rem] font-extrabold text-vermiglio hover:underline hover:underline-offset-4"
          >
            <X size={11} />
            Azzera
          </button>
        )}
        <span className="ml-auto text-[0.82rem] font-medium text-ink-soft">
          {shown === total ? `${total} appuntamenti` : `${shown} di ${total} appuntamenti`}
          {place && ` · ${place}`}
        </span>
      </div>

      {drawerOpen && (
      <>
      {/* ------------------------------------------------- paese e ordine -- */}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {places.length > 1 && (
          <label className="relative min-w-0 flex-1 basis-[calc(50%-0.25rem)] sm:basis-44">
            <MapPin size={13} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
            <span className="sr-only">Paese</span>
            <select
              value={place}
              onChange={(e) => onChange({ place: e.target.value })}
              className="w-full appearance-none rounded-[4px] border border-ink/30 bg-paper-hi py-2.5 pr-3 pl-9 text-base font-semibold text-ink outline-none transition focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:py-2 sm:text-[0.8rem]"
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
          <label className="relative min-w-0 flex-1 basis-[calc(50%-0.25rem)] sm:basis-44">
            <ArrowDownWideNarrow size={13} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
            <span className="sr-only">Ordine</span>
            <select
              value={sort}
              onChange={(e) => onChange({ sort: e.target.value as SortKey })}
              className="w-full appearance-none rounded-[4px] border border-ink/30 bg-paper-hi py-2.5 pr-3 pl-9 text-base font-semibold text-ink outline-none transition focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:py-2 sm:text-[0.8rem]"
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
                className={`tap-grow tile-chip flex items-center border px-3.5 py-1.5 text-[0.82rem] font-bold transition ${
                  range === r.key
                    ? 'border-vermiglio bg-vermiglio text-white'
                    : 'border-ink/30 bg-paper-hi text-ink-soft hover:border-ink hover:text-ink'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {range === 'intervallo' && (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <DateField label="Dal giorno" value={from} min={todayIso} onChange={(v) => onChange({ from: v })} />
              <DateField label="Al giorno" value={to} onChange={(v) => onChange({ to: v })} min={from || todayIso} />
              {(from || to) && (
                <button
                  onClick={() => onChange({ from: '', to: '' })}
                  className="tap tap-grow flex items-center gap-1 px-2.5 py-1.5 text-[0.82rem] font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4 hover:bg-vermiglio/10"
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
        <button
          type="button"
          onClick={() => onChange({ ai: !ai })}
          aria-pressed={ai}
          title="Mostra solo gli eventi caricati o aggiornati automaticamente da AI, per controllarli"
          className={`tap-grow tile-chip flex items-center gap-1.5 border px-3 py-1.5 text-[0.82rem] font-extrabold transition ${ai ? 'border-ottanio bg-ottanio text-white' : 'border-ottanio/60 bg-limone/25 text-ink hover:border-ottanio'}`}
        >
          <Bot size={14} aria-hidden /> Auto AI
        </button>
        {CATEGORIES.map((c) => {
          const on = categories.includes(c.key)
          return (
            <button
              key={c.key}
              onClick={() => onChange({ categories: toggleCategory(categories, c.key) })}
              aria-pressed={on}
              className={`tap-grow tile-chip flex items-center gap-1.5 border px-3 py-1.5 text-[0.82rem] font-bold transition ${on ? 'border-transparent text-white' : 'border-ink/30 bg-paper-hi text-ink-soft hover:border-ink hover:text-ink'}`}
              style={on ? { backgroundColor: c.color } : undefined}
            >
              <span
                className="h-2 w-2 rotate-45"
                style={{ backgroundColor: on ? 'transparent' : c.color }}
                aria-hidden
              />
              {c.label}
            </button>
          )
        })}

      </div>

      </>
      )}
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
    <label className="min-w-0 flex-1 basis-[calc(50%-0.25rem)] sm:basis-36">
      <span className="eyebrow mb-1 block">{label}</span>
      <input
        type="date"
        value={value}
        min={min || undefined}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[4px] border border-ink/30 bg-paper-hi px-3 py-2.5 text-base text-ink outline-none transition focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:py-2 sm:text-[0.8rem]"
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
      className={`tap tap-grow flex items-center gap-1.5 border-r border-ink/20 flex-1 justify-center px-2 py-2.5 text-[0.82rem] sm:flex-none sm:px-3.5 sm:py-2 font-bold transition last:border-r-0 ${
        active ? 'bg-ink text-paper-hi' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  )
}

export type { CalendarViewMode, TimeRange }
