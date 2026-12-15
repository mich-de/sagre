// Ufficio CSV e fonti: modifica gli eventi nei CSV mensili, i file grezzi e
// l'elenco fonti della pagina Fonti. In sviluppo parla col middleware Vite,
// in produzione con la funzione Vercel (commit su GitHub).
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  adminApi,
  type AdminData,
  type AdminFile,
  type AdminSession,
  type CommitInfo,
  type DeleteEventResponse,
  type SaveCsvResponse,
  type SaveEventResponse,
  type SaveFontiResponse,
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

const inputCls =
  'w-full border border-ink/15 bg-paper px-3 py-2.5 text-base text-ink outline-none placeholder:text-ink-faint focus:bg-paper-hi focus:ring-2 focus:ring-vermiglio sm:py-2 sm:text-sm'
const btnPrimary =
  'stamp-btn tap inline-flex min-h-11 items-center justify-center gap-2 bg-vermiglio px-4 py-2.5 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-paper-hi disabled:cursor-not-allowed disabled:opacity-50'
const btnGhost =
  'tap inline-flex min-h-11 items-center justify-center gap-2 border-2 border-ink bg-paper-hi px-3 py-2 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-ink transition hover:bg-limone/40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio disabled:cursor-not-allowed disabled:opacity-50'
const btnDanger =
  'tap inline-flex min-h-11 items-center justify-center gap-2 border-2 border-vermiglio bg-paper-hi px-3 py-2 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-vermiglio transition hover:bg-vermiglio hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio disabled:cursor-not-allowed disabled:opacity-50'

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[0.72rem] leading-snug text-ink-faint">{hint}</span>}
    </label>
  )
}

function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-ink/60 p-2 backdrop-blur-[2px] sm:p-6">
      <button type="button" aria-label="Chiudi" onClick={onClose} className="fixed inset-0 cursor-default" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`ink-box relative my-2 w-full bg-paper-hi p-4 sm:my-6 sm:p-6 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-display text-[1.6rem] leading-none font-black text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-ink bg-paper-hi text-ink"
          >
            <X size={20} strokeWidth={2.6} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

function Notice({ kind, children }: { kind: 'error' | 'ok' | 'warn'; children: ReactNode }) {
  const cls =
    kind === 'error'
      ? 'border-vermiglio/50 bg-vermiglio/10 text-ink'
      : kind === 'warn'
        ? 'border-ink/20 bg-paper text-ink'
        : 'border-ottanio/40 bg-ottanio/10 text-ink'
  const Icon = kind === 'error' ? AlertTriangle : kind === 'ok' ? CheckCircle2 : AlertTriangle
  return (
    <div className={`flex items-start gap-2 border p-3 text-[0.82rem] leading-snug ${cls}`}>
      <Icon
        size={16}
        className={`mt-0.5 shrink-0 ${kind === 'error' ? 'text-vermiglio' : kind === 'ok' ? 'text-ottanio' : 'text-ink-soft'}`}
        aria-hidden
      />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function CommitLine({ commit }: { commit: CommitInfo | null }) {
  if (!commit) return null
  return (
    <p className="text-[0.78rem] leading-snug text-ink-soft">
      {commit.local ? (
        <>Salvato sui file locali di sviluppo{commit.files ? ` (${commit.files.join(', ')})` : ''}.</>
      ) : commit.commitUrl ? (
        <>
          Commit{' '}
          <a
            href={commit.commitUrl}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-vermiglio underline underline-offset-2"
          >
            {String(commit.commitSha || '').slice(0, 7)}
            <ExternalLink size={12} className="ml-0.5 inline" aria-hidden />
          </a>{' '}
          su {commit.branch || 'main'}.
        </>
      ) : (
        'Salvato.'
      )}
    </p>
  )
}

export function AdminCsv() {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [checking, setChecking] = useState(true)
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loggingIn, setLoggingIn] = useState(false)

  const [files, setFiles] = useState<AdminFile[]>([])
  const [fonti, setFonti] = useState<FontiConfig>(EMPTY_FONTI_CONFIG)
  const [data, setData] = useState<AdminData | null>(null)
  const [loadingData, setLoadingData] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tab, setTab] = useState<'eventi' | 'fonti' | 'csv'>('eventi')
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string; commit?: CommitInfo | null } | null>(
    null,
  )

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
      await adminApi<{ ok: true }>('login', { password })
      setPassword('')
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
    setSession((s) => (s ? { ...s, authenticated: false } : s))
    setData(null)
    setFiles([])
    setFonti(EMPTY_FONTI_CONFIG)
    setNotice(null)
  }

  const writable = Boolean(session?.writable && data?.writable !== false)

  function showNotice(kind: 'ok' | 'error', text: string, commit?: CommitInfo | null) {
    setNotice({ kind, text, commit })
  }

  return (
    <main className="page-x mx-auto max-w-5xl pt-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:pt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[0.78rem] font-bold text-ink-soft underline decoration-ink/25 underline-offset-2 hover:text-vermiglio"
        >
          <ArrowLeft size={15} aria-hidden />
          Torna al cartellone
        </Link>
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-[0.78rem] font-bold text-ink-soft underline decoration-ink/25 underline-offset-2 hover:text-vermiglio"
        >
          Ufficio manifesti
          <ExternalLink size={13} aria-hidden />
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
            Inserisci la password dell'ufficio. In sviluppo locale la password predefinita è <code>admin</code>.
          </p>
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

          <div className="mt-6 flex items-center gap-1 border-b-2 border-ink">
            {(
              [
                ['eventi', 'Eventi', FileSpreadsheet],
                ['fonti', 'Fonti', Pencil],
                ['csv', 'CSV grezzo', Copy],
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
                className={`-mb-[2px] inline-flex min-h-11 items-center gap-1.5 border-2 px-3 py-2 text-[0.78rem] font-extrabold tracking-[0.02em] transition sm:px-4 sm:text-[0.85rem] ${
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
              onFiles={(next) => setFiles(next)}
              onNotice={showNotice}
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

function EventsTab({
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
  const [query, setQuery] = useState('')
  const [month, setMonth] = useState('all')
  const [visibility, setVisibility] = useState<'all' | 'visibili' | 'nascosti'>('all')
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
    out.sort(
      (a, b) =>
        (a.event.inizio || '').localeCompare(b.event.inizio || '') ||
        (a.event.titolo || '').localeCompare(b.event.titolo || '', 'it'),
    )
    return out
  }, [files])

  const months = useMemo(() => {
    const set = new Set<string>()
    for (const f of files) {
      const m = f.name.match(/^eventi-(\d{4})-(\d{2})\.csv$/)
      if (m) set.add(`${m[1]}-${m[2]}`)
    }
    const list = [...set].sort()
    return list
  }, [files])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allRows.filter(({ event }) => {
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
  }, [allRows, query, month, visibility])

  useEffect(() => {
    setPage(1)
  }, [query, month, visibility])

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
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end">
          <label className="relative col-span-2 min-w-0 sm:col-span-1 sm:flex-1">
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
              className={`${inputCls} pl-9`}
            />
          </label>
          <label className="sm:w-44">
            <span className="sr-only">Mese</span>
            <select value={month} onChange={(e) => setMonth(e.target.value)} className={inputCls}>
              <option value="all">Tutti i mesi</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:w-40">
            <span className="sr-only">Visibilità</span>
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
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.76rem] font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <Filter size={13} aria-hidden />
            {filtered.length} eventi su {allRows.length}
          </span>
          {months.length > 0 && <span>File mensili: {months.length}</span>}
        </p>
      </div>

      {visibleRows.length === 0 ? (
        <div className="ink-box mt-4 p-6 text-center">
          <p className="font-display text-xl font-black text-ink">Nessun evento trovato</p>
          <p className="mt-1 text-sm text-ink-soft">Cambia ricerca o filtri, oppure crea un nuovo evento.</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {visibleRows.map(({ event, file }) => {
            const key = rowKey(event)
            const isVisible = event.visibile === 'si'
            return (
              <li
                key={key}
                className="ink-box-sm flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-3.5"
              >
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
                  </div>
                  <p className="mt-1 font-display text-[1.12rem] leading-tight font-black text-ink">
                    {event.titolo || '(senza titolo)'}
                  </p>
                  <p className="mt-0.5 text-[0.8rem] font-semibold text-ink-soft">
                    {displayWhen(event.inizio)}
                    {event.luogo ? ` · ${event.luogo}` : ''}
                  </p>
                  {event.descrizione && (
                    <p className="mt-1 line-clamp-2 text-[0.8rem] leading-snug text-ink-soft">{event.descrizione}</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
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
              `${wasEdit ? 'Evento aggiornato' : 'Evento creato'}: ${res.event.titolo} (${monthFileOf(res.event.inizio) || 'file mensile'}).`,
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

  const set = <K extends keyof CsvEvent>(key: K, value: CsvEvent[K]) =>
    setRow((prev) => ({ ...prev, [key]: value }))

  const targetMonth = monthFileOf(row.inizio)
  const originalMonth = original ? monthFileOf(original.inizio) : null
  const movesMonth = Boolean(isEdit && targetMonth && originalMonth && targetMonth !== originalMonth)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setServerError(null)
    const next = normalizeEvent(row)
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
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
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
          <Field label="Inizio" hint="AAAA-MM-GG oppure AAAA-MM-GGTHH:MM:SSZ (UTC)">
            <input
              type="text"
              required
              value={row.inizio}
              onChange={(e) => set('inizio', e.target.value)}
              className={inputCls}
              placeholder="2026-08-14T18:00:00Z"
            />
          </Field>
          <Field label="Fine" hint="Opzionale; per eventi tutto il giorno è esclusiva">
            <input
              type="text"
              value={row.fine}
              onChange={(e) => set('fine', e.target.value)}
              className={inputCls}
              placeholder="2026-08-16"
            />
          </Field>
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
          <Field label="Locandina" hint="Percorso o URL dell'immagine, se esiste">
            <input
              type="text"
              value={row.locandina}
              onChange={(e) => set('locandina', e.target.value)}
              className={inputCls}
            />
          </Field>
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
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-ink/10 py-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              checked={row.visibile === 'si'}
              onChange={(e) => set('visibile', e.target.checked ? 'si' : 'no')}
              className="h-4 w-4 accent-vermiglio"
            />
            Visibile sul cartellone
          </label>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              checked={row.tutto_giorno === 'si'}
              onChange={(e) => set('tutto_giorno', e.target.checked ? 'si' : '')}
              className="h-4 w-4 accent-vermiglio"
            />
            Tutto il giorno
          </label>
        </div>

        <p className="text-[0.78rem] leading-snug text-ink-soft">
          {targetMonth ? (
            <>
              Verrà salvato in <strong className="text-ink">{targetMonth}</strong>
              {movesMonth && originalMonth && (
                <> (spostato da {originalMonth}).</>
              )}
            </>
          ) : (
            'Scrivi una data di inizio valida per scegliere il file mensile.'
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
          <button type="submit" disabled={saving} className={btnPrimary}>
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
