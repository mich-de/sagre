// Lettura/scrittura dei CSV eventi (separatore ';', CRLF, quoting minimale).
// Stesso formato di scripts/build-events.mjs: qui pero' serve anche a
// riscrivere i file dall'admin, senza cambiare righe che non sono state toccate.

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
]

export const CSV_FILE_RE = /^eventi-(\d{4})-(\d{2})\.csv$/
export const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
export const DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)?$/

export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  text = String(text ?? '').replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ';') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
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

function needsQuote(value) {
  return /[;"\r\n]/.test(value) || /^\s|\s$/.test(value)
}

export function serializeCsvField(value) {
  const s = value == null ? '' : String(value)
  return needsQuote(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function serializeCsv(rows, headers = EVENT_HEADERS) {
  return rows.map((row) => headers.map((_, i) => serializeCsvField(row[i] ?? '')).join(';')).join('\r\n') + '\r\n'
}

/** Righe oggetto -> CSV completo di intestazione. */
export function serializeEventRows(rows) {
  return serializeCsv([EVENT_HEADERS, ...rows.map((row) => EVENT_HEADERS.map((h) => row[h] ?? ''))])
}

/** Testo CSV -> { headers, rows: oggetti, headerOk }. */
export function parseEventsCsv(text) {
  const matrix = parseCsv(text)
  if (matrix.length === 0) return { headers: [], rows: [], headerOk: false }
  const headers = matrix[0].map((h) => h.trim())
  // Compatibilità: i CSV vecchi senza locandine_extra restano validi.
  const headerOk =
    (headers.length === EVENT_HEADERS.length || headers.length === EVENT_HEADERS.length - 1) &&
    headers.every((h, i) => EVENT_HEADERS[i] === h)
  const rows = matrix.slice(1).map((r) => Object.fromEntries(EVENT_HEADERS.map((h, i) => [h, r[i] ?? ''])))
  return { headers, rows, headerOk }
}

export function rowKey(row) {
  return `${row.id}|${row.inizio}`
}

export function monthFileOf(inizio) {
  const m = String(inizio || '').match(/^(\d{4})-(\d{2})/)
  if (!m) return null
  return `eventi-${m[1]}-${m[2]}.csv`
}

export function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function generateEventId() {
  const stamp = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 7)
  return `csv-${stamp}-${rand}`
}

export function normalizeEvent(input) {
  const pick = (k) => (input && input[k] != null ? String(input[k]) : '')
  const row = {}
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

export function validateEvent(row) {
  const errors = []
  if (!row.id) errors.push('ID mancante.')
  else if (!ID_RE.test(row.id)) errors.push('ID non valido: usa solo lettere, numeri, punto, trattino o underscore.')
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

/** Controlla l'intero archivio: header, righe, doppioni id+inizio, id ripetuti. */
export function validateEventsFiles(files) {
  const errors = []
  const seen = new Map()
  const ids = new Map()
  for (const file of files) {
    const parsed = parseEventsCsv(file.content)
    if (!parsed.headerOk) {
      errors.push(`${file.name}: intestazione non valida (attesa: ${EVENT_HEADERS.join(';')}).`)
      continue
    }
    parsed.rows.forEach((raw, index) => {
      const row = normalizeEvent(raw)
      const line = index + 2
      for (const msg of validateEvent(row)) errors.push(`${file.name} riga ${line}: ${msg}`)
      if (row.id && row.titolo && row.inizio) {
        const k = rowKey(row)
        if (seen.has(k)) errors.push(`${file.name} riga ${line}: doppione di ${k} (gia' in ${seen.get(k)}).`)
        else seen.set(k, file.name)
        if (ids.has(row.id)) errors.push(`${file.name} riga ${line}: ID "${row.id}" gia' usato in ${ids.get(row.id)}.`)
        else ids.set(row.id, file.name)
      }
    })
  }
  return errors
}
