// Ufficio CSV e fonti: modifica gli eventi nei CSV mensili, i file grezzi e
// l'elenco fonti della pagina Fonti. In sviluppo parla col middleware Vite,
// in produzione con la funzione Vercel (commit su GitHub).
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowDownUp,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  Filter,
  ImagePlus,
  KeyRound,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  adminApi,
  type AdminData,
  type AdminFile,
  type AdminSecurityInfo,
  type AdminSession,
  type CommitInfo,
  type DeleteEventResponse,
  type SaveCsvResponse,
  type SaveEventResponse,
  type SaveFontiResponse,
  type TotpGenerated,
} from '../lib/adminApi'
import {
  displayWhen,
  emptyEvent,
  generateEventId,
  monthFileOf,
  normalizeEvent,
  parseEventsCsv,
  rowKey,
  validateEvent,
  type CsvEvent,
} from '../lib/eventsCsv'
import { parseEventDate } from '../lib/dates'
import { addDaysIso, formatEventWhenIt, isoToRomeInput, romeInputToIso } from '../lib/romeTime'
import { formatBytes, preparePoster, type PreparedPoster } from '../lib/posterPrep'
import { btnDanger, btnGhost, btnPrimary, CommitLine, Field, inputCls, Modal, Notice } from '../components/AdminUi'
import { InstagramPostButton } from '../components/InstagramPostModal'
import { AdminPostersTab } from '../components/AdminPostersTab'
import { StandardPoster } from '../components/StandardPoster'
import { invalidateAdminSession } from '../hooks/useAdminSession'
import { posterUrl } from '../lib/dataSource'
import {
  EMPTY_FONTI_CONFIG,
  FONTI_CATEGORIES,
  FONTI_CATEGORY_LABELS,
  FONTI_PLATFORMS,
  platformProfileUrl,
  type FontiAliasConfig,
  type FontiCategory,
  type FontiConfig,
  type FontiPlatform,
  type FontiSourceConfig,
} from '../lib/fontiConfig'

export function AdminCsv() {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [checking, setChecking] = useState(true)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loggingIn, setLoggingIn] = useState(false)

  const [files, setFiles] = useState<AdminFile[]>([])
  const [fonti, setFonti] = useState<FontiConfig>(EMPTY_FONTI_CONFIG)
  const [data, setData] = useState<AdminData | null>(null)
  const [loadingData, setLoadingData] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tab, setTab] = useState<'eventi' | 'locandine' | 'fonti' | 'csv' | 'sicurezza'>('eventi')
  const [globalEditing, setGlobalEditing] = useState<{
    event: CsvEvent
    original: { id: string; inizio: string } | null
  } | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string; commit?: CommitInfo | null } | null>(
    null,
  )
  const [params, setParams] = useSearchParams()
  const focusEventId = params.get('evento') || ''

  useEffect(() => {
    if (focusEventId) setTab('eventi')
  }, [focusEventId])
  const clearFocusEvent = useCallback(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('evento')
        return next
      },
      { replace: true },
    )
  }, [setParams])

  const loadData = useCallback(async () => {
    setLoadingData(true)
    setLoadError(null)
    try {
      const d = await adminApi<AdminData>('data')
      setData(d)
      setFiles(d.files || [])
      setFonti(d.fonti || EMPTY_FONTI_CONFIG)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Impossibile leggere i dati.')
    } finally {
      setLoadingData(false)
    }
  }, [])

  const refreshSession = useCallback(async () => {
    setChecking(true)
    try {
      const s = await adminApi<AdminSession>('session')
      setSession(s)
      if (s.authenticated) await loadData()
    } catch (err) {
      setSession(null)
      setLoginError(err instanceof Error ? err.message : 'Server dell\'ufficio non raggiungibile.')
    } finally {
      setChecking(false)
    }
  }, [loadData])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  async function handleLogin(event: FormEvent) {
    event.preventDefault()
    setLoginError(null)
    setLoggingIn(true)
    try {
      await adminApi<{ ok: true }>('login', { password, code })
      setPassword('')
      setCode('')
      invalidateAdminSession()
      await refreshSession()
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Accesso non riuscito.')
    } finally {
      setLoggingIn(false)
    }
  }

  async function handleLogout() {
    try {
      await adminApi('logout')
    } catch {
      /* cookie scaduto lato server: poco importa */
    }
    invalidateAdminSession()
    setData(null)
    setFiles([])
    setFonti(EMPTY_FONTI_CONFIG)
    setNotice(null)
    await refreshSession()
  }

  const writable = Boolean(session?.writable && data?.writable !== false)

  function showNotice(kind: 'ok' | 'error', text: string, commit?: CommitInfo | null) {
    setNotice({ kind, text, commit })
  }

  return (
    <main data-no-translate className="page-x mx-auto max-w-6xl pt-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:pt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[0.78rem] font-bold text-ink-soft underline decoration-ink/25 underline-offset-2 hover:text-vermiglio"
        >
          <ArrowLeft size={15} aria-hidden />
          Torna al cartellone
        </Link>
      </div>

      <section className="animate-ink-rise">
        <p className="eyebrow">Ufficio del Banditore</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[2.1rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[2.8rem]">
            CSV e <span className="text-vermiglio italic">fonti</span>
          </h1>
          {session?.authenticated && (
            <div className="flex flex-wrap items-center gap-2">
              {data && (
                <span className="border border-ink/20 bg-paper-hi px-2 py-1 text-[0.68rem] font-extrabold tracking-[0.06em] text-ink-soft uppercase">
                  {data.mode === 'local' ? 'Locale' : `GitHub · ${session.repo || 'mich-de/sagre'}@${session.branch || 'main'}`}
                </span>
              )}
              <button type="button" onClick={() => void loadData()} disabled={loadingData} className={btnGhost}>
                <RefreshCw size={14} className={loadingData ? 'animate-spin' : ''} aria-hidden />
                Ricarica
              </button>
              <button type="button" onClick={() => void handleLogout()} className={btnGhost}>
                <LogOut size={14} aria-hidden />
                Esci
              </button>
            </div>
          )}
        </div>
        <p className="mt-3 max-w-2xl text-[0.92rem] leading-relaxed text-ink-soft">
          Modifica gli eventi dei CSV mensili, i file grezzi e i profili che compaiono nella pagina Fonti.
          In produzione ogni salvataggio diventa un commit sul repository; il sito si aggiorna da solo.
        </p>
      </section>

      {checking ? (
        <div className="ink-box mt-8 p-6 text-sm font-semibold text-ink-soft">Controllo sessione…</div>
      ) : !session?.authenticated ? (
        <div className="ink-box mt-8 max-w-md p-6">
          <p className="eyebrow">Accesso</p>
          <h2 className="mt-2 font-display text-2xl font-black text-ink">Ufficio CSV</h2>
          <p className="mt-2 mb-4 text-sm leading-relaxed text-ink-soft">
            {session?.totpRequired ? (
              <>Inserisci la password dell&apos;ufficio e il codice a 6 cifre dell&apos;app authenticator.</>
            ) : (
              <>
                Inserisci la password dell&apos;ufficio. In sviluppo locale la password predefinita è{' '}
                <code>admin</code>.
              </>
            )}
          </p>
          {session?.totpError && (
            <div className="mb-4">
              <Notice kind="warn">{session.totpError}</Notice>
            </div>
          )}
          {session && !session.configured && (
            <div className="mb-4">
              <Notice kind="warn">
                {session.error || 'ADMIN_PASSWORD non configurato sul server.'}
              </Notice>
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-3">
            <input type="text" autoComplete="username" value="admin" readOnly hidden />
            <Field label="Password">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
            </Field>
            {session?.totpRequired && (
              <Field
                label="Codice 2FA"
                hint="Sei cifre dall'app authenticator (Google Authenticator, Aegis, 1Password…)."
              >
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputCls} font-mono text-lg tracking-[0.3em]`}
                />
              </Field>
            )}
            {loginError && <Notice kind="error">{loginError}</Notice>}
            <button type="submit" disabled={loggingIn} className={`${btnPrimary} w-full`}>
              <LogIn size={15} aria-hidden />
              {loggingIn ? 'Accesso…' : 'Entra'}
            </button>
          </form>
        </div>
      ) : null}

      {session?.authenticated && data && (
        <>
          {!writable && (
            <div className="mt-6">
              <Notice kind="warn">
                {session.readOnlyReason || 'Archivio in sola lettura: manca il token GitHub sul server.'} Puoi
                consultare i dati ma non salvarli.
              </Notice>
            </div>
          )}

          <div className="mt-6 flex items-center gap-1 overflow-x-auto border-b-2 border-ink">
            {(
              [
                ['eventi', 'Eventi', FileSpreadsheet],
                ['locandine', 'Locandine', FileImage],
                ['fonti', 'Fonti', Pencil],
                ['csv', 'CSV grezzo', Copy],
                ['sicurezza', 'Sicurezza', ShieldCheck],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key)
                  setNotice(null)
                }}
                aria-current={tab === key ? 'page' : undefined}
                className={`-mb-[2px] inline-flex min-h-11 shrink-0 items-center gap-1.5 border-2 px-3 py-2 text-[0.78rem] font-extrabold tracking-[0.02em] transition sm:px-4 sm:text-[0.85rem] ${
                  tab === key
                    ? 'border-ink border-b-paper bg-paper text-vermiglio'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                <Icon size={15} strokeWidth={2.4} aria-hidden />
                {label}
              </button>
            ))}
          </div>

          {loadError && (
            <div className="mt-4">
              <Notice kind="error">
                {loadError}{' '}
                <button type="button" onClick={() => void loadData()} className="font-bold underline">
                  Riprova
                </button>
              </Notice>
            </div>
          )}

          {notice && (
            <div className="mt-4">
              <Notice kind={notice.kind === 'ok' ? 'ok' : 'error'}>
                <p className="font-semibold">{notice.text}</p>
                <CommitLine commit={notice.commit || null} />
              </Notice>
            </div>
          )}

          {tab === 'eventi' && (
            <EventsTab
              files={files}
              writable={writable}
              focusId={focusEventId}
              onFocusHandled={clearFocusEvent}
              onFiles={(next) => setFiles(next)}
              onNotice={showNotice}
            />
          )}
          {tab === 'locandine' && (
            <AdminPostersTab
              files={files}
              writable={writable}
              onFiles={(next) => setFiles(next)}
              onNotice={showNotice}
              onEditEvent={(ev) =>
                setGlobalEditing({
                  event: { ...ev },
                  original: { id: ev.id, inizio: ev.inizio },
                })
              }
            />
          )}
          {tab === 'fonti' && (
            <FontiTab
              fonti={fonti}
              writable={writable}
              onSaved={(next) => setFonti(next)}
              onNotice={showNotice}
            />
          )}
          {tab === 'csv' && (
            <RawCsvTab
              files={files}
              writable={writable}
              onFiles={(next) => setFiles(next)}
              onNotice={showNotice}
            />
          )}
          {tab === 'sicurezza' && (
            <SecurityTab
              session={session}
              onTotpChange={(active) =>
                setSession((s) => (s ? { ...s, totpRequired: active, totpConfigured: active } : s))
              }
            />
          )}
          {globalEditing && (
            <EventEditorModal
              initial={globalEditing.event}
              original={globalEditing.original}
              onClose={() => setGlobalEditing(null)}
              onSaved={(res, wasEdit) => {
                setFiles(res.files)
                setGlobalEditing(null)
                showNotice(
                  'ok',
                  `${wasEdit ? 'Evento aggiornato' : 'Evento creato'}: ${res.event.titolo} (${monthFileOf(res.event.inizio) || 'file mensile'})${res.poster ? ' · locandina caricata' : ''}.`,
                  res.commit,
                )
              }}
            />
          )}
        </>
      )}
    </main>
  )
}

/* ------------------------------- Eventi ------------------------------- */

interface EventRowWithFile {
  event: CsvEvent
  file: string
}

type EventSort = 'data-asc' | 'data-desc'
type DateFilter = 'oggi' | 'domani' | 'weekend' | '7giorni' | 'tutti' | 'data'

function romeDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
function shiftDay(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
function eventDayRange(event: CsvEvent): { from: string; to: string } | null {
  if (!event.inizio) return null
  const allDay = event.tutto_giorno === 'si' || !event.inizio.includes('T')
  const from = allDay ? event.inizio.slice(0, 10) : romeDay(new Date(event.inizio))
  let to = from
  if (event.fine) {
    if (allDay || !event.fine.includes('T')) to = shiftDay(event.fine.slice(0, 10), -1)
    else to = romeDay(new Date(event.fine))
    if (to < from) to = from
  }
  return { from, to }
}
function dateFilterRange(filter: DateFilter, singleDay: string): { from: string; to: string } | null {
  const today = romeDay(new Date())
  if (filter === 'tutti') return null
  if (filter === 'oggi') return { from: today, to: today }
  if (filter === 'domani') { const d = shiftDay(today, 1); return { from: d, to: d } }
  if (filter === '7giorni') return { from: today, to: shiftDay(today, 6) }
  if (filter === 'data') return singleDay ? { from: singleDay, to: singleDay } : null
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay() // 0 dom, 6 sab
  const sat = dow === 6 ? today : dow === 0 ? shiftDay(today, -1) : shiftDay(today, 6 - dow)
  return { from: sat, to: shiftDay(sat, 1) }
}
function matchesDateFilter(event: CsvEvent, filter: DateFilter, singleDay: string): boolean {
  const range = dateFilterRange(filter, singleDay)
  if (!range) return true
  const ev = eventDayRange(event)
  if (!ev) return false
  return ev.from <= range.to && ev.to >= range.from
}

function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  if (!year || !month) return monthKey
  const label = new Date(year, month - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function eventDateTime(event: CsvEvent): number {
  const raw = (event.inizio || '').trim()
  if (!raw) return Number.POSITIVE_INFINITY
  const parsed = parseEventDate(raw).getTime()
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed
}

function EventsTab({
  files,
  writable,
  focusId,
  onFocusHandled,
  onFiles,
  onNotice,
}: {
  files: AdminFile[]
  writable: boolean
  focusId?: string
  onFocusHandled?: () => void
  onFiles: (files: AdminFile[]) => void
  onNotice: (kind: 'ok' | 'error', text: string, commit?: CommitInfo | null) => void
}) {
  const [query, setQuery] = useState('')
  const [month, setMonth] = useState('all')
  const [visibility, setVisibility] = useState<'all' | 'visibili' | 'nascosti'>('all')
  const [sort, setSort] = useState<EventSort>('data-asc')
  const [dateFilter, setDateFilter] = useState<DateFilter>('oggi')
  const [singleDay, setSingleDay] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<{ event: CsvEvent; original: { id: string; inizio: string } | null } | null>(
    null,
  )
  const [deleting, setDeleting] = useState<CsvEvent | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const allRows = useMemo<EventRowWithFile[]>(() => {
    const out: EventRowWithFile[] = []
    for (const f of files) {
      const parsed = parseEventsCsv(f.content)
      for (const raw of parsed.rows) out.push({ event: normalizeEvent(raw), file: f.name })
    }
    const dir = sort === 'data-desc' ? -1 : 1
    out.sort((a, b) => {
      const ta = eventDateTime(a.event)
      const tb = eventDateTime(b.event)
      if (ta !== tb) {
        if (ta === Number.POSITIVE_INFINITY) return 1
        if (tb === Number.POSITIVE_INFINITY) return -1
        return (ta - tb) * dir
      }
      return (
        (a.event.titolo || '').localeCompare(b.event.titolo || '', 'it') ||
        (a.event.id || '').localeCompare(b.event.id || '')
      )
    })
    return out
  }, [files, sort])

  const months = useMemo(() => {
    const set = new Set<string>()
    for (const f of files) {
      const m = f.name.match(/^eventi-(\d{4})-(\d{2})\.csv$/)
      if (m) set.add(`${m[1]}-${m[2]}`)
    }
    return [...set].sort().reverse()
  }, [files])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allRows.filter(({ event }) => {
      if (!matchesDateFilter(event, dateFilter, singleDay)) return false
      if (month !== 'all' && !(event.inizio || '').startsWith(month)) return false
      const isVisible = event.visibile === 'si'
      if (visibility === 'visibili' && !isVisible) return false
      if (visibility === 'nascosti' && isVisible) return false
      if (!q) return true
      return [event.titolo, event.luogo, event.descrizione, event.id]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [allRows, query, month, visibility, dateFilter, singleDay])

  useEffect(() => {
    setPage(1)
  }, [query, month, visibility, sort, dateFilter, singleDay])

  /* Link «Modifica post» dalle pagine pubbliche: ?evento=<id> apre subito
     la scheda nell'editor, poi toglie il parametro dall'indirizzo. */
  useEffect(() => {
    if (!focusId || files.length === 0) return
    const row = allRows.find(({ event }) => event.id === focusId)
    if (!row) {
      onNotice('error', `Evento non trovato: ${focusId}.`)
      onFocusHandled?.()
      return
    }
    if (!writable) {
      onNotice('error', 'Archivio in sola lettura: non puoi modificare l\'evento.')
      onFocusHandled?.()
      return
    }
    setEditing({ event: { ...row.event }, original: { id: row.event.id, inizio: row.event.inizio } })
    onFocusHandled?.()
  }, [focusId, files, allRows, writable, onNotice, onFocusHandled])

  const filtersActive = query.trim() !== '' || month !== 'all' || visibility !== 'all' || dateFilter !== 'tutti'
  const resetFilters = () => {
    setQuery('')
    setMonth('all')
    setVisibility('all')
    setDateFilter('tutti')
    setSingleDay('')
  }
  const dateChips: { key: DateFilter; label: string }[] = [
    { key: 'oggi', label: 'Oggi' },
    { key: 'domani', label: 'Domani' },
    { key: 'weekend', label: 'Weekend' },
    { key: '7giorni', label: 'Prossimi 7 giorni' },
    { key: 'tutti', label: 'Tutti' },
  ]
  const chipCount = (key: DateFilter) => allRows.filter(({ event }) => matchesDateFilter(event, key, singleDay)).length

  const pageSize = 20
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages)
  const visibleRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  async function handleDelete() {
    if (!deleting) return
    setBusy(true)
    setDeleteError(null)
    try {
      const res = await adminApi<DeleteEventResponse>('delete-event', {
        id: deleting.id,
        inizio: deleting.inizio,
      })
      onFiles(res.files)
      setDeleting(null)
      onNotice('ok', `Evento eliminato: ${deleting.titolo || deleting.id}.`, res.commit)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Eliminazione non riuscita.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mt-5">
      <div className="ink-box p-3 sm:p-4">
        <label className="relative block">
          <span className="sr-only">Cerca evento</span>
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca titolo, luogo, descrizione, ID…"
            className={`${inputCls} pr-9 pl-9`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Cancella ricerca"
              className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-ink-soft hover:text-vermiglio"
            >
              ×
            </button>
          )}
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtro per data">
          {dateChips.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={dateFilter === key}
              onClick={() => setDateFilter(key)}
              className={`min-h-10 border px-3 py-1.5 text-[0.8rem] font-extrabold ${
                dateFilter === key
                  ? 'border-ink bg-ink text-paper'
                  : 'border-ink/25 bg-paper text-ink hover:border-ink'
              }`}
            >
              {label} <span className="opacity-70">{chipCount(key)}</span>
            </button>
          ))}
          <label className="inline-flex min-h-10 items-center gap-1.5 border border-ink/25 bg-paper px-2 py-1 text-[0.8rem] font-bold text-ink">
            <span className="sr-only">Data precisa</span>
            <input
              type="date"
              value={singleDay}
              onChange={(e) => { setSingleDay(e.target.value); if (e.target.value) setDateFilter('data') }}
              className="bg-transparent font-bold outline-none"
              aria-label="Scegli una data precisa"
            />
          </label>
          {dateFilter === 'data' && singleDay && (
            <span className="text-[0.78rem] font-bold text-ink-soft">{chipCount('data')} eventi il {singleDay}</span>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)_auto] sm:items-end">
          <label className="block min-w-0">
            <span className="mb-1 block text-[0.62rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
              Mese
            </span>
            <select value={month} onChange={(e) => setMonth(e.target.value)} className={inputCls}>
              <option value="all">Tutti i mesi</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[0.62rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
              Visibilità
            </span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'all' | 'visibili' | 'nascosti')}
              className={inputCls}
            >
              <option value="all">Tutti</option>
              <option value="visibili">Visibili</option>
              <option value="nascosti">Nascosti</option>
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 flex items-center gap-1 text-[0.62rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
              <ArrowDownUp size={11} aria-hidden />
              Ordina per data
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as EventSort)}
              className={inputCls}
            >
              <option value="data-asc">Data crescente (prima i più vecchi)</option>
              <option value="data-desc">Data decrescente (prima i più recenti)</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!writable}
            onClick={() => setEditing({ event: emptyEvent(), original: null })}
            className={`${btnPrimary} col-span-2 sm:col-span-1`}
          >
            <Plus size={16} aria-hidden />
            Nuovo evento
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-ink/10 pt-2.5 text-[0.76rem] font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <Filter size={13} aria-hidden />
            {filtered.length} {filtered.length === 1 ? 'evento' : 'eventi'} su {allRows.length}
          </span>
          <span>
            {sort === 'data-asc' ? 'Dalla data più vecchia' : 'Dalla data più recente'}
          </span>
          {months.length > 0 && <span>File mensili: {months.length}</span>}
          {filtersActive && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto font-extrabold text-vermiglio underline decoration-limone decoration-2 underline-offset-4"
            >
              Azzera filtri
            </button>
          )}
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="ink-box mt-4 p-6 text-center">
          <p className="font-display text-xl font-black text-ink">Nessun evento trovato</p>
          <p className="mt-1 text-sm text-ink-soft">
            {filtersActive ? 'Cambia ricerca o filtri, oppure crea un nuovo evento.' : 'Crea il primo evento del cartellone.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {filtersActive && (
              <button type="button" onClick={resetFilters} className={btnGhost}>
                Azzera filtri
              </button>
            )}
            <button
              type="button"
              disabled={!writable}
              onClick={() => setEditing({ event: emptyEvent(), original: null })}
              className={btnPrimary}
            >
              <Plus size={15} aria-hidden />
              Nuovo evento
            </button>
          </div>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {visibleRows.map(({ event, file }) => {
            const key = rowKey(event)
            const isVisible = event.visibile === 'si'
            const dateParts = (event.inizio || '').slice(0, 10).split('-')
            const badge =
              dateParts.length === 3 && /^\d{4}$/.test(dateParts[0]) && /^\d{2}$/.test(dateParts[1]) && /^\d{2}$/.test(dateParts[2])
                ? {
                    day: dateParts[2],
                    month: new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, 1)
                      .toLocaleDateString('it-IT', { month: 'short' })
                      .replace('.', ''),
                    year: dateParts[0],
                  }
                : null
            return (
              <li
                key={key}
                className="ink-box-sm flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-3.5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {badge && (
                    <div
                      className="flex w-12 shrink-0 flex-col items-center border-r border-ink/10 pr-2 text-center"
                      aria-hidden
                    >
                      <span className="font-display text-[1.45rem] leading-none font-black text-ink">{badge.day}</span>
                      <span className="mt-0.5 text-[0.6rem] font-extrabold tracking-[0.1em] text-vermiglio uppercase">
                        {badge.month}
                      </span>
                      <span className="text-[0.6rem] font-bold text-ink-faint">{badge.year}</span>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block border px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-[0.08em] uppercase ${
                          isVisible
                            ? 'border-ottanio/40 bg-ottanio/10 text-ottanio'
                            : 'border-ink/25 bg-paper text-ink-faint'
                        }`}
                      >
                        {isVisible ? 'Visibile' : 'Nascosto'}
                      </span>
                      <span className="text-[0.7rem] font-bold text-ink-faint">{file.replace(/^eventi-|\.csv$/g, '')}</span>
                      {(event.locandine_extra || '').split('|').filter(Boolean).length > 0 && (
                        <span className="inline-block border border-limone bg-limone/20 px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-[0.08em] text-ink uppercase">
                          {1 + (event.locandine_extra || '').split('|').filter(Boolean).length} locandine
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!writable}
                      onClick={() =>
                        setEditing({ event: { ...event }, original: { id: event.id, inizio: event.inizio } })
                      }
                      className="mt-1 block text-left font-display text-[1.12rem] leading-tight font-black text-ink hover:text-vermiglio disabled:cursor-default disabled:hover:text-ink"
                      title={writable ? 'Modifica evento' : undefined}
                    >
                      {event.titolo || '(senza titolo)'}
                    </button>
                    <p className="mt-0.5 text-[0.8rem] font-semibold text-ink-soft">
                      {displayWhen(event.inizio)}
                      {event.luogo ? ` · ${event.luogo}` : ''}
                    </p>
                    {event.descrizione && (
                      <p className="mt-1 line-clamp-2 text-[0.8rem] leading-snug text-ink-soft">{event.descrizione}</p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <InstagramPostButton
                    event={event}
                    variant="admin"
                    onEditEvent={
                      writable
                        ? () => setEditing({ event: { ...event }, original: { id: event.id, inizio: event.inizio } })
                        : undefined
                    }
                  />
                  <button
                    type="button"
                    disabled={!writable}
                    onClick={() => setEditing({ event: { ...event }, original: { id: event.id, inizio: event.inizio } })}
                    className={btnGhost}
                    aria-label={`Modifica ${event.titolo}`}
                  >
                    <Pencil size={14} aria-hidden />
                    Modifica
                  </button>
                  <button
                    type="button"
                    disabled={!writable}
                    onClick={() =>
                      setEditing({
                        event: {
                          ...event,
                          id: '',
                          creato: '',
                          aggiornato: '',
                          titolo: event.titolo ? `${event.titolo} (copia)` : '',
                        },
                        original: null,
                      })
                    }
                    className={btnGhost}
                    aria-label={`Duplica ${event.titolo}`}
                  >
                    <Copy size={14} aria-hidden />
                    Duplica
                  </button>
                  <button
                    type="button"
                    disabled={!writable}
                    onClick={() => {
                      setDeleteError(null)
                      setDeleting(event)
                    }}
                    className={btnDanger}
                    aria-label={`Elimina ${event.titolo}`}
                  >
                    <Trash2 size={14} aria-hidden />
                    Elimina
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className={btnGhost}
          >
            <ChevronLeft size={15} aria-hidden />
            Precedente
          </button>
          <span className="text-[0.8rem] font-bold text-ink-soft">
            Pagina {currentPage} di {pages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            disabled={currentPage >= pages}
            className={btnGhost}
          >
            Successiva
            <ChevronRight size={15} aria-hidden />
          </button>
        </div>
      )}

      {editing && (
        <EventEditorModal
          initial={editing.event}
          original={editing.original}
          onClose={() => setEditing(null)}
          onSaved={(res, wasEdit) => {
            onFiles(res.files)
            setEditing(null)
            onNotice(
              'ok',
              `${wasEdit ? 'Evento aggiornato' : 'Evento creato'}: ${res.event.titolo} (${monthFileOf(res.event.inizio) || 'file mensile'})${res.poster ? ' · locandina caricata' : ''}.`,
              res.commit,
            )
          }}
        />
      )}

      {deleting && (
        <Modal title="Eliminare l'evento?" onClose={() => !busy && setDeleting(null)}>
          <p className="text-sm leading-relaxed text-ink-soft">
            Stai per togliere dal CSV <strong className="text-ink">{deleting.titolo || deleting.id}</strong> (
            {displayWhen(deleting.inizio)}). In produzione la modifica diventa un commit: per annullarla servirà un
            nuovo commit.
          </p>
          {deleteError && (
            <div className="mt-3">
              <Notice kind="error">{deleteError}</Notice>
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setDeleting(null)} disabled={busy} className={btnGhost}>
              Annulla
            </button>
            <button type="button" onClick={() => void handleDelete()} disabled={busy} className={btnDanger}>
              <Trash2 size={15} aria-hidden />
              {busy ? 'Elimino…' : 'Elimina evento'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}

function EventEditorModal({
  initial,
  original,
  onClose,
  onSaved,
}: {
  initial: CsvEvent
  original: { id: string; inizio: string } | null
  onClose: () => void
  onSaved: (res: SaveEventResponse, wasEdit: boolean) => void
}) {
  const [row, setRow] = useState<CsvEvent>(initial)
  const [errors, setErrors] = useState<string[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const isEdit = Boolean(original)

  const initialStart = isoToRomeInput(initial.inizio)
  const initialAllDay = initial.tutto_giorno === 'si' || (Boolean(initial.inizio) && !initial.inizio.includes('T'))
  const initialEnd = (() => {
    if (!initial.fine) return { date: '', time: '' }
    if (initialAllDay) {
      const last = addDaysIso(initial.fine.slice(0, 10), -1)
      return { date: last > initial.inizio.slice(0, 10) ? last : '', time: '' }
    }
    return isoToRomeInput(initial.fine)
  })()

  const [startDate, setStartDate] = useState(initialStart.date)
  const [startTime, setStartTime] = useState(initialStart.time)
  const [endDate, setEndDate] = useState(initialEnd.date)
  const [endTime, setEndTime] = useState(initialEnd.time)
  const [allDay, setAllDay] = useState(initialAllDay)
  const [poster, setPoster] = useState<PreparedPoster | null>(null)
  const [posterBusy, setPosterBusy] = useState(false)
  const [posterError, setPosterError] = useState<string | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const initialExtra = (initial.locandine_extra || '').split('|').map((x) => x.trim()).filter(Boolean)
  const [extraValue, setExtraValue] = useState(initialExtra[0] || '')
  const [extraRest] = useState(initialExtra.slice(1))
  const [posterExtra, setPosterExtra] = useState<PreparedPoster | null>(null)
  const [posterExtraBusy, setPosterExtraBusy] = useState(false)
  const [posterExtraError, setPosterExtraError] = useState<string | null>(null)
  const [extraImgFailed, setExtraImgFailed] = useState(false)
  const fileExtraRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof CsvEvent>(key: K, value: CsvEvent[K]) =>
    setRow((prev) => ({ ...prev, [key]: value }))

  useEffect(() => {
    setImgFailed(false)
  }, [row.locandina, poster])

  /** Compone inizio/fine nello stesso formato dei CSV: date secche per gli
   *  eventi tutto il giorno, ISO UTC per gli eventi con orario (ora italiana). */
  function composeDates() {
    let inizio = ''
    if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      inizio = allDay || !startTime ? startDate : romeInputToIso(startDate, startTime)
    }
    let fine = ''
    if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      if (allDay) {
        // Fine tutto il giorno esclusiva nei CSV; in pagina si sceglie l'ultimo giorno incluso.
        if (/^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate > startDate) fine = addDaysIso(endDate, 1)
      } else if (endTime) {
        let d = /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : startDate
        if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) && startTime && endTime < startTime) d = addDaysIso(startDate, 1)
        fine = romeInputToIso(d, endTime)
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate > startDate) {
        fine = endDate
      }
    }
    return { inizio, fine }
  }

  const { inizio, fine } = composeDates()
  const previewWhen = formatEventWhenIt(inizio, fine, allDay)
  const targetMonth = monthFileOf(inizio)
  const originalMonth = original ? monthFileOf(original.inizio) : null
  const movesMonth = Boolean(isEdit && targetMonth && originalMonth && targetMonth !== originalMonth)
  const previewSrc = poster?.dataUrl || (row.locandina ? posterUrl(row.locandina) : '')
  const hasPoster = Boolean(poster || row.locandina)
  const extraPreviewSrc = posterExtra?.dataUrl || (extraValue ? posterUrl(extraValue) : '')
  const hasExtraPoster = Boolean(posterExtra || extraValue)

  async function handlePosterFile(file: File | null | undefined) {
    if (!file) return
    setPosterError(null)
    setPosterBusy(true)
    try {
      const prepared = await preparePoster(file)
      setPoster(prepared)
    } catch (err) {
      setPosterError(err instanceof Error ? err.message : 'Locandina non valida.')
    } finally {
      setPosterBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handlePosterExtraFile(file: File | null | undefined) {
    if (!file) return
    setPosterExtraError(null)
    setPosterExtraBusy(true)
    try {
      setPosterExtra(await preparePoster(file))
      setExtraImgFailed(false)
    } catch (err) {
      setPosterExtraError(err instanceof Error ? err.message : 'Seconda locandina non valida.')
    } finally {
      setPosterExtraBusy(false)
      if (fileExtraRef.current) fileExtraRef.current.value = ''
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setServerError(null)
    const next = normalizeEvent({
      ...row,
      inizio,
      fine,
      tutto_giorno: allDay ? 'si' : '',
      // Con upload seconda locandina il server antepone il nuovo file a queste extra restanti.
      locandine_extra: posterExtra ? extraRest.join('|') : [extraValue, ...extraRest].filter(Boolean).join('|'),
    })
    if (!next.visibile) next.visibile = 'no'
    if (!next.id) next.id = generateEventId()
    const clientErrors = validateEvent(next)
    setErrors(clientErrors)
    if (clientErrors.length > 0) return
    setSaving(true)
    try {
      const res = await adminApi<SaveEventResponse>('save-event', {
        event: next,
        original: original ? { id: original.id, inizio: original.inizio } : null,
        ...(poster ? { poster: poster.base64 } : {}),
        ...(posterExtra ? { posterExtra: posterExtra.base64 } : {}),
      })
      onSaved(res, isEdit)
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Salvataggio non riuscito.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={isEdit ? 'Modifica evento' : 'Nuovo evento'} onClose={() => !saving && onClose()} wide>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="border border-ink/15 bg-paper p-3">
          <p className="text-[0.64rem] font-extrabold tracking-[0.1em] text-ink-faint uppercase">Anteprima scheda</p>
          <div className="mt-1 flex items-start gap-3">
            {previewSrc && !imgFailed ? (
              <img
                src={previewSrc}
                alt="Anteprima locandina"
                className="h-24 w-16 shrink-0 border border-ink/15 object-cover"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <StandardPoster
                title={row.titolo || 'Titolo evento'}
                compact
                className="h-24 w-16 shrink-0 border border-ink/20"
              />
            )}
            <div className="min-w-0">
              <p className="font-display text-[1.1rem] leading-tight font-black text-ink">
                {row.titolo || 'Titolo evento'}
              </p>
              <p className="mt-0.5 text-[0.82rem] font-semibold text-ink-soft">
                {previewWhen || 'Data da compilare'}
                {row.luogo ? ` · ${row.luogo}` : ''}
              </p>
              {row.descrizione && (
                <p className="mt-1 line-clamp-2 text-[0.78rem] leading-snug text-ink-soft">{row.descrizione}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Titolo">
              <input
                type="text"
                required
                value={row.titolo}
                onChange={(e) => set('titolo', e.target.value)}
                className={inputCls}
                placeholder="Nome della sagra o festa"
              />
            </Field>
          </div>

          <div className="sm:col-span-2 grid gap-3.5 border border-ink/10 bg-paper/60 p-3 sm:grid-cols-2">
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
                Quando (ora italiana)
              </p>
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => {
                    setAllDay(e.target.checked)
                    set('tutto_giorno', e.target.checked ? 'si' : '')
                    if (e.target.checked) {
                      setStartTime('')
                      setEndTime('')
                    }
                  }}
                  className="h-4 w-4 accent-vermiglio"
                />
                Tutto il giorno
              </label>
            </div>
            <Field label="Data di inizio">
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            {!allDay && (
              <Field label="Ora di inizio" hint="Lascia vuota solo se non c'è un orario.">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className={inputCls}
                />
              </Field>
            )}
            <Field
              label={allDay ? 'Ultimo giorno (opzionale)' : 'Data di fine (opzionale)'}
              hint={allDay ? 'Compila solo se l\'evento dura più di un giorno.' : 'Vuota = stesso giorno dell\'inizio.'}
            >
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            {!allDay && (
              <Field
                label="Ora di fine (opzionale)"
                hint="Se l'ora di fine è prima di quella di inizio, l'evento finisce il giorno dopo."
              >
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className={inputCls}
                />
              </Field>
            )}
          </div>

          <div className="sm:col-span-2">
            <Field label="Luogo">
              <input
                type="text"
                value={row.luogo}
                onChange={(e) => set('luogo', e.target.value)}
                className={inputCls}
                placeholder="Piazza, paese (NA)"
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Descrizione">
              <textarea
                rows={4}
                value={row.descrizione}
                onChange={(e) => set('descrizione', e.target.value)}
                className={`${inputCls} resize-y leading-relaxed`}
              />
            </Field>
          </div>

          <div className="sm:col-span-2 rounded-none border border-ink/10 bg-paper/60 p-3">
            <div className="flex flex-wrap items-start gap-3">
              {previewSrc && !imgFailed ? (
                <img
                  src={previewSrc}
                  alt="Locandina"
                  className="h-36 w-24 shrink-0 border border-ink/15 object-cover"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <StandardPoster
                  title={row.titolo || 'Titolo evento'}
                  compact
                  className="h-36 w-24 shrink-0 border border-ink/20"
                />
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">Locandina</p>
                <p className="text-[0.78rem] leading-snug text-ink-soft">
                  {poster ? (
                    <>
                      Nuova locandina pronta: {poster.width}×{poster.height}, {formatBytes(poster.bytes)}. Verrà caricata
                      al salvataggio dell&apos;evento.
                    </>
                  ) : row.locandina ? (
                    <>Locandina attuale: <code className="break-all text-[0.72rem]">{row.locandina}</code></>
                  ) : (
                    'Nessuna locandina. Carica un\'immagine: viene ridimensionata e convertita in WebP.'
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void handlePosterFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={posterBusy || saving}
                    onClick={() => fileRef.current?.click()}
                    className={btnGhost}
                  >
                    {posterBusy ? (
                      <RefreshCw size={14} className="animate-spin" aria-hidden />
                    ) : hasPoster ? (
                      <Upload size={14} aria-hidden />
                    ) : (
                      <ImagePlus size={14} aria-hidden />
                    )}
                    {posterBusy ? 'Preparo…' : hasPoster ? 'Cambia locandina' : 'Carica locandina'}
                  </button>
                  {hasPoster && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setPoster(null)
                        setPosterError(null)
                        set('locandina', '')
                      }}
                      className={btnDanger}
                    >
                      <Trash2 size={14} aria-hidden />
                      Rimuovi locandina
                    </button>
                  )}
                </div>
                {posterError && <Notice kind="error">{posterError}</Notice>}
                <Field label="Oppure percorso o URL manuale" hint="Avanzato: di norma si usa il caricamento qui sopra.">
                  <input
                    type="text"
                    value={row.locandina}
                    onChange={(e) => {
                      setPoster(null)
                      set('locandina', e.target.value)
                    }}
                    className={inputCls}
                    placeholder="posters/nome.webp oppure https://…"
                  />
                </Field>
              </div>
            </div>
          </div>

          <div className="sm:col-span-2 rounded-none border border-ink/10 bg-paper/60 p-3">
            <div className="flex flex-wrap items-start gap-3">
              {extraPreviewSrc && !extraImgFailed ? (
                <img src={extraPreviewSrc} alt="Seconda locandina" className="h-36 w-24 shrink-0 border border-ink/15 object-cover" onError={() => setExtraImgFailed(true)} />
              ) : (
                <div className="flex h-36 w-24 shrink-0 items-center justify-center border border-dashed border-ink/25 text-center text-[0.68rem] font-bold text-ink-faint">2ª locandina</div>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">Seconda locandina (carosello)</p>
                <p className="text-[0.78rem] leading-snug text-ink-soft">
                  {posterExtra ? <>Nuova seconda locandina pronta: {posterExtra.width}×{posterExtra.height}, {formatBytes(posterExtra.bytes)}. In scheda e nel post Instagram si sfoglia dopo la copertina.</>
                  : extraValue ? <>Seconda locandina attuale: <code className="break-all text-[0.72rem]">{extraValue}</code></>
                  : 'Opzionale: programma, menu o premi. Con due locandine il post Instagram diventa carosello con testo unico.'}
                  {extraRest.length > 0 && <> Altre {extraRest.length} locandine extra restano dopo questa.</>}
                </p>
                <div className="flex flex-wrap gap-2">
                  <input ref={fileExtraRef} type="file" accept="image/*" className="sr-only" onChange={(e) => void handlePosterExtraFile(e.target.files?.[0])} />
                  <button type="button" disabled={posterExtraBusy || saving} onClick={() => fileExtraRef.current?.click()} className={btnGhost}>
                    {posterExtraBusy ? <RefreshCw size={14} className="animate-spin" aria-hidden /> : hasExtraPoster ? <Upload size={14} aria-hidden /> : <ImagePlus size={14} aria-hidden />}
                    {posterExtraBusy ? 'Preparo…' : hasExtraPoster ? 'Cambia seconda locandina' : 'Carica seconda locandina'}
                  </button>
                  {hasExtraPoster && (
                    <button type="button" disabled={saving} onClick={() => { setPosterExtra(null); setPosterExtraError(null); setExtraValue('') }} className={btnDanger}>
                      <Trash2 size={14} aria-hidden /> Rimuovi seconda
                    </button>
                  )}
                </div>
                {posterExtraError && <Notice kind="error">{posterExtraError}</Notice>}
                <Field label="Oppure percorso o URL manuale" hint="Avanzato: di norma si usa il caricamento qui sopra.">
                  <input type="text" value={extraValue} onChange={(e) => { setPosterExtra(null); setExtraValue(e.target.value) }} className={inputCls} placeholder="posters/nome-2.webp oppure https://…" />
                </Field>
              </div>
            </div>
          </div>

          <Field label="ID evento" hint={isEdit ? "L'ID resta stabile per non rompere gli URL." : 'Generato in automatico se vuoto.'}>
            <input
              type="text"
              value={row.id}
              readOnly={isEdit}
              onChange={(e) => set('id', e.target.value)}
              className={`${inputCls} ${isEdit ? 'bg-paper-2 text-ink-soft' : ''}`}
              placeholder="lascia vuoto per generarlo"
            />
          </Field>
          <div className="flex items-end">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
              <input
                type="checkbox"
                checked={row.visibile === 'si'}
                onChange={(e) => set('visibile', e.target.checked ? 'si' : 'no')}
                className="h-4 w-4 accent-vermiglio"
              />
              Visibile sul cartellone
            </label>
          </div>
        </div>

        <p className="text-[0.78rem] leading-snug text-ink-soft">
          {targetMonth ? (
            <>
              Verrà salvato in <strong className="text-ink">{targetMonth}</strong>
              {movesMonth && originalMonth && (
                <> (spostato da {originalMonth}).</>
              )}
              {(poster || posterExtra) && <> · locandine in <code>posters-src/</code> nello stesso commit.</>}
            </>
          ) : (
            'Scegli una data di inizio valida per il file mensile.'
          )}
          {isEdit && row.creato && <> · Creato {row.creato}</>}
        </p>

        {errors.length > 0 && (
          <Notice kind="error">
            <ul className="list-disc space-y-0.5 pl-4">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Notice>
        )}
        {serverError && <Notice kind="error">{serverError}</Notice>}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className={btnGhost}>
            Annulla
          </button>
          <button type="submit" disabled={saving || posterBusy || posterExtraBusy} className={btnPrimary}>
            <Save size={15} aria-hidden />
            {saving ? 'Salvo…' : isEdit ? 'Salva modifiche' : 'Crea evento'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/* -------------------------------- Fonti -------------------------------- */

function FonteEditorModal({
  initial,
  onClose,
  onSave,
}: {
  initial: FontiSourceConfig | null
  onClose: () => void
  onSave: (source: FontiSourceConfig) => void
}) {
  const [name, setName] = useState(initial?.name || '')
  const [platform, setPlatform] = useState<FontiPlatform>(initial?.platform || 'instagram')
  const [category, setCategory] = useState<FontiCategory>(initial?.category || 'hotel-locali')
  const [handle, setHandle] = useState(initial?.handle || '')
  const [url, setUrl] = useState(initial?.url || '')
  const [detail, setDetail] = useState(initial?.detail || '')
  const [town, setTown] = useState(initial?.town || '')
  const [keywords, setKeywords] = useState(initial?.keywords || '')
  const [label, setLabel] = useState(initial?.label || '')
  const [linkByName, setLinkByName] = useState(Boolean(initial?.linkByName))
  const [group, setGroup] = useState(initial?.group || '')
  const [error, setError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const cleanName = name.trim()
    if (!cleanName) return setError('Nome mancante.')
    if (platform === 'web') {
      if (!url.trim()) return setError('URL mancante per un sito web.')
    } else if (!handle.trim()) {
      return setError('Handle mancante (senza @ va bene).')
    }
    const source: FontiSourceConfig = {
      id: initial?.id || '',
      name: cleanName,
      category,
      platform,
      ...(platform === 'web'
        ? { url: url.trim() }
        : { handle: handle.trim().replace(/^@+/, ''), ...(linkByName ? { linkByName: true } : {}) }),
      ...(detail.trim() ? { detail: detail.trim() } : {}),
      town: town.trim(),
      keywords: keywords.trim(),
      label: label.trim(),
      ...(group.trim() ? { group: group.trim() } : {}),
    }
    onSave(source)
  }

  return (
    <Modal title={initial ? 'Modifica fonte' : 'Nuova fonte'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Nome">
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} required />
            </Field>
          </div>
          <Field label="Piattaforma">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as FontiPlatform)}
              className={inputCls}
            >
              {FONTI_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Categoria">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FontiCategory)}
              className={inputCls}
            >
              {FONTI_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {FONTI_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          {platform === 'web' ? (
            <div className="sm:col-span-2">
              <Field label="URL">
                <input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className={inputCls}
                  placeholder="https://…"
                />
              </Field>
            </div>
          ) : (
            <>
              <Field label="Handle" hint="Senza @">
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className={inputCls}
                  placeholder="nomeprofilo"
                />
              </Field>
              <Field label="Testo scheda (detail)">
                <input
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </>
          )}
          <Field label="Paese">
            <input value={town} onChange={(e) => setTown(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Etichetta">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={inputCls}
              placeholder="Instagram · Locale"
            />
          </Field>
          <Field label="Gruppo scheda" hint="Facoltativo: stesso gruppo = stessa scheda Fonti, senza fusioni per dominio.">
            <input value={group} onChange={(e) => setGroup(e.target.value)} className={inputCls} placeholder="luci-artista-salerno" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Parole chiave" hint="Separate da spazi, aiutano la ricerca nella pagina Fonti.">
              <input value={keywords} onChange={(e) => setKeywords(e.target.value)} className={inputCls} />
            </Field>
          </div>
        </div>
        {platform !== 'web' && (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              checked={linkByName}
              onChange={(e) => setLinkByName(e.target.checked)}
              className="h-4 w-4 accent-vermiglio"
            />
            Collega gli eventi che citano il nome nella descrizione
          </label>
        )}
        {initial?.id && (
          <p className="text-[0.74rem] text-ink-faint">
            ID: <code>{initial.id}</code>
            {platform !== 'web' && handle && (
              <>
                {' '}
                ·{' '}
                <a
                  href={initial.url || platformProfileUrl(platform, handle)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-vermiglio underline"
                >
                  Apri profilo <ExternalLink size={11} className="inline" aria-hidden />
                </a>
              </>
            )}
          </p>
        )}
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>
            Annulla
          </button>
          <button type="submit" className={btnPrimary}>
            <CheckCircle2 size={15} aria-hidden />
            Applica alla bozza
          </button>
        </div>
      </form>
    </Modal>
  )
}

function AliasEditorModal({
  initial,
  onClose,
  onSave,
}: {
  initial: FontiAliasConfig | null
  onClose: () => void
  onSave: (alias: FontiAliasConfig) => void
}) {
  const [tokens, setTokens] = useState((initial?.tokens || []).join(', '))
  const [name, setName] = useState(initial?.name || '')
  const [category, setCategory] = useState<'' | FontiCategory>(initial?.category || '')
  const [town, setTown] = useState(initial?.town || '')
  const [query, setQuery] = useState(initial?.query || '')
  const [error, setError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const list = tokens
      .split(/[,\s]+/)
      .map((t) => t.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean)
    if (list.length === 0) return setError('Serve almeno un token/alias.')
    if (!name.trim()) return setError('Nome mancante.')
    onSave({
      tokens: list,
      name: name.trim(),
      ...(category ? { category } : {}),
      town: town.trim(),
      query: query.trim(),
    })
  }

  return (
    <Modal title={initial ? 'Modifica raggruppamento' : 'Nuovo raggruppamento'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <Field label="Token / alias" hint="Separati da virgola o spazio, senza @. Esempio: excelsiorvittoria, exvitt">
          <input value={tokens} onChange={(e) => setTokens(e.target.value)} className={inputCls} required />
        </Field>
        <Field label="Nome visualizzato">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} required />
        </Field>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Categoria">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as '' | FontiCategory)}
              className={inputCls}
            >
              <option value="">(nessuna)</option>
              {FONTI_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {FONTI_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Paese">
            <input value={town} onChange={(e) => setTown(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Query eventi" hint="Testo cercato nei titoli e descrizioni degli eventi da collegare.">
          <input value={query} onChange={(e) => setQuery(e.target.value)} className={inputCls} />
        </Field>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>
            Annulla
          </button>
          <button type="submit" className={btnPrimary}>
            <CheckCircle2 size={15} aria-hidden />
            Applica alla bozza
          </button>
        </div>
      </form>
    </Modal>
  )
}

function FontiTab({
  fonti,
  writable,
  onSaved,
  onNotice,
}: {
  fonti: FontiConfig
  writable: boolean
  onSaved: (fonti: FontiConfig) => void
  onNotice: (kind: 'ok' | 'error', text: string, commit?: CommitInfo | null) => void
}) {
  const [draft, setDraft] = useState<FontiConfig>(fonti)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | FontiCategory>('all')
  const [platform, setPlatform] = useState<'all' | FontiPlatform>('all')
  const [editing, setEditing] = useState<{ source: FontiSourceConfig | null; index: number | null } | null>(null)
  const [editingAlias, setEditingAlias] = useState<{ alias: FontiAliasConfig | null; index: number | null } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(fonti)
  }, [fonti])

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(fonti), [draft, fonti])

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase()
    return draft.sources
      .map((source, index) => ({ source, index }))
      .filter(({ source }) => {
        if (category !== 'all' && source.category !== category) return false
        if (platform !== 'all' && source.platform !== platform) return false
        if (!q) return true
        return [source.name, source.handle, source.url, source.town, source.keywords, source.label, source.id]
          .join(' ')
          .toLowerCase()
          .includes(q)
      })
  }, [draft.sources, query, category, platform])

  async function handleSave() {
    setSaving(true)
    setSaveError(null)
    try {
      const res = await adminApi<SaveFontiResponse>('save-fonti', { config: draft })
      onSaved(res.fonti)
      setDraft(res.fonti)
      onNotice(
        'ok',
        res.unchanged
          ? 'Nessuna modifica alle fonti: file invariato.'
          : `Fonti salvate: ${res.fonti.sources.length} fonti, ${res.fonti.aliases.length} raggruppamenti.`,
        res.commit,
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Salvataggio fonti non riuscito.'
      setSaveError(message)
      onNotice('error', message)
    } finally {
      setSaving(false)
    }
  }

  function upsertSource(source: FontiSourceConfig, index: number | null) {
    setDraft((prev) => {
      const sources = [...prev.sources]
      if (index == null) sources.push(source)
      else sources[index] = source
      return { ...prev, sources }
    })
    setEditing(null)
  }

  function removeSource(index: number) {
    const name = draft.sources[index]?.name || 'fonte'
    if (!window.confirm(`Togliere "${name}" dall'elenco fonti? Dovrai poi salvare per rendere effettiva la modifica.`)) return
    setDraft((prev) => ({ ...prev, sources: prev.sources.filter((_, i) => i !== index) }))
  }

  function upsertAlias(alias: FontiAliasConfig, index: number | null) {
    setDraft((prev) => {
      const aliases = [...prev.aliases]
      if (index == null) aliases.push(alias)
      else aliases[index] = alias
      return { ...prev, aliases }
    })
    setEditingAlias(null)
  }

  function removeAlias(index: number) {
    const name = draft.aliases[index]?.name || 'raggruppamento'
    if (!window.confirm(`Togliere "${name}" dai raggruppamenti? Dovrai poi salvare.`)) return
    setDraft((prev) => ({ ...prev, aliases: prev.aliases.filter((_, i) => i !== index) }))
  }

  return (
    <section className="mt-5">
      <div className="ink-box p-3 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cerca fonte</span>
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca nome, handle, paese, parole chiave…"
              className={`${inputCls} pl-9`}
            />
          </label>
          <label className="sm:w-44">
            <span className="sr-only">Categoria</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'all' | FontiCategory)}
              className={inputCls}
            >
              <option value="all">Tutte le categorie</option>
              {FONTI_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {FONTI_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:w-36">
            <span className="sr-only">Piattaforma</span>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as 'all' | FontiPlatform)}
              className={inputCls}
            >
              <option value="all">Tutte</option>
              {FONTI_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!writable}
            onClick={() => setEditing({ source: null, index: null })}
            className={`${btnPrimary} w-full sm:w-auto`}
          >
            <Plus size={16} aria-hidden />
            Nuova fonte
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.76rem] font-semibold text-ink-soft">
            {filteredSources.length} fonti su {draft.sources.length} · {draft.aliases.length} raggruppamenti
            {dirty && <span className="ml-2 font-extrabold text-vermiglio">Modifiche non salvate</span>}
          </p>
          <button
            type="button"
            disabled={!writable || !dirty || saving}
            onClick={() => void handleSave()}
            className={`${btnPrimary} w-full sm:w-auto`}
          >
            <Save size={15} aria-hidden />
            {saving ? 'Salvo…' : 'Salva fonti'}
          </button>
        </div>
        {saveError && (
          <div className="mt-3">
            <Notice kind="error">{saveError}</Notice>
          </div>
        )}
      </div>

      <h2 className="mt-6 font-display text-xl font-black text-ink">Profili e siti</h2>
      <ul className="mt-3 space-y-2">
        {filteredSources.map(({ source, index }) => (
          <li key={`${source.id}-${index}`} className="ink-box-sm flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-display text-[1.05rem] leading-tight font-black text-ink">{source.name}</p>
              <p className="mt-0.5 text-[0.78rem] font-semibold break-all text-ink-soft">
                {source.platform}
                {source.platform === 'web' ? ` · ${source.url || ''}` : ` · @${source.handle || ''}`}
                {source.town ? ` · ${source.town}` : ''}
                {source.label ? ` · ${source.label}` : ''}
              </p>
              <p className="mt-0.5 text-[0.7rem] text-ink-faint">
                {FONTI_CATEGORY_LABELS[source.category] || source.category}
                {source.linkByName ? ' · collegamento per nome' : ''}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              <button
                type="button"
                disabled={!writable}
                onClick={() => setEditing({ source: { ...source }, index })}
                className={btnGhost}
                aria-label={`Modifica ${source.name}`}
              >
                <Pencil size={14} aria-hidden />
                Modifica
              </button>
              <button
                type="button"
                disabled={!writable}
                onClick={() => removeSource(index)}
                className={btnDanger}
                aria-label={`Elimina ${source.name}`}
              >
                <Trash2 size={14} aria-hidden />
                Elimina
              </button>
            </div>
          </li>
        ))}
        {filteredSources.length === 0 && (
          <li className="ink-box p-4 text-sm text-ink-soft">Nessuna fonte con questi filtri.</li>
        )}
      </ul>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-black text-ink">Raggruppamenti</h2>
        <button
          type="button"
          disabled={!writable}
          onClick={() => setEditingAlias({ alias: null, index: null })}
          className={btnGhost}
        >
          <Plus size={15} aria-hidden />
          Nuovo raggruppamento
        </button>
      </div>
      <p className="mt-1 text-[0.8rem] leading-snug text-ink-soft">
        Uniscono profili e siti che appartengono alla stessa location quando i nomi non coincidono.
      </p>
      <ul className="mt-3 space-y-2">
        {draft.aliases.map((alias, index) => (
          <li key={`${alias.name}-${index}`} className="ink-box-sm flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-display text-[1rem] leading-tight font-black text-ink">{alias.name}</p>
              <p className="mt-0.5 text-[0.78rem] font-semibold break-all text-ink-soft">
                {alias.tokens.join(', ')}
                {alias.town ? ` · ${alias.town}` : ''}
                {alias.query ? ` · query: ${alias.query}` : ''}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              <button
                type="button"
                disabled={!writable}
                onClick={() => setEditingAlias({ alias: { ...alias, tokens: [...alias.tokens] }, index })}
                className={btnGhost}
                aria-label={`Modifica ${alias.name}`}
              >
                <Pencil size={14} aria-hidden />
                Modifica
              </button>
              <button
                type="button"
                disabled={!writable}
                onClick={() => removeAlias(index)}
                className={btnDanger}
                aria-label={`Elimina ${alias.name}`}
              >
                <Trash2 size={14} aria-hidden />
                Elimina
              </button>
            </div>
          </li>
        ))}
      </ul>

      {editing && (
        <FonteEditorModal
          initial={editing.source}
          onClose={() => setEditing(null)}
          onSave={(source) => upsertSource(source, editing.index)}
        />
      )}
      {editingAlias && (
        <AliasEditorModal
          initial={editingAlias.alias}
          onClose={() => setEditingAlias(null)}
          onSave={(alias) => upsertAlias(alias, editingAlias.index)}
        />
      )}
    </section>
  )
}

/* ------------------------------ CSV grezzo ------------------------------ */

function RawCsvTab({
  files,
  writable,
  onFiles,
  onNotice,
}: {
  files: AdminFile[]
  writable: boolean
  onFiles: (files: AdminFile[]) => void
  onNotice: (kind: 'ok' | 'error', text: string, commit?: CommitInfo | null) => void
}) {
  const [selected, setSelected] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const names = useMemo(() => files.map((f) => f.name), [files])

  useEffect(() => {
    if (names.length === 0) {
      setSelected('')
      setContent('')
      return
    }
    if (!names.includes(selected)) {
      setSelected(names[names.length - 1])
    }
  }, [names, selected])

  useEffect(() => {
    const file = files.find((f) => f.name === selected)
    setContent(file?.content || '')
    setError(null)
  }, [selected, files])

  const original = files.find((f) => f.name === selected)?.content || ''
  const dirty = content !== original

  const analysis = useMemo(() => {
    if (!content.trim()) return { ok: true, rows: 0, visible: 0, message: '' }
    const parsed = parseEventsCsv(content)
    const rows = parsed.rows.map(normalizeEvent)
    const errors: string[] = []
    if (!parsed.headerOk) errors.push("Intestazione non valida: attesa l'intestazione standard a 12 colonne.")
    const ids = new Set<string>()
    rows.forEach((row, i) => {
      const errs = validateEvent(row)
      for (const e of errs) errors.push(`Riga ${i + 2}: ${e}`)
      const key = rowKey(row)
      if (ids.has(key)) errors.push(`Riga ${i + 2}: ID e inizio duplicati (${key}).`)
      ids.add(key)
      if (row.id) {
        for (const prev of rows.slice(0, i)) {
          if (prev.id === row.id) errors.push(`Riga ${i + 2}: ID "${row.id}" già usato.`)
        }
      }
    })
    return {
      ok: errors.length === 0,
      rows: rows.length,
      visible: rows.filter((r) => r.visibile === 'si').length,
      message: errors.slice(0, 8).join(' '),
    }
  }, [content])

  async function handleSave() {
    if (!selected) return
    setSaving(true)
    setError(null)
    try {
      const res = await adminApi<SaveCsvResponse>('save-csv', { name: selected, content })
      onFiles(res.files)
      onNotice(
        'ok',
        res.unchanged ? `${selected}: nessuna modifica.` : `${selected}: salvato.`,
        res.commit,
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Salvataggio non riuscito.'
      setError(message)
      onNotice('error', message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-5">
      <div className="ink-box p-3 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
              File mensile
            </span>
            <select value={selected} onChange={(e) => setSelected(e.target.value)} className={inputCls}>
              {names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!writable || !dirty || saving || !analysis.ok}
            onClick={() => void handleSave()}
            className={`${btnPrimary} w-full sm:w-auto`}
          >
            <Save size={15} aria-hidden />
            {saving ? 'Salvo…' : 'Salva file'}
          </button>
        </div>
        <p className="mt-2.5 text-[0.78rem] font-semibold text-ink-soft">
          {analysis.rows} righe · {analysis.visible} visibili
          {dirty && <span className="ml-2 font-extrabold text-vermiglio">Modifiche non salvate</span>}
        </p>
        {!analysis.ok && (
          <div className="mt-2">
            <Notice kind="error">{analysis.message}</Notice>
          </div>
        )}
        {error && (
          <div className="mt-2">
            <Notice kind="error">{error}</Notice>
          </div>
        )}
      </div>

      <label className="mt-4 block">
        <span className="sr-only">Contenuto CSV</span>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          spellCheck={false}
          rows={22}
          className="w-full resize-y border-2 border-ink bg-paper-hi p-3 font-mono text-[0.78rem] leading-relaxed text-ink outline-none focus:ring-2 focus:ring-vermiglio"
        />
      </label>
      <p className="mt-2 text-[0.76rem] leading-snug text-ink-soft">
        Separatore <code>;</code>, una riga per evento, intestazione standard. Per modifiche normali conviene usare
        la scheda Eventi: il file viene riscritto con ordine, virgolette e BOM originali.
      </p>
    </section>
  )
}

/* ------------------------------ Sicurezza ------------------------------ */

function SecurityTab({ session, onTotpChange }: { session: AdminSession; onTotpChange: (active: boolean) => void }) {
  const [info, setInfo] = useState<AdminSecurityInfo | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState<TotpGenerated | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState('')
  const [confirmCode, setConfirmCode] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [disabling, setDisabling] = useState(false)
  const [disableCode, setDisableCode] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      setInfo(await adminApi<AdminSecurityInfo>('security'))
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Stato sicurezza non disponibile.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function cancelGenerated() {
    setGenerated(null)
    setQr(null)
    setConfirmCode('')
    setCopied('')
    setError(null)
  }

  async function generate() {
    setGenerating(true)
    setError(null)
    setSuccess('')
    setGenerated(null)
    setQr(null)
    setCopied('')
    setConfirmCode('')
    try {
      const res = await adminApi<TotpGenerated>('totp-generate')
      setGenerated(res)
      try {
        const mod = await import('qrcode')
        const toDataURL = mod.toDataURL ?? mod.default?.toDataURL
        if (toDataURL) {
          const url = await toDataURL(res.otpauthUrl, {
            width: 220,
            margin: 1,
            color: { dark: '#1b1b1b', light: '#fff8ec' },
          })
          setQr(url)
        }
      } catch {
        /* QR non disponibile: resta il segreto da copiare a mano */
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generazione non riuscita.')
    } finally {
      setGenerating(false)
    }
  }

  async function activate(event: FormEvent) {
    event.preventDefault()
    if (!generated) return
    setConfirming(true)
    setError(null)
    setSuccess('')
    try {
      await adminApi('totp-enable', { setupToken: generated.setupToken, code: confirmCode })
      setSuccess(totpActive ? 'Nuovo segreto 2FA attivo: registralo nell\'app e usa il codice al prossimo accesso.' : '2FA attivata: da ora il login chiede password e codice a 6 cifre.')
      onTotpChange(true)
      cancelGenerated()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Attivazione non riuscita.')
    } finally {
      setConfirming(false)
    }
  }

  async function disable(event: FormEvent) {
    event.preventDefault()
    setDisabling(true)
    setError(null)
    setSuccess('')
    try {
      await adminApi('totp-disable', { code: disableCode })
      setDisableCode('')
      onTotpChange(false)
      cancelGenerated()
      setSuccess('2FA disattivata: il login chiede di nuovo solo la password.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disattivazione non riuscita.')
    } finally {
      setDisabling(false)
    }
  }

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
      window.setTimeout(() => setCopied((current) => (current === label ? '' : current)), 1800)
    } catch {
      setError('Copia non riuscita: seleziona il testo e copialo a mano.')
    }
  }

  const totpActive = Boolean(info?.totpConfigured ?? session.totpConfigured)
  const totpManageDisabled = !info || !info.totpCanManage || !info.totpStoreAvailable
  const managedByEnv = totpActive && info?.totpSource === 'env'

  return (
    <section className="mt-5 space-y-4">
      {loadError && <Notice kind="error">{loadError}</Notice>}
      {success && <Notice kind="ok">{success}</Notice>}
      {info?.totpError && <Notice kind="warn">{info.totpError}</Notice>}

      <div className="ink-box p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck size={22} className="mt-0.5 shrink-0 text-ottanio" aria-hidden />
            <div>
              <p className="eyebrow">Accesso all&apos;ufficio</p>
              <h2 className="mt-1 font-display text-xl font-black text-ink">
                Password{' '}
                <span className="text-ottanio">attiva</span> · 2FA{' '}
                <span className={totpActive ? 'text-ottanio' : 'text-vermiglio'}>
                  {totpActive ? 'attiva' : 'non attiva'}
                </span>
              </h2>
            </div>
          </div>
          <button type="button" onClick={() => void load()} className={btnGhost}>
            <RefreshCw size={14} aria-hidden />
            Aggiorna stato
          </button>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
          La password da sola protegge l&apos;accesso. Con la 2FA TOTP attiva il login chiede anche un codice a 6
          cifre generato da un&apos;app authenticator (Google Authenticator, Aegis, 1Password, Bitwarden…). La
          sessione resta valida {info?.sessionDays ?? 7} giorni.
        </p>
        {managedByEnv && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            La 2FA attuale arriva dalla variabile server <code>ADMIN_TOTP_SECRET</code>. Confermando un nuovo
            segreto qui, la gestione passa al sito senza toccare Vercel.
          </p>
        )}
      </div>

      <div className="ink-box p-4">
        <div className="flex items-start gap-3">
          <KeyRound size={20} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-black text-ink">
              {totpActive ? 'Cambia il segreto 2FA' : 'Attiva la 2FA TOTP'}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              {totpActive
                ? 'Genera un nuovo segreto e registralo nell\'app authenticator. La 2FA attuale resta valida finché non confermi il codice del nuovo segreto.'
                : 'Genera il segreto, registralo nell\'app authenticator e conferma con il codice a 6 cifre. La 2FA si attiva subito, senza configurare Vercel.'}
            </p>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={generating || totpManageDisabled}
              className={`${btnPrimary} mt-3`}
            >
              {generating ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <QrCode size={15} aria-hidden />}
              {generating ? 'Genero…' : totpActive ? 'Genera nuovo segreto' : 'Genera segreto 2FA'}
            </button>
            {error && (
              <div className="mt-3">
                <Notice kind="error">{error}</Notice>
              </div>
            )}
          </div>
        </div>

        {generated && (
          <div className="mt-4 border-t border-ink/10 pt-4">
            <Notice kind="warn">
              Tratta questo segreto come una password: non condividerlo e non incollarlo nel repo. Serve solo a te e
              all&apos;app authenticator.
            </Notice>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
              {qr && (
                <img
                  src={qr}
                  alt="QR code per app authenticator"
                  className="h-[220px] w-[220px] shrink-0 border border-ink/15 bg-paper-hi"
                />
              )}
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <p className="mb-1 text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
                    Segreto (base32)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="border border-ink/15 bg-paper px-2 py-1.5 font-mono text-sm break-all text-ink">
                      {generated.secret}
                    </code>
                    <button type="button" onClick={() => void copy('secret', generated.secret)} className={btnGhost}>
                      <Copy size={14} aria-hidden />
                      {copied === 'secret' ? 'Copiato' : 'Copia'}
                    </button>
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
                    Link otpauth
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="max-w-full border border-ink/15 bg-paper px-2 py-1.5 font-mono text-[0.7rem] break-all text-ink-soft">
                      {generated.otpauthUrl}
                    </code>
                    <button type="button" onClick={() => void copy('uri', generated.otpauthUrl)} className={btnGhost}>
                      <Copy size={14} aria-hidden />
                      {copied === 'uri' ? 'Copiato' : 'Copia'}
                    </button>
                  </div>
                </div>
                <p className="text-[0.78rem] text-ink-soft">
                  Algoritmo SHA1 · {generated.digits} cifre · finestra {generated.stepSeconds}s.
                </p>
              </div>
            </div>

            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
              <li>
                Apri l&apos;app authenticator e inquadra il QR (oppure inserisci il segreto a mano come account
                &laquo;YammIT! Ufficio CSV&raquo;).
              </li>
              <li>Inserisci qui sotto il codice a 6 cifre che l&apos;app mostra per questo nuovo account.</li>
              <li>
                Premi Conferma: il segreto viene salvato nell&apos;archivio sicuro del sito e da quel momento il
                login chiede password e codice.
              </li>
            </ol>

            <form onSubmit={(event) => void activate(event)} className="mt-4 flex flex-wrap items-end gap-2 border-t border-ink/10 pt-4">
              <label className="min-w-[180px] flex-1">
                <span className="mb-1 block text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
                  Codice dall&apos;app authenticator
                </span>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="123456"
                  value={confirmCode}
                  onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputCls} font-mono text-lg tracking-[0.3em]`}
                />
              </label>
              <button type="submit" disabled={confirming || confirmCode.length !== 6} className={btnPrimary}>
                {confirming ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <CheckCircle2 size={15} aria-hidden />}
                {confirming ? 'Confermo…' : totpActive ? 'Conferma e ruota' : 'Conferma e attiva'}
              </button>
              <button type="button" onClick={cancelGenerated} disabled={confirming} className={btnGhost}>
                Annulla
              </button>
            </form>
          </div>
        )}
      </div>

      {totpActive && !totpManageDisabled && (
        <div className="ink-box p-4">
          <div className="flex items-start gap-3">
            <Trash2 size={20} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
            <form onSubmit={(event) => void disable(event)} className="min-w-0 flex-1">
              <h3 className="font-display text-lg font-black text-ink">Disattiva 2FA</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Per disattivare la 2FA serve un codice attuale dell&apos;app. Senza 2FA il login chiede solo la
                password.
              </p>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="min-w-[180px] flex-1">
                  <span className="mb-1 block text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
                    Codice 2FA attuale
                  </span>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="123456"
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className={`${inputCls} font-mono text-lg tracking-[0.3em]`}
                  />
                </label>
                <button type="submit" disabled={disabling || disableCode.length !== 6} className={btnDanger}>
                  {disabling ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <Trash2 size={15} aria-hidden />}
                  {disabling ? 'Disattivo…' : 'Disattiva 2FA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
