// Client dell'ufficio CSV e fonti: parla con /api/admin-events.
// In locale risponde il middleware Vite, in produzione la funzione Vercel.
import type { FontiConfig } from './fontiConfig'
import type { CsvEvent } from './eventsCsv'
import type { ChangelogEntry } from './changelog'

export class AdminApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export interface AdminSession {
  authenticated: boolean
  configured: boolean
  writable: boolean
  mode: 'local' | 'github'
  totpRequired?: boolean
  totpConfigured?: boolean
  totpError?: string
  repo?: string
  branch?: string
  readOnlyReason?: string
  error?: string
}

export interface AdminSecurityInfo {
  passwordConfigured: boolean
  totpConfigured: boolean
  totpRequired: boolean
  totpInvalid: boolean
  totpSource: '' | 'site' | 'env'
  totpCanManage: boolean
  totpStoreAvailable: boolean
  totpError?: string
  sessionDays: number
}

export interface TotpGenerated {
  ok: true
  secret: string
  otpauthUrl: string
  setupToken: string
  stepSeconds: number
  digits: number
  algorithm: string
}

export interface AdminFile {
  name: string
  content: string
}

export interface CommitInfo {
  local?: boolean
  commitSha?: string
  commitUrl?: string
  branch?: string
  files?: string[]
  message?: string
  at?: string
}

export interface AdminData {
  mode: 'local' | 'github'
  writable: boolean
  files: AdminFile[]
  fonti: FontiConfig
}

export interface SaveEventResponse {
  ok: true
  files: AdminFile[]
  event: CsvEvent
  replaced: { id: string; inizio: string } | null
  poster?: { name: string; path: string; width: number; height: number; bytes: number }
  posterExtra?: { name: string; path: string; width: number; height: number; bytes: number }
  commit: CommitInfo
}

export interface DeleteEventResponse {
  ok: true
  files: AdminFile[]
  deleted: CsvEvent
  commit: CommitInfo
}

export interface SaveCsvResponse {
  ok: true
  files: AdminFile[]
  commit: CommitInfo | null
  unchanged?: boolean
}

export interface SaveFontiResponse {
  ok: true
  fonti: FontiConfig
  commit: CommitInfo | null
  unchanged?: boolean
}

export interface SaveChangelogEntryResponse {
  ok: true
  entry: ChangelogEntry
  entries: ChangelogEntry[]
  commit: CommitInfo | null
  unchanged?: boolean
}

export interface InstagramStatus {
  configured: boolean
  missing: string[]
  account: string
}

export interface InstagramSeriesEvent {
  id: string
  titolo: string
  inizio: string
  fine: string
  tutto_giorno: string
  luogo: string
  descrizione: string
}

export interface InstagramPreviewResponse {
  ok: true
  mode?: 'card' | 'carousel'
  posterCount?: number
  posterOrder?: number[]
  images?: Array<{ dataUrl: string; width: number; height: number }>
  series?: InstagramSeriesEvent[]
  existingPostUrl?: string
  checkedInstagramProfile?: boolean
  checkedPostsCount?: number
  dataUrl: string
  width: number
  height: number
  kicker?: string
  banner?: string
  address?: string
  source?: string
}

export interface InstagramPublishResponse {
  ok: true
  account: string
  mediaId: string
  permalink?: string
  imageUrl?: string
  imageUrls?: string[]
  mode?: 'card' | 'carousel'
  posterCount?: number
  recorded?: boolean
  recordedCount?: number
  recordWarning?: string
  publishedAt?: string
}

export async function adminApi<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch('/api/admin-events', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    })
  } catch {
    throw new AdminApiError('Server dell\'ufficio non raggiungibile. Controlla la connessione e riprova.', 0)
  }
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  const record = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  if (!res.ok) {
    const fallback =
      res.status === 404
        ? 'Ufficio CSV non disponibile su questo indirizzo: aprilo in locale (npm run dev) o su yammit.app.'
        : `Errore del server (${res.status}).`
    throw new AdminApiError(typeof record.error === 'string' && record.error ? record.error : fallback, res.status)
  }
  if (!record || typeof record !== 'object') {
    throw new AdminApiError('Risposta non valida dal server dell\'ufficio.', 502)
  }
  return record as T
}

export function isSessionAction(action: string): boolean {
  return action === 'session' || action === 'login' || action === 'logout'
}
