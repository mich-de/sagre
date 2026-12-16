import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
/* `Map` si chiama come il tipo di JavaScript: rinominata, perché un giorno
   qualcuno scriverà `new Map()` in questo file e non capirà l'errore. */
import { Search, X, LayoutGrid, Rows3, Map as MapIcon, MapPin, ArrowDownWideNarrow, SlidersHorizontal, Bot, CalendarDays, Megaphone, ChevronRight, ChevronDown, Check } from 'lucide-react'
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

const isoDay = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toLocaleDateString('en-CA')
}

/** Filtri a portata di pollice (richiesta Michele 16/12): pulsante grande
 *  sempre raggiungibile — sticky su desktop, FAB sopra la bottom-nav su
 *  mobile — chip rapidi in riga scorrevole e pannello che scorre come un
 *  manifesto: bottom-sheet dal basso sul telefono, drawer da destra su
 *  desktop. I filtri si applicano subito; «Mostra N eventi» chiude. */
export function FilterBar({ filters, onChange, onClear, places, filtering, shown, total }: FilterBarProps) {
  const { query, categories, range, from, to, place, sort, view, ai } = filters
  const list = view === 'list'
  const todayIso = isoDay(0)
  const tomorrowIso = isoDay(1)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const dateRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const activeCount =
    categories.length + (place ? 1 : 0) + (range !== 'futuri' ? 1 : 0) + (sort !== 'prossimi' ? 1 : 0) + (ai ? 1 : 0)

  const isToday = range === 'intervallo' && from === todayIso && to === todayIso
  const isTomorrow = range === 'intervallo' && from === tomorrowIso && to === tomorrowIso
  const exactDay = range === 'intervallo' && from && from === to ? from : ''

  /* "/" porta il cursore nella ricerca, come su ogni sito che si sfoglia. */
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

  /* Pannello aperto: Esc chiude, il fondo non scorre, il fuoco va su Chiudi. */
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const quickDay = (day: string, active: boolean) =>
    active
      ? onChange({ range: 'futuri', from: '', to: '' })
      : onChange({ range: 'intervallo', from: day, to: day, view: view === 'grid' ? 'list' : view })

  const pickExactDay = (day: string) =>
    day
      ? onChange({ range: 'intervallo', from: day, to: day, view: view === 'grid' ? 'list' : view })
      : onChange({ range: 'futuri', from: '', to: '' })

  const openDatePicker = () => {
    const el = dateRef.current
    if (!el) return
    try {
      el.showPicker()
    } catch {
      el.focus()
      el.click()
    }
  }

  const filterButton = (extraClass: string) => (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={open}
      className={`group relative flex min-h-11 shrink-0 items-center gap-2 border-2 border-ink bg-vermiglio px-4 text-[0.95rem] font-black text-white shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px hover:shadow-[4px_4px_0_#1b2340] active:translate-x-px active:translate-y-px active:shadow-none ${extraClass}`}
    >
      <SlidersHorizontal size={17} strokeWidth={2.6} aria-hidden className="transition-transform group-hover:rotate-[-8deg]" />
      <span>Filtri</span>
      {activeCount > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-limone px-1 text-[0.78rem] font-black text-ink" aria-label={`${activeCount} attivi`}>
          {activeCount}
        </span>
      )}
    </button>
  )

  return (
    <div className="border-2 border-ink bg-paper-hi/80 px-3 py-3 shadow-[4px_4px_0_rgba(27,35,64,0.14)] sm:px-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-full sm:basis-56">
          <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => onChange({ query: e.target.value }, { replace: true })}
            placeholder="Cerca una festa o un paese…"
            className="min-h-11 w-full rounded-[4px] border border-ink/30 bg-paper-hi py-2.5 pr-9 pl-9 text-base text-ink outline-none transition placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:text-sm"
          />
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

      {/* Riga sempre raggiungibile: su desktop resta attaccata sotto la
          barra di navigazione mentre si scorre il cartellone. */}
      <div className="mt-3 flex items-center gap-2 border-t-2 border-dashed border-ink/20 bg-paper-hi pt-3 md:sticky md:top-[3.25rem] md:z-30 md:-mx-4 md:border-y-2 md:border-ink md:bg-paper md:px-4 md:py-2.5 md:shadow-[0_12px_20px_-16px_rgba(27,35,64,0.65)]">
        <span className="hidden shrink-0 md:block">{filterButton('')}</span>
        {/* Desktop: i chip vanno a capo, nessuno tagliato a metà dal
            conteggio (segnalazione Michele 16/12). Mobile: riga scorrevole
            con sfumatura e freccia a destra, così si capisce che continua. */}
        <div className="relative min-w-0 flex-1">
        <nav aria-label="Scelte rapide" className="no-scrollbar -my-1 flex items-center gap-1.5 overflow-x-auto py-1 pr-9 md:my-0 md:flex-wrap md:overflow-visible md:py-0 md:pr-0">
          <QuickChip active={isToday} onClick={() => quickDay(todayIso, isToday)}>Oggi</QuickChip>
          <QuickChip active={isTomorrow} onClick={() => quickDay(tomorrowIso, isTomorrow)}>Domani</QuickChip>
          <QuickChip
            active={range === 'weekend'}
            onClick={() => onChange({ range: range === 'weekend' ? 'futuri' : 'weekend', view: view === 'grid' ? 'list' : view })}
          >
            Weekend
          </QuickChip>
          <div
            className={`tile-chip flex min-h-11 shrink-0 items-center border-2 transition ${exactDay ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]' : 'border-ink/35 bg-paper-hi text-ink hover:border-vermiglio hover:text-vermiglio'}`}
          >
            <button
              type="button"
              onClick={openDatePicker}
              title="Scegli un giorno preciso"
              className="flex min-h-11 items-center gap-1.5 px-2.5 text-[0.88rem] font-extrabold"
            >
              <CalendarDays size={15} aria-hidden />
              <span>{exactDay ? formatExactDay(exactDay) : 'Data'}</span>
            </button>
            {exactDay && (
              <button
                type="button"
                onClick={() => pickExactDay('')}
                aria-label="Togli il giorno scelto"
                title="Togli il giorno scelto"
                className="flex h-8 w-7 items-center justify-center border-l-2 border-white/30 transition hover:bg-white/15"
              >
                <X size={13} strokeWidth={3} aria-hidden />
              </button>
            )}
            <input
              ref={dateRef}
              type="date"
              aria-label="Giorno preciso"
              value={exactDay}
              min={todayIso}
              onChange={(e) => pickExactDay(e.target.value)}
              className="sr-only"
              tabIndex={-1}
            />
          </div>
          {places.length > 0 && (
            <PlacePicker value={place} places={places} onChange={(value) => onChange({ place: value })} />
          )}
          <span aria-hidden className="mx-0.5 hidden h-6 w-0.5 shrink-0 bg-ink/20 lg:block" />
          {CATEGORIES.slice(0, 6).map((c) => {
            const on = categories.includes(c.key)
            return (
              <QuickChip
                key={c.key}
                active={on}
                color={c.color}
                onClick={() => onChange({ categories: toggleCategory(categories, c.key) })}
              >
                {c.label}
              </QuickChip>
            )
          })}
        </nav>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-paper-hi via-paper-hi/75 to-transparent text-ink/70 md:hidden">
          <ChevronRight size={18} strokeWidth={2.8} />
        </span>
        </div>
        {/* Conteggio fuori dallo scroll, badge suo separato dai chip. */}
        <span className="ml-1 flex shrink-0 flex-col items-center justify-center self-center border-2 border-ink bg-limone px-2.5 py-1.5 leading-none whitespace-nowrap text-ink shadow-[2px_2px_0_#1b2340] md:ml-2 md:min-w-[5.5rem]" aria-live="polite">
          <span className="font-display text-[1.05rem] font-black">{shown === total ? `${total}` : `${shown}/${total}`}</span>
          <span className="mt-1 hidden text-[0.6rem] font-extrabold tracking-[0.08em] uppercase sm:block">appuntamenti</span>
          {place && <span className="mt-1 hidden max-w-28 truncate text-[0.62rem] font-bold xl:block">{place}</span>}
        </span>
      </div>

      {/* FAB mobile: nella fascia riservata sopra la bottom-nav, stessa
          riga del Banditore, così non copre conteggio e link del cartellone. */}
      {createPortal(
        <div className="no-print fixed right-3 bottom-[calc(4.875rem+env(safe-area-inset-bottom))] z-40 md:hidden">
          {filterButton('rounded-full shadow-[3px_3px_0_#1b2340]')}
        </div>,
        document.body,
      )}

      {open && createPortal(
        <div className="no-print fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Filtri">
          <button
            type="button"
            aria-label="Chiudi i filtri"
            onClick={() => setOpen(false)}
            className="drawer-backdrop absolute inset-0 h-full w-full cursor-default bg-ink/55 backdrop-blur-[2px]"
          />
          <div className="filter-panel absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[1.4rem] border-t-[3px] border-ink bg-paper shadow-[0_-18px_44px_rgba(27,35,64,0.45)] md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[min(26rem,92vw)] md:rounded-none md:border-t-0 md:border-l-[3px] md:shadow-[-18px_0_44px_rgba(27,35,64,0.45)]">
            <div aria-hidden className="bunting shrink-0" />
            <div className="flex shrink-0 items-center gap-2.5 px-4 pt-3 pb-2 sm:px-5">
              <span className="flex h-10 w-10 items-center justify-center border-2 border-ink bg-limone text-ink shadow-[2px_2px_0_#1b2340]">
                <Megaphone size={19} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[1.25rem] leading-none font-black text-ink">Filtri</h2>
                <p className="mt-1 text-[0.82rem] font-semibold text-ink-soft" aria-live="polite">
                  {shown === total ? `${total} appuntamenti` : `${shown} di ${total} appuntamenti`}
                  {activeCount > 0 ? ` · ${activeCount} attivi` : ''}
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Chiudi"
                className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-ink bg-paper-hi text-ink shadow-[2px_2px_0_#1b2340] transition hover:bg-limone active:translate-x-px active:translate-y-px active:shadow-none"
              >
                <X size={20} strokeWidth={2.6} aria-hidden />
              </button>
            </div>
            <div aria-hidden className="mx-auto mb-1 h-1.5 w-12 shrink-0 rounded-full bg-ink/25 md:hidden" />

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-5">
              <Section title="Paese">
                {places.length > 1 ? (
                  <PlacePicker
                    value={place}
                    places={places}
                    onChange={(value) => onChange({ place: value })}
                    variant="panel"
                  />
                ) : (
                  <p className="text-sm font-semibold text-ink-soft">Tutti i paesi</p>
                )}
              </Section>

              <Section title="Periodo">
                <div className="flex flex-wrap gap-1.5">
                  <PanelChip active={isToday} onClick={() => quickDay(todayIso, isToday)}>Oggi</PanelChip>
                  <PanelChip active={isTomorrow} onClick={() => quickDay(tomorrowIso, isTomorrow)}>Domani</PanelChip>
                  {RANGES.map((r) => (
                    <PanelChip
                      key={r.key}
                      active={!isToday && !isTomorrow && range === r.key}
                      onClick={() => onChange({ range: r.key, view: view === 'grid' && r.key !== 'futuri' ? 'list' : view })}
                    >
                      {r.label}
                    </PanelChip>
                  ))}
                </div>
                {range === 'intervallo' && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <DateField label="Dal giorno" value={from} min={todayIso} onChange={(v) => onChange({ from: v })} />
                    <DateField label="Al giorno" value={to} onChange={(v) => onChange({ to: v })} min={from || todayIso} />
                    {(from || to) && (
                      <button
                        onClick={() => onChange({ from: '', to: '' })}
                        className="flex min-h-11 items-center gap-1 px-2.5 text-[0.85rem] font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4"
                      >
                        <X size={12} /> Date
                      </button>
                    )}
                  </div>
                )}
              </Section>

              <Section title="Categorie">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChange({ ai: !ai })}
                    aria-pressed={ai}
                    title="Mostra solo gli eventi caricati o aggiornati automaticamente da AI, per controllarli"
                    className={`tile-chip flex min-h-11 items-center gap-1.5 border-2 px-3.5 text-[0.88rem] font-extrabold transition ${ai ? 'border-ottanio bg-ottanio text-white' : 'border-ottanio/60 bg-limone/25 text-ink hover:border-ottanio'}`}
                  >
                    <Bot size={15} aria-hidden /> Auto AI
                  </button>
                  {CATEGORIES.map((c) => {
                    const on = categories.includes(c.key)
                    return (
                      <button
                        key={c.key}
                        onClick={() => onChange({ categories: toggleCategory(categories, c.key) })}
                        aria-pressed={on}
                        className={`tile-chip flex min-h-11 items-center gap-1.5 border-2 px-3.5 text-[0.88rem] font-bold transition ${on ? 'border-ink text-white shadow-[2px_2px_0_#1b2340]' : 'border-ink/30 bg-paper-hi text-ink-soft hover:border-ink hover:text-ink'}`}
                        style={on ? { backgroundColor: c.color } : undefined}
                      >
                        <span className="h-2 w-2 rotate-45" style={{ backgroundColor: on ? '#fff' : c.color }} aria-hidden />
                        {c.label}
                      </button>
                    )
                  })}
                </div>
              </Section>

              <Section title="Ordine">
                <label className="relative block">
                  <ArrowDownWideNarrow size={15} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
                  <span className="sr-only">Ordine</span>
                  <select
                    value={sort}
                    onChange={(e) => onChange({ sort: e.target.value as SortKey })}
                    className="min-h-11 w-full appearance-none rounded-[4px] border-2 border-ink/30 bg-paper-hi py-2.5 pr-3 pl-10 text-base font-semibold text-ink outline-none transition focus:border-ottanio focus:ring-2 focus:ring-limone/60"
                  >
                    {SORTS.map((s) => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </select>
                </label>
              </Section>
            </div>

            <div className="flex shrink-0 items-center gap-2 border-t-2 border-ink bg-paper-hi px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              <button
                type="button"
                onClick={onClear}
                disabled={!filtering && activeCount === 0}
                className="flex min-h-12 items-center gap-1.5 border-2 border-ink bg-paper px-4 text-[0.95rem] font-black text-vermiglio shadow-[2px_2px_0_#1b2340] transition enabled:hover:bg-limone/40 enabled:active:translate-x-px enabled:active:translate-y-px enabled:active:shadow-none disabled:opacity-40 disabled:shadow-none"
              >
                <X size={15} strokeWidth={2.8} aria-hidden /> Azzera
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 border-2 border-ink bg-vermiglio px-4 text-[1rem] font-black text-white shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px active:translate-x-px active:translate-y-px active:shadow-none"
              >
                <CalendarDays size={18} aria-hidden />
                {`Mostra ${shown} eventi`}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b-2 border-dashed border-ink/15 py-4 first:pt-1 last:border-b-0">
      <h3 className="eyebrow mb-2.5">{title}</h3>
      {children}
    </section>
  )
}

function QuickChip({ active, color, onClick, children }: {
  active: boolean
  color?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`tile-chip flex min-h-11 shrink-0 items-center gap-1.5 border-2 px-3 text-[0.88rem] font-extrabold whitespace-nowrap transition active:scale-[0.97] ${active ? 'border-ink text-white shadow-[2px_2px_0_#1b2340]' : 'border-ink/35 bg-paper-hi text-ink hover:border-vermiglio hover:text-vermiglio'}`}
      style={active ? { backgroundColor: color ?? '#d93a2b' } : undefined}
    >
      {color && <span className="h-2 w-2 rotate-45" style={{ backgroundColor: active ? '#fff' : color }} aria-hidden />}
      {children}
    </button>
  )
}

function PanelChip({ active, onClick, children }: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`tile-chip flex min-h-11 items-center border-2 px-3.5 text-[0.88rem] font-bold transition active:scale-[0.97] ${active ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]' : 'border-ink/30 bg-paper-hi text-ink-soft hover:border-ink hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

function DateField({ label, value, onChange, min }: {
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
}) {
  return (
    <label className="min-w-0 flex-1 basis-[calc(50%-0.25rem)]">
      <span className="eyebrow mb-1 block">{label}</span>
      <input
        type="date"
        value={value}
        min={min || undefined}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full rounded-[4px] border-2 border-ink/30 bg-paper-hi px-3 py-2.5 text-base text-ink outline-none transition focus:border-ottanio focus:ring-2 focus:ring-limone/60"
      />
    </label>
  )
}

function ViewButton({ active, onClick, label, children }: {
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
      className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 border-r border-ink/20 px-2 text-[0.82rem] font-bold transition last:border-r-0 sm:flex-none sm:px-3.5 ${
        active ? 'bg-ink text-paper-hi' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  )
}

function formatExactDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return day
  return new Date(y, m - 1, d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '')
}

function PlacePicker({ value, places, onChange, variant = 'quick' }: {
  value: string
  places: string[]
  onChange: (value: string) => void
  variant?: 'quick' | 'panel'
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number } | null>(null)

  const updatePos = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16)
    let left = rect.left
    if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
    const spaceBelow = window.innerHeight - rect.bottom - 8
    const openUp = spaceBelow < 240 && rect.top > spaceBelow
    setPos(
      openUp
        ? { left, bottom: window.innerHeight - rect.top + 6, width }
        : { left, top: rect.bottom + 6, width },
    )
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updatePos()
  }, [open, updatePos])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', updatePos)
    window.addEventListener('scroll', updatePos, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', updatePos)
      window.removeEventListener('scroll', updatePos, true)
    }
  }, [open, updatePos])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const needle = query.trim().toLowerCase()
  const shown = needle ? places.filter((p) => p.toLowerCase().includes(needle)) : places

  const choose = (next: string) => {
    onChange(next)
    setOpen(false)
  }

  const triggerClass = variant === 'panel'
    ? 'flex min-h-11 w-full items-center justify-between gap-2 rounded-[4px] border-2 border-ink/30 bg-paper-hi px-3 py-2.5 text-left text-base font-semibold text-ink outline-none transition hover:border-ink focus:border-ottanio focus:ring-2 focus:ring-limone/60'
    : `tile-chip flex min-h-11 shrink-0 items-center gap-1.5 border-2 px-2.5 text-[0.88rem] font-extrabold transition ${value ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]' : 'border-ink/35 bg-paper-hi text-ink hover:border-vermiglio hover:text-vermiglio'}`

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={variant === 'panel' ? 'Paese' : undefined}
        title="Filtra per paese"
        className={triggerClass}
      >
        {variant === 'panel' ? (
          <>
            <span className="flex min-w-0 items-center gap-2">
              <MapPin size={15} className="shrink-0 text-ink-faint" aria-hidden />
              <span className="truncate">{value || 'Tutti i paesi'}</span>
            </span>
            <ChevronDown size={15} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
          </>
        ) : (
          <>
            <MapPin size={15} aria-hidden />
            <span className="max-w-[9rem] truncate">{value || 'Paese'}</span>
            <ChevronDown size={14} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
          </>
        )}
      </button>

      {open && createPortal(
        <>
          <div
            aria-hidden
            onMouseDown={(e) => { e.preventDefault(); setOpen(false) }}
            className="fixed inset-0 z-[85]"
          />
          <div
            className="fixed z-[90] overflow-hidden border-2 border-ink bg-paper shadow-[4px_4px_0_#1b2340]"
            style={{
              left: pos?.left ?? 8,
              top: pos?.top,
              bottom: pos?.bottom,
              width: pos?.width ?? 280,
              visibility: pos ? 'visible' : 'hidden',
            }}
          >
            <div className="border-b-2 border-ink/15 p-2">
              <div className="relative">
                <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-faint" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cerca un paese…"
                  aria-label="Cerca un paese"
                  className="min-h-10 w-full rounded-[4px] border border-ink/25 bg-paper-hi py-2 pr-3 pl-8 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60"
                />
              </div>
            </div>
            <div role="listbox" aria-label="Paesi" className="max-h-72 overflow-y-auto py-1">
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => choose('')}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-bold transition ${value ? 'text-ink hover:bg-limone/35' : 'bg-vermiglio text-white'}`}
              >
                <span>Tutti i paesi</span>
                {!value && <Check size={15} aria-hidden />}
              </button>
              {shown.map((p) => {
                const active = value === p
                return (
                  <button
                    key={p}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => choose(p)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-bold transition ${active ? 'bg-vermiglio text-white' : 'text-ink hover:bg-limone/35'}`}
                  >
                    <span className="min-w-0 truncate">{p}</span>
                    {active && <Check size={15} className="shrink-0" aria-hidden />}
                  </button>
                )
              })}
              {shown.length === 0 && (
                <p className="px-3 py-4 text-center text-sm font-semibold text-ink-soft">Nessun paese trovato.</p>
              )}
            </div>
          </div>
        </>,
        document.body,
      )}
    </>
  )
}

export type { CalendarViewMode, TimeRange }
