import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, Check, ChevronDown, MapPin, Search, X } from 'lucide-react'
import { PLACE_AREAS, normalizePlace } from '../lib/places'

function formatExactDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return day
  return new Date(y, m - 1, d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '')
}

/** Chip «Data» con selettore nativo nascosto: stesso stile degli altri filtri
 *  rapidi, niente input date grezzo in mezzo alla barra. */
export function ExactDayPicker({ value, min, onChange }: {
  value: string
  min?: string
  onChange: (value: string) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [label, setLabel] = useState(() => (value ? formatExactDay(value) : ''))

  useEffect(() => {
    setLabel(value ? formatExactDay(value) : '')
  }, [value])

  const openPicker = () => {
    const el = inputRef.current
    if (!el) return
    try {
      el.showPicker()
    } catch {
      el.focus()
      el.click()
    }
  }

  return (
    <div
      className={`tile-chip flex min-h-11 shrink-0 items-center border-2 transition ${value ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]' : 'border-ink/35 bg-paper-hi text-ink hover:border-vermiglio hover:text-vermiglio'}`}
    >
      <button
        type="button"
        onClick={openPicker}
        title="Scegli un giorno preciso"
        className="flex min-h-11 items-center gap-1.5 px-2.5 text-[0.88rem] font-extrabold"
      >
        <CalendarDays size={15} aria-hidden />
        <span>{value ? label : 'Data'}</span>
      </button>
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Togli il giorno scelto"
          title="Togli il giorno scelto"
          className="flex h-8 w-7 items-center justify-center border-l-2 border-white/30 transition hover:bg-white/15"
        >
          <X size={13} strokeWidth={3} aria-hidden />
        </button>
      )}
      <input
        ref={inputRef}
        type="date"
        aria-label="Giorno preciso"
        value={value}
        min={min || undefined}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
        tabIndex={-1}
      />
    </div>
  )
}

/** Menu dei paesi su misura: niente select di sistema, ricerca interna e
 *  voce attiva con spunta. Si apre in un portale per non farsi tagliare
 *  dalle righe scorrevoli. */
export function PlacePicker({ value, places, onChange, variant = 'quick' }: {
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
  const areaNames = PLACE_AREAS.map((a) => a.name)
  const areaKeys = new Set(areaNames.map((n) => normalizePlace(n)))
  const shownAreas = needle ? areaNames.filter((a) => a.toLowerCase().includes(needle)) : areaNames
  const individualPlaces = places.filter((p) => !areaKeys.has(normalizePlace(p)))
  const shown = needle ? individualPlaces.filter((p) => p.toLowerCase().includes(needle)) : individualPlaces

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
              {shownAreas.length > 0 && (
                <div className="border-y border-ink/15 bg-paper-hi/70 py-1">
                  <p className="px-3 py-1 text-[0.64rem] font-black tracking-[0.1em] text-vermiglio uppercase">
                    Zone (più paesi)
                  </p>
                  {shownAreas.map((areaName) => {
                    const active = normalizePlace(value) === normalizePlace(areaName)
                    return (
                      <button
                        key={areaName}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => choose(areaName)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-extrabold transition ${active ? 'bg-vermiglio text-white' : 'text-ink hover:bg-limone/40'}`}
                      >
                        <span className="min-w-0 truncate">{areaName}</span>
                        {active && <Check size={15} className="shrink-0" aria-hidden />}
                      </button>
                    )
                  })}
                </div>
              )}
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
              {shown.length === 0 && shownAreas.length === 0 && (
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
