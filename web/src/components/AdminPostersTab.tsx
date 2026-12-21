import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  FileImage,
  ImagePlus,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  adminApi,
  type AdminFile,
  type CommitInfo,
  type SaveEventResponse,
} from '../lib/adminApi'
import {
  normalizeEvent,
  parseEventsCsv,
  type CsvEvent,
} from '../lib/eventsCsv'
import type { CalendarEvent } from '../lib/googleCalendar'
import { CATEGORIES, categorize } from '../lib/categorize'
import { collectPlaces, inPlace, placeOf } from '../lib/places'
import {
  eventEndInclusive,
  eventStart,
  isOngoing,
  isOver,
  isoDay,
  occursOn,
  parseEventDate,
  shortRange,
  startTime,
} from '../lib/dates'
import { addDaysIso } from '../lib/romeTime'
import { posterUrl } from '../lib/dataSource'
import { normalizePosterUrl } from '../lib/postersPure'
import { formatBytes, preparePoster, type PreparedPoster } from '../lib/posterPrep'
import { ExactDayPicker, PlacePicker } from './FilterControls'
import { btnDanger, btnGhost, btnPrimary, Field, inputCls, Modal, Notice } from './AdminUi'
import { PosterImg } from './PosterImg'
import { StandardPoster } from './StandardPoster'

const ADMIN_WALL_PAGE_SIZE = 24

interface AdminPosterWallItem {
  event: CsvEvent
  cal: CalendarEvent
  poster: string | null
  categoryKey: string
  events: CsvEvent[]
  cals: CalendarEvent[]
}

function calendarFromCsv(e: CsvEvent): CalendarEvent {
  const allDay = e.tutto_giorno === 'si' || (Boolean(e.inizio) && !e.inizio.includes('T'))
  let end = e.fine || e.inizio
  if (allDay && /^\d{4}-\d{2}-\d{2}/.test(e.inizio)) {
    const startDay = e.inizio.slice(0, 10)
    const rawEnd = (e.fine || '').slice(0, 10)
    end = /^\d{4}-\d{2}-\d{2}$/.test(rawEnd) && rawEnd > startDay ? rawEnd : addDaysIso(startDay, 1)
  }
  return {
    id: e.id || `${e.titolo}|${e.inizio}`,
    title: e.titolo,
    description: e.descrizione || '',
    location: e.luogo || '',
    start: e.inizio,
    end,
    allDay,
    htmlLink: '',
    photoUrl: e.locandina || null,
    created: e.creato || '',
    updated: e.aggiornato || '',
    autoAi: e.auto_ai || '',
  }
}

function dateLabelOf(cal: CalendarEvent): string {
  const range = shortRange(cal)
  const t = startTime(cal)
  return t ? `${range} · ${t}` : range
}

function buildAdminPosterWall(events: CsvEvent[], now: Date): AdminPosterWallItem[] {
  const rows = events
    .filter((e) => Boolean(e.id || e.titolo || e.inizio))
    .filter((e) => e.inizio.trim() !== '' && !Number.isNaN(parseEventDate(e.inizio).getTime()))
    .map((csv) => {
      const cal = calendarFromCsv(csv)
      const poster = normalizePosterUrl(csv.locandina)
      const categoryKey = categorize(csv.titolo, csv.descrizione).key
      return { csv, cal, poster, categoryKey }
    })
    .filter((row) => !isOver(row.cal, now))
    .sort((a, b) => eventStart(a.cal).getTime() - eventStart(b.cal).getTime())

  const grouped = new Map<string, typeof rows>()
  for (const row of rows) {
    const identity = row.csv.id || `${row.csv.titolo}|${row.csv.inizio}`
    const key = row.poster
      ? `${row.poster.split('?')[0]}|${row.categoryKey}`
      : `standard|${identity}|${row.categoryKey}`
    const list = grouped.get(key)
    if (list) list.push(row)
    else grouped.set(key, [row])
  }

  return [...grouped.values()]
    .map((list) => {
      const sorted = [...list].sort(
        (a, b) => eventStart(a.cal).getTime() - eventStart(b.cal).getTime()
      )
      const first = sorted[0]
      return {
        event: first.csv,
        cal: first.cal,
        poster: first.poster,
        categoryKey: first.categoryKey,
        events: sorted.map((x) => x.csv),
        cals: sorted.map((x) => x.cal),
      }
    })
    .sort((a, b) => {
      const ao = isOngoing(a.cal, now)
      const bo = isOngoing(b.cal, now)
      if (ao !== bo) return ao ? -1 : 1
      if (ao && bo) return eventEndInclusive(a.cal).getTime() - eventEndInclusive(b.cal).getTime()
      return eventStart(a.cal).getTime() - eventStart(b.cal).getTime()
    })
}

export function AdminPostersTab({
  files,
  writable,
  onFiles,
  onNotice,
  onEditEvent,
}: {
  files: AdminFile[]
  writable: boolean
  onFiles: (files: AdminFile[]) => void
  onNotice: (kind: 'ok' | 'error', text: string, commit?: CommitInfo | null) => void
  onEditEvent: (event: CsvEvent) => void
}) {
  const allEvents = useMemo(() => {
    const out: CsvEvent[] = []
    for (const f of files) {
      const parsed = parseEventsCsv(f.content)
      for (const raw of parsed.rows) {
        const norm = normalizeEvent(raw)
        if (norm.id || norm.titolo || norm.inizio) out.push(norm)
      }
    }
    return out
  }, [files])

  const items = useMemo(() => buildAdminPosterWall(allEvents, new Date()), [allEvents])
  const places = useMemo(() => collectPlaces(items.flatMap((it) => it.cals)), [items])

  const [day, setDay] = useState('')
  const [place, setPlace] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<AdminPosterWallItem | null>(null)

  const dayPlaceFiltered = useMemo(() => {
    const dayDate = day ? parseEventDate(day) : null
    return items.filter((item) => {
      if (dayDate && !item.cals.some((c) => occursOn(c, dayDate))) return false
      if (place && !item.cals.some((c) => inPlace(c, place))) return false
      return true
    })
  }, [items, day, place])

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of dayPlaceFiltered) {
      map.set(item.categoryKey, (map.get(item.categoryKey) ?? 0) + 1)
    }
    return map
  }, [dayPlaceFiltered])

  const present = useMemo(
    () => CATEGORIES.filter((c) => counts.has(c.key) || c.key === category),
    [counts, category]
  )

  const shown = useMemo(
    () => (category ? dayPlaceFiltered.filter((it) => it.categoryKey === category) : dayPlaceFiltered),
    [dayPlaceFiltered, category]
  )

  useEffect(() => {
    setPage(1)
  }, [day, place, category])

  const totalPages = Math.max(1, Math.ceil(shown.length / ADMIN_WALL_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = shown.slice((safePage - 1) * ADMIN_WALL_PAGE_SIZE, safePage * ADMIN_WALL_PAGE_SIZE)
  const filtersActive = Boolean(day || place || category)
  const todayIso = isoDay(new Date())

  const resetFilters = () => {
    setDay('')
    setPlace('')
    setCategory(null)
  }

  return (
    <section className="mt-5 space-y-5">
      <div className="border-2 border-ink bg-paper-hi p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-black text-ink">Locandine</h2>
            <p className="text-[0.8rem] font-semibold text-ink-soft">
              {items.length} locandine in corso o in arrivo · {allEvents.length} eventi in archivio
            </p>
          </div>
        </div>
        <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink-soft">
          Solo eventi in corso o futuri. Chi non ha una locandina mostra quella standard YammIT!; puoi modificare
          l&apos;intero post (titolo, date, luogo, testo e locandine) oppure aggiornare al volo la sola locandina.
        </p>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <ExactDayPicker value={day} min={todayIso} onChange={setDay} />
          {places.length > 0 && <PlacePicker value={place} places={places} onChange={setPlace} />}
          {(day || place) && (
            <button
              type="button"
              onClick={() => {
                setDay('')
                setPlace('')
              }}
              className="flex min-h-10 shrink-0 items-center px-2 text-[0.82rem] font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4"
            >
              Azzera data e paese
            </button>
          )}
        </div>

        {(present.length > 1 || category !== null) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategory(null)}
              aria-pressed={category === null}
              className={`border px-2.5 py-1 text-[0.78rem] font-bold transition ${
                category === null
                  ? 'border-ink bg-ink text-white'
                  : 'border-ink/30 bg-paper text-ink-soft hover:border-ink hover:text-ink'
              }`}
            >
              Tutte · {dayPlaceFiltered.length}
            </button>
            {present.map((cat) => {
              const selected = category === cat.key
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(selected ? null : cat.key)}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[0.78rem] font-bold transition ${
                    selected
                      ? 'border-transparent text-white'
                      : 'border-ink/30 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                  style={selected ? { backgroundColor: cat.color } : undefined}
                >
                  {!selected && (
                    <span className="h-2 w-2 rotate-45" style={{ backgroundColor: cat.color }} aria-hidden />
                  )}
                  {cat.label} · {counts.get(cat.key) ?? 0}
                </button>
              )
            })}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-ink/15 pt-2.5 text-[0.8rem]">
          <span className="font-bold text-ink-soft">
            {shown.length} {shown.length === 1 ? 'locandina' : 'locandine'}
          </span>
          {filtersActive && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-extrabold text-vermiglio hover:underline"
            >
              Azzera filtri
            </button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="border border-ink/20 bg-paper-hi p-6 text-center">
          <p className="font-display text-lg font-bold text-ink">
            {filtersActive
              ? 'Nessuna locandina con questi filtri.'
              : 'Nessuna locandina in corso o in arrivo.'}
          </p>
          {filtersActive && (
            <button type="button" onClick={resetFilters} className={`${btnGhost} mt-3`}>
              Azzera filtri
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {paged.map((item) => {
              const placeName = placeOf(item.event.luogo)
              const datesText =
                item.cals.length === 1
                  ? dateLabelOf(item.cal)
                  : item.cals.map((c) => dateLabelOf(c)).join(' · ')
              const ongoing = isOngoing(item.cal)
              const hidden = item.event.visibile !== 'si'
              const cardKey = `${item.event.id}|${item.event.inizio}|${item.categoryKey}|${item.poster ?? 'standard'}`

              return (
                <div key={cardKey} className="flex min-w-0 flex-col">
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    className="group relative aspect-[4/5] w-full overflow-hidden border border-ink/30 bg-paper-hi text-left transition hover:border-ink"
                  >
                    {item.poster ? (
                      <PosterImg
                        src={posterUrl(item.poster)}
                        alt={`Locandina di ${item.event.titolo}`}
                        className="h-full w-full object-contain p-1"
                        fallbackNode={
                          <StandardPoster
                            title={item.event.titolo}
                            dateLabel={dateLabelOf(item.cal)}
                            location={item.event.luogo}
                            className="h-full w-full"
                          />
                        }
                      />
                    ) : (
                      <StandardPoster
                        title={item.event.titolo}
                        dateLabel={dateLabelOf(item.cal)}
                        location={item.event.luogo}
                        className="h-full w-full"
                      />
                    )}
                    <span className="pointer-events-none absolute top-1.5 left-1.5 flex flex-col gap-1">
                      {ongoing && (
                        <span className="border border-ink bg-limone px-1.5 py-0.5 text-[0.6rem] font-black tracking-[0.06em] text-ink uppercase">
                          IN CORSO
                        </span>
                      )}
                      {hidden && (
                        <span className="bg-ink px-1.5 py-0.5 text-[0.6rem] font-black tracking-[0.06em] text-paper-hi uppercase">
                          NASCOSTO
                        </span>
                      )}
                    </span>
                    {item.events.length > 1 && (
                      <span className="pointer-events-none absolute top-1.5 right-1.5 border border-ink/40 bg-paper-hi px-1.5 py-0.5 text-[0.62rem] font-extrabold text-ink">
                        {item.events.length} date
                      </span>
                    )}
                  </button>

                  <p className="mt-1.5 line-clamp-2 text-[0.76rem] leading-tight font-extrabold text-vermiglio">
                    {datesText}
                  </p>
                  {placeName && (
                    <p className="line-clamp-1 text-[0.7rem] font-bold text-ink-soft">{placeName}</p>
                  )}
                  <button
                    type="button"
                    disabled={!writable}
                    onClick={() => onEditEvent(item.event)}
                    className="mt-0.5 line-clamp-2 text-left font-display text-[0.9rem] leading-snug font-bold text-ink hover:text-vermiglio disabled:cursor-default disabled:hover:text-ink"
                    title={writable ? 'Modifica titolo, date, luogo e testo del post' : undefined}
                  >
                    {item.event.titolo}
                  </button>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!writable}
                      onClick={() => onEditEvent(item.event)}
                      className={`${btnPrimary} w-full justify-center px-2`}
                    >
                      <Pencil size={13} aria-hidden />
                      Modifica post
                    </button>
                    <button
                      type="button"
                      disabled={!writable}
                      onClick={() => setEditing(item)}
                      className={`${btnGhost} w-full justify-center px-2`}
                    >
                      {item.poster ? <Upload size={13} aria-hidden /> : <ImagePlus size={13} aria-hidden />}
                      Locandina
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className={btnGhost}
              >
                <ChevronLeft size={15} aria-hidden />
                Precedente
              </button>
              <span className="text-[0.8rem] font-bold text-ink-soft">
                Pagina {safePage} di {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className={btnGhost}
              >
                Successiva
                <ChevronRight size={15} aria-hidden />
              </button>
            </div>
          )}
        </>
      )}

      {editing && (
        <AdminPosterEditorModal
          item={editing}
          writable={writable}
          onClose={() => setEditing(null)}
          onEditFullEvent={(ev) => {
            setEditing(null)
            onEditEvent(ev)
          }}
          onSaved={(nextFiles, text, commit) => {
            onFiles(nextFiles)
            setEditing(null)
            onNotice('ok', text, commit)
          }}
        />
      )}
    </section>
  )
}

function AdminPosterEditorModal({
  item,
  writable,
  onClose,
  onEditFullEvent,
  onSaved,
}: {
  item: AdminPosterWallItem
  writable: boolean
  onClose: () => void
  onEditFullEvent: (event: CsvEvent) => void
  onSaved: (files: AdminFile[], message: string, commit?: CommitInfo | null) => void
}) {
  const [prepared, setPrepared] = useState<PreparedPoster | null>(null)
  const [remove, setRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState(item.event.titolo)
  const fileRef = useRef<HTMLInputElement>(null)

  const event = item.event
  const placeName = placeOf(event.luogo)
  const hasPoster = Boolean(item.poster && !remove)
  const willRemove = Boolean(item.poster && remove && !prepared)
  const titleChanged = title.trim() !== event.titolo
  const posterChanged = Boolean(prepared || willRemove)

  async function handleFile(file: File | null | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const next = await preparePoster(file)
      setPrepared(next)
      setRemove(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Locandina non valida.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handleSave() {
    if (!writable || saving || (!posterChanged && !titleChanged)) return
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('Titolo mancante.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const first = item.events[0]
      const target: CsvEvent = {
        ...first,
        titolo: cleanTitle,
        ...(willRemove ? { locandina: '' } : {}),
      }
      const firstRes = await adminApi<SaveEventResponse>('save-event', {
        event: target,
        original: { id: first.id, inizio: first.inizio },
        ...(prepared ? { poster: prepared.base64 } : {}),
      })

      let latestFiles = firstRes.files
      let latestCommit = firstRes.commit
      const nextPath = willRemove ? '' : firstRes.event.locandina

      for (const other of item.events.slice(1)) {
        if (willRemove) {
          const r = await adminApi<SaveEventResponse>('save-event', {
            event: { ...other, locandina: '' },
            original: { id: other.id, inizio: other.inizio },
          })
          latestFiles = r.files
          latestCommit = r.commit || latestCommit
        } else if (nextPath && other.locandina !== nextPath) {
          const r = await adminApi<SaveEventResponse>('save-event', {
            event: { ...other, locandina: nextPath },
            original: { id: other.id, inizio: other.inizio },
          })
          latestFiles = r.files
          latestCommit = r.commit || latestCommit
        }
      }

      const action = willRemove
        ? 'Locandina rimossa (torna quella standard)'
        : prepared
          ? 'Locandina aggiornata'
          : 'Evento aggiornato'
      const seriesSuffix =
        posterChanged && item.events.length > 1 ? ` Aggiornate ${item.events.length} date della serie.` : ''
      onSaved(latestFiles, `${action}: ${firstRes.event.titolo}.${seriesSuffix}`, latestCommit)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Salvataggio non riuscito.')
      setSaving(false)
    }
  }

  return (
    <Modal
      title={item.poster ? 'Cambia locandina' : 'Carica locandina'}
      onClose={() => !saving && onClose()}
      wide
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <div className="aspect-[4/5] w-28 shrink-0 overflow-hidden border border-ink/25 bg-paper sm:w-32">
            {prepared ? (
              <img src={prepared.dataUrl} alt="Nuova locandina" className="h-full w-full object-contain" />
            ) : hasPoster && item.poster ? (
              <PosterImg
                src={posterUrl(item.poster)}
                alt="Locandina attuale"
                className="h-full w-full object-contain"
                fallbackNode={
                  <StandardPoster
                    title={event.titolo}
                    dateLabel={dateLabelOf(item.cal)}
                    location={event.luogo}
                    className="h-full w-full"
                  />
                }
              />
            ) : (
              <StandardPoster
                title={event.titolo}
                dateLabel={dateLabelOf(item.cal)}
                location={event.luogo}
                className="h-full w-full"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg leading-snug font-black text-ink">{title.trim() || event.titolo}</h3>
            <p className="mt-0.5 text-[0.82rem] font-semibold text-ink-soft">
              {dateLabelOf(item.cal)}
              {placeName ? ` · ${placeName}` : ''}
            </p>
            <p className="mt-2 text-[0.82rem] leading-relaxed text-ink-soft">
              {prepared ? (
                <>
                  Nuova locandina pronta: {prepared.width}×{prepared.height}, {formatBytes(prepared.bytes)}. Verrà
                  caricata al salvataggio.
                </>
              ) : willRemove ? (
                "Rimuovendo la locandina l'evento mostrerà quella standard YammIT!."
              ) : item.poster ? (
                <>
                  Locandina attuale: <code className="break-all text-[0.75rem]">{item.poster}</code>
                </>
              ) : (
                'Nessuna locandina: ora viene mostrata quella standard YammIT! con il logo yammit.app.'
              )}
            </p>
            {item.events.length > 1 && (
              <p className="mt-2 text-[0.78rem] font-bold text-ink">
                La locandina raggruppa {item.events.length} date della stessa serie: la modifica vale per tutte.
              </p>
            )}
          </div>
        </div>

        <Field
          label="Titolo evento"
          hint={
            item.events.length > 1
              ? 'Il titolo cambia solo per questa data; la locandina resta condivisa con la serie.'
              : 'Puoi correggere il titolo anche senza cambiare locandina.'
          }
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={saving}
            className={inputCls}
            placeholder="Nome della sagra o festa"
          />
        </Field>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={busy || saving || !writable}
            onClick={() => fileRef.current?.click()}
            className={btnGhost}
          >
            {busy ? (
              <RefreshCw size={14} className="animate-spin" aria-hidden />
            ) : item.poster && !willRemove ? (
              <Upload size={14} aria-hidden />
            ) : (
              <FileImage size={14} aria-hidden />
            )}
            {busy ? 'Preparo…' : item.poster && !willRemove ? 'Cambia locandina' : 'Carica locandina'}
          </button>

          {item.poster && !willRemove && (
            <button
              type="button"
              disabled={busy || saving || !writable}
              onClick={() => {
                setPrepared(null)
                setRemove(true)
                setError(null)
              }}
              className={btnDanger}
            >
              <Trash2 size={14} aria-hidden />
              Rimuovi
            </button>
          )}

          {willRemove && (
            <button
              type="button"
              disabled={busy || saving || !writable}
              onClick={() => setRemove(false)}
              className={btnGhost}
            >
              <RotateCcw size={14} aria-hidden />
              Ripristina
            </button>
          )}

          <button
            type="button"
            disabled={saving || !writable}
            onClick={() => onEditFullEvent(item.event)}
            className={btnGhost}
          >
            <Pencil size={14} aria-hidden />
            Modifica tutto il post (date, luogo, testo…)
          </button>
        </div>

        {item.events.length > 1 && (
          <div className="border border-ink/15 bg-paper p-2.5">
            <p className="text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
              Modifica singola data della serie
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {item.events.map((ev, idx) => (
                <button
                  key={`${ev.id}|${ev.inizio}`}
                  type="button"
                  disabled={saving || !writable}
                  onClick={() => onEditFullEvent(ev)}
                  className="border border-ink/35 bg-paper-hi px-2.5 py-1 text-[0.74rem] font-bold text-ink hover:border-ink hover:bg-limone/40"
                >
                  <Pencil size={11} className="mr-1 inline" aria-hidden />
                  {dateLabelOf(item.cals[idx])}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <Notice kind="error">{error}</Notice>}

        <div className="flex flex-wrap justify-end gap-2 border-t border-ink/15 pt-3">
          <button type="button" onClick={onClose} disabled={saving} className={btnGhost}>
            Annulla
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || busy || !writable || (!posterChanged && !titleChanged)}
            className={btnPrimary}
          >
            <Save size={15} aria-hidden />
            {saving
              ? 'Salvo…'
              : willRemove
                ? 'Rimuovi locandina'
                : prepared
                  ? 'Salva locandina'
                  : 'Salva modifiche'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
