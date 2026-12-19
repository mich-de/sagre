// Lettura, scrittura e validazione dei CSV eventi lato browser.
// Stesso formato di scripts/build-events.mjs e di api/_csv.mjs:
// separatore ';', virgolette solo quando servono, righe CRLF.
// L'editor admin mostra subito gli errori; il server li ricontrolla comunque
// prima di salvare.

import type { CalendarEvent } from './googleCalendar'

export const EVENT_HEADERS = [
  'id',
  'titolo',
  'inizio',
  'fine',
  'tutto_giorno',
  'luogo',
  'descrizione',
  'locandina',
  'creato',
  'aggiornato',
  'visibile',
  'auto_ai',
  'locandine_extra',
] as const

export type EventField = (typeof EVENT_HEADERS)[number]
export type CsvEvent = Record<EventField, string>

export const CSV_FILE_RE = /^eventi-(\d{4})-(\d{2})\.csv$/
export const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
export const DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)?$/

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const clean = String(text ?? '').replace(/^\uFEFF/, '')
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (quoted) {
      if (c === '"') {
        if (clean[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ';') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.some((f) => f !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f !== '')) rows.push(row)
  return rows
}

function needsQuote(value: string): boolean {
  return /[;"\r\n]/.test(value) || /^\s|\s$/.test(value)
}

export function serializeCsvField(value: string): string {
  const s = value == null ? '' : String(value)
  return needsQuote(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function serializeCsv(rows: string[][]): string {
  return rows.map((row) => EVENT_HEADERS.map((_, i) => serializeCsvField(row[i] ?? '')).join(';')).join('\r\n') + '\r\n'
}

export function serializeEventRows(rows: CsvEvent[]): string {
  return serializeCsv([[...EVENT_HEADERS], ...rows.map((row) => EVENT_HEADERS.map((h) => row[h] ?? ''))])
}

export function parseEventsCsv(text: string): { headers: string[]; rows: CsvEvent[]; headerOk: boolean } {
  const matrix = parseCsv(text)
  if (matrix.length === 0) return { headers: [], rows: [], headerOk: false }
  const headers = matrix[0].map((h) => h.trim())
  // Compatibilità: i CSV vecchi senza locandine_extra restano validi.
  const headerOk =
    (headers.length === EVENT_HEADERS.length || headers.length === EVENT_HEADERS.length - 1) &&
    headers.every((h, i) => EVENT_HEADERS[i] === h)
  const rows = matrix.slice(1).map((r) => Object.fromEntries(EVENT_HEADERS.map((h, i) => [h, r[i] ?? ''])) as CsvEvent)
  return { headers, rows, headerOk }
}

export function emptyEvent(): CsvEvent {
  return {
    id: '',
    titolo: '',
    inizio: '',
    fine: '',
    tutto_giorno: '',
    luogo: '',
    descrizione: '',
    locandina: '',
    creato: '',
    aggiornato: '',
    visibile: 'si',
    auto_ai: '',
    locandine_extra: '',
  }
}

export function rowKey(row: Pick<CsvEvent, 'id' | 'inizio'>): string {
  return `${row.id}|${row.inizio}`
}

export function monthFileOf(inizio: string): string | null {
  const m = String(inizio || '').match(/^(\d{4})-(\d{2})/)
  if (!m) return null
  return `eventi-${m[1]}-${m[2]}.csv`
}

export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function generateEventId(): string {
  const stamp = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 7)
  return `csv-${stamp}-${rand}`
}

export function normalizeEvent(input: Partial<CsvEvent> | Record<string, unknown>): CsvEvent {
  const pick = (k: EventField) => {
    const value = (input as Record<string, unknown>)[k]
    return value != null ? String(value) : ''
  }
  const row = {} as CsvEvent
  for (const h of EVENT_HEADERS) row[h] = pick(h)
  row.id = row.id.trim()
  row.titolo = row.titolo.trim()
  row.inizio = row.inizio.trim()
  row.fine = row.fine.trim()
  row.tutto_giorno = row.tutto_giorno.trim().toLowerCase()
  if (row.tutto_giorno === 'no' || row.tutto_giorno === 'false') row.tutto_giorno = ''
  if (row.tutto_giorno === 'true') row.tutto_giorno = 'si'
  row.luogo = row.luogo.trim()
  row.descrizione = row.descrizione.replace(/\r\n/g, '\n').trim()
  row.locandina = row.locandina.trim()
  row.creato = row.creato.trim()
  row.aggiornato = row.aggiornato.trim()
  row.visibile = row.visibile.trim().toLowerCase()
  if (row.visibile === 'true') row.visibile = 'si'
  if (row.visibile === 'false' || row.visibile === '') row.visibile = 'no'
  row.auto_ai = row.auto_ai.trim()
  row.locandine_extra = (row.locandine_extra || '').split('|').map((x) => x.trim()).filter(Boolean).join('|')
  return row
}

export function validateEvent(row: CsvEvent, options: { allowEmptyId?: boolean } = {}): string[] {
  const errors: string[] = []
  if (!row.id) {
    if (!options.allowEmptyId) errors.push('ID mancante.')
  } else if (!ID_RE.test(row.id)) {
    errors.push('ID non valido: usa solo lettere, numeri, punto, trattino o underscore.')
  }
  if (!row.titolo) errors.push('Titolo mancante.')
  if (!row.inizio) errors.push('Data di inizio mancante.')
  else if (!DATE_RE.test(row.inizio)) errors.push('Data di inizio non valida (usa AAAA-MM-GG oppure AAAA-MM-GGTHH:MM:SSZ).')
  else if (Number.isNaN(new Date(row.inizio).getTime())) errors.push('Data di inizio non interpretabile.')
  if (row.fine) {
    if (!DATE_RE.test(row.fine) || Number.isNaN(new Date(row.fine).getTime())) {
      errors.push('Data di fine non valida.')
    } else if (row.inizio && !Number.isNaN(new Date(row.inizio).getTime()) && new Date(row.fine) < new Date(row.inizio)) {
      errors.push('La data di fine e\' precedente alla data di inizio.')
    }
  }
  if (row.tutto_giorno && row.tutto_giorno !== 'si') errors.push('Tutto il giorno accetta solo "si" o vuoto.')
  if (row.visibile && row.visibile !== 'si' && row.visibile !== 'no') errors.push('Visibile accetta solo "si" o "no".')
  if (row.auto_ai && Number.isNaN(new Date(row.auto_ai).getTime())) errors.push('auto_ai non e\' una data ISO valida.')
  if ((row.locandine_extra || '').split('|').filter(Boolean).length > 3) errors.push('Massimo 3 locandine extra (4 in totale).')
  return errors
}

export function displayWhen(inizio: string): string {
  const raw = String(inizio || '').trim()
  if (!raw) return '—'
  const [datePart, timePart] = raw.split('T')
  if (!timePart) return datePart
  const utc = /Z$|[+-]\d{2}:\d{2}$/.test(timePart)
  return `${datePart} · ${timePart.slice(0, 5)}${utc && raw.endsWith('Z') ? ' UTC' : ''}`
}

/** Evento del cartellone (CalendarEvent) nel formato riga CSV, per le azioni
 *  dell'ufficio che ritrovano l'evento su id e inizio (es. post Instagram). */
export function csvEventFromCalendar(event: CalendarEvent, poster?: string | null): CsvEvent {
  return normalizeEvent({
    id: event.id,
    titolo: event.title,
    inizio: event.start,
    fine: event.end && event.end !== event.start ? event.end : '',
    tutto_giorno: event.allDay ? 'si' : '',
    luogo: event.location || '',
    descrizione: event.description || '',
    locandina: poster ?? event.photoUrl ?? '',
    creato: event.created || '',
    aggiornato: event.updated || '',
    visibile: 'si',
    auto_ai: event.autoAi || '',
    locandine_extra: (event.photoUrls || []).slice(1).map((u) => u.replace(/^https:\/\/mich-de\.github\.io\/sagre\//, '').replace(/^\/(?:sagre\/)?/, '')).join('|'),
  })
}
