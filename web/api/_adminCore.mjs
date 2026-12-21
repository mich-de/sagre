// Azioni dell'ufficio CSV: leggere, modificare, eliminare eventi e fonti.
// Non conosce GitHub ne' il filesystem: riceve uno storage con
// listCsvFiles(), readTextFile() e commitFiles(). Lo usano sia la funzione
// Vercel (storage GitHub) sia il dev server Vite (storage locale).

import {
  CSV_FILE_RE,
  parseEventsCsv,
  serializeEventRows,
  normalizeEvent,
  validateEvent,
  validateEventsFiles,
  monthFileOf,
  rowKey,
  nowIso,
  generateEventId,
} from './_csv.mjs'
import { validatePosterBase64, posterBaseName, posterVersion, slugifyPoster } from './_poster.mjs'

export const FONTI_CATEGORIES = [
  'comuni',
  'comunita',
  'hotel-locali',
  'organizzatori',
  'portali',
  'siti',
  'profili',
]
export const FONTI_PLATFORMS = ['instagram', 'facebook', 'tiktok', 'youtube', 'web']

const emptyFonti = () => ({ version: 1, sources: [], aliases: [] })

class AdminError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

export function sanitizeFontiConfig(input) {
  const errors = []
  const src = input && typeof input === 'object' ? input : {}
  const rawSources = Array.isArray(src.sources) ? src.sources : []
  const rawAliases = Array.isArray(src.aliases) ? src.aliases : []
  if (rawSources.length > 2000) errors.push('Troppe fonti (massimo 2000).')
  if (rawAliases.length > 500) errors.push('Troppi raggruppamenti (massimo 500).')

  const seenIds = new Set()
  const sources = rawSources.map((raw, i) => {
    const s = raw && typeof raw === 'object' ? raw : {}
    const platform = String(s.platform || 'instagram').trim().toLowerCase()
    const category = String(s.category || 'profili').trim()
    const name = String(s.name || '').trim()
    if (!FONTI_PLATFORMS.includes(platform)) errors.push(`Fonte ${i + 1}: piattaforma non valida.`)
    if (!FONTI_CATEGORIES.includes(category)) errors.push(`Fonte ${i + 1}${name ? ` (${name})` : ''}: categoria non valida.`)
    if (!name) errors.push(`Fonte ${i + 1}: nome mancante.`)

    let handle = String(s.handle || '').trim().replace(/^@+/, '')
    let url = String(s.url || '').trim()
    let detail = String(s.detail || '').trim()
    if (platform === 'web') {
      if (!url) errors.push(`Fonte ${i + 1}${name ? ` (${name})` : ''}: URL mancante.`)
      else if (!/^https?:\/\//i.test(url)) url = `https://${url}`
      if (url) {
        try {
          new URL(url)
        } catch {
          errors.push(`Fonte ${i + 1}${name ? ` (${name})` : ''}: URL non valido.`)
        }
      }
      handle = ''
    } else {
      if (!handle) errors.push(`Fonte ${i + 1}${name ? ` (${name})` : ''}: handle mancante.`)
      else if (!/^[A-Za-z0-9._-]+$/.test(handle)) errors.push(`Fonte ${i + 1}${name ? ` (${name})` : ''}: handle non valido.`)
      url = ''
    }
    let id = String(s.id || '').trim() || `${platform}-${slugify(handle || name || `fonte-${i + 1}`)}`
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) id = slugify(id) || `fonte-${i + 1}`
    let unique = id
    let n = 2
    while (seenIds.has(unique)) unique = `${id}-${n++}`
    id = unique
    seenIds.add(id)
    return {
      id,
      name,
      detail: detail || undefined,
      category,
      platform,
      ...(platform === 'web' ? { url } : { handle }),
      town: String(s.town || '').trim(),
      keywords: String(s.keywords || '').trim(),
      label: String(s.label || '').trim(),
      ...(s.linkByName ? { linkByName: true } : {}),
      ...(slugify(s.group) ? { group: slugify(s.group) } : {}),
    }
  })

  const aliases = rawAliases.map((raw, i) => {
    const a = raw && typeof raw === 'object' ? raw : {}
    const tokens = (Array.isArray(a.tokens) ? a.tokens : String(a.tokens || '').split(/[,\s]+/))
      .map((t) => String(t || '').trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean)
    const name = String(a.name || '').trim()
    const category = String(a.category || '').trim()
    if (tokens.length === 0) errors.push(`Raggruppamento ${i + 1}: serve almeno un token/alias.`)
    if (!name && tokens.length > 0) errors.push(`Raggruppamento ${i + 1} (${tokens[0]}): nome mancante.`)
    if (category && !FONTI_CATEGORIES.includes(category)) {
      errors.push(`Raggruppamento ${i + 1}${name ? ` (${name})` : ''}: categoria non valida.`)
    }
    return {
      tokens,
      name,
      ...(category ? { category } : {}),
      town: String(a.town || '').trim(),
      query: String(a.query || '').trim(),
    }
  })

  if (errors.length > 0) throw new AdminError(errors.join(' '))
  return { version: 1, sources, aliases }
}

function parseFonti(text) {
  if (!text || !String(text).trim()) return emptyFonti()
  try {
    const raw = JSON.parse(text)
    const sources = Array.isArray(raw.sources) ? raw.sources : []
    const aliases = Array.isArray(raw.aliases) ? raw.aliases : []
    return { version: 1, sources, aliases }
  } catch {
    return emptyFonti()
  }
}

export const CHANGELOG_LANGS = ['it', 'en', 'es', 'pt']
const CHANGELOG_TITLE_MAX = 220
const CHANGELOG_TEXT_MAX = 1600
const CHANGELOG_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/

/** Controlla un post «Novità» del changelog (data ISO, titolo e testo per lingua). */
export function sanitizeChangelogEntry(input) {
  const errors = []
  const raw = input && typeof input === 'object' ? input : {}
  const date = String(raw.date || '').trim()
  if (!CHANGELOG_DATE_RE.test(date) || Number.isNaN(Date.parse(date))) {
    errors.push('Data e ora del post non valide.')
  }
  const clean = (field, max, label) => {
    const src = raw[field] && typeof raw[field] === 'object' ? raw[field] : {}
    const out = {}
    for (const lang of CHANGELOG_LANGS) {
      const value = String(src[lang] ?? '').replace(/\r\n/g, '\n').trim()
      if (value.length > max) errors.push(`${label} in ${lang}: troppo lungo (massimo ${max} caratteri).`)
      if (value) out[lang] = value
    }
    if (!out.it) errors.push(`${label} in italiano mancante.`)
    return out
  }
  const title = clean('title', CHANGELOG_TITLE_MAX, 'Titolo')
  const text = clean('text', CHANGELOG_TEXT_MAX, 'Testo')
  if (errors.length > 0) throw new AdminError(errors.join(' '))
  return { date, text, title, type: 'novita' }
}


const INSTAGRAM_POST_RE = /https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[A-Za-z0-9_-]+\/?/i
// Riconosce solo i permalink registrati da @yammit.app ("Post Instagram: https://..."),
// non i link "Fonte: Instagram @organizzatore https://..." presenti nella descrizione.
const PUBLISHED_INSTAGRAM_POST_RE =
  /(?:^|[\r\n])\s*Post\s+Instagram(?:\s+@?yammit\.app)?\s*:\s*(https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[A-Za-z0-9_-]+\/?)/i

export function instagramPostUrl(row) {
  return String(row?.descrizione || '').match(PUBLISHED_INSTAGRAM_POST_RE)?.[1] || ''
}

function posterSetKey(row) {
  const posters = [row.locandina, ...String(row.locandine_extra || '').split('|')]
    .map((x) => String(x || '').trim().split(/[?#]/)[0])
    .filter(Boolean)
  return [...new Set(posters)].sort().join('|')
}

function placeKey(row) {
  return String(row.luogo || '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function createAdminActions({ storage, mode = 'github', writable = true }) {
  const guardWrite = () => {
    if (!writable) throw new AdminError('Archivio in sola lettura: manca il token GitHub sul server.', 503)
  }

  async function loadFiles() {
    const listed = await storage.listCsvFiles()
    return listed
      .filter((f) => CSV_FILE_RE.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((f) => ({
        name: f.name,
        content: f.content,
        bom: f.content.startsWith('\uFEFF'),
        sha: f.sha,
      }))
  }

  function publicFiles(files) {
    return files.map((f) => ({ name: f.name, content: f.content }))
  }

  async function commit(message, changes) {
    if (Object.keys(changes).length === 0) throw new AdminError('Nessuna modifica da salvare.')
    const result = await storage.commitFiles(message, changes)
    return result || {}
  }

  async function loadFonti() {
    const text = await storage.readTextFile('data/fonti.json')
    return parseFonti(text)
  }

  async function getData() {
    const [files, fonti] = await Promise.all([loadFiles(), loadFonti()])
    return { mode, writable, files: publicFiles(files), fonti }
  }

  async function saveEvent(payload) {
    guardWrite()
    const input = payload?.event || {}
    const original = payload?.original || null
    const files = await loadFiles()
    const byName = new Map(files.map((f) => [f.name, f]))
    const now = nowIso()

    let existing = null
    let existingFile = null
    if (original && original.id && original.inizio) {
      const originalKey = `${original.id}|${original.inizio}`
      for (const f of files) {
        const row = parseEventsCsv(f.content).rows.find((r) => rowKey(normalizeEvent(r)) === originalKey)
        if (row) {
          existing = normalizeEvent(row)
          existingFile = f
          break
        }
      }
      if (!existing) throw new AdminError('Evento da modificare non trovato nell\'archivio: ricarica i dati.', 409)
    }

    const row = normalizeEvent(input)
    if (!row.id) row.id = generateEventId()
    if (existing) row.creato = existing.creato || row.creato || now
    else row.creato = row.creato || now
    row.aggiornato = now

    const errors = validateEvent(row)
    if (errors.length > 0) throw new AdminError(errors.join(' '))

    const targetName = monthFileOf(row.inizio)
    if (!CSV_FILE_RE.test(targetName || '')) throw new AdminError('Data di inizio non valida per scegliere il file mensile.')

    // Controllo doppioni su tutto l'archivio, escludendo la riga originale.
    const originalKey = existing ? rowKey(existing) : null
    const allRows = []
    for (const f of files) {
      const parsed = parseEventsCsv(f.content)
      for (const r of parsed.rows) {
        const nr = normalizeEvent(r)
        if (originalKey && rowKey(nr) === originalKey) continue
        allRows.push(nr)
      }
    }
    const newKey = rowKey(row)
    if (allRows.some((r) => rowKey(r) === newKey)) {
      throw new AdminError(`Esiste già un evento con lo stesso ID e la stessa data di inizio (${newKey}).`, 409)
    }
    if (allRows.some((r) => r.id === row.id)) {
      throw new AdminError(`L'ID "${row.id}" è già usato da un altro evento.`, 409)
    }
    allRows.push(row)

    // Locandine nuove (copertina e/o seconda): file posters-src/<nome>.webp.b64
    // e colonne locandina/locandine_extra nello stesso commit dell'evento.
    const posterChanges = {}
    let posterUploaded = null
    const taken = new Set()
    for (const r of allRows) {
      if (r === row) continue
      for (const value of [r.locandina, ...String(r.locandine_extra || '').split('|')]) {
        const m = String(value || '').match(/(?:^|\/)posters\/([^/?#]+)\.webp/i)
        if (m) taken.add(m[1].toLowerCase())
      }
    }
    const uploadPoster = (raw, suffix) => {
      let poster
      try {
        poster = validatePosterBase64(typeof raw === 'string' ? raw : raw?.base64)
      } catch (err) {
        throw new AdminError(err instanceof Error ? err.message : 'Locandina non valida.')
      }
      const base = posterBaseName(row.titolo, row.inizio) + suffix
      let name = base
      if (taken.has(name)) {
        const idSuffix = slugifyPoster(row.id).slice(-6)
        name = idSuffix ? `${base}-${idSuffix}` : `${base}-2`
        let n = 2
        while (taken.has(name)) name = `${base}-${idSuffix || 'v'}-${n++}`
      }
      taken.add(name)
      posterChanges[`posters-src/${name}.webp.b64`] = poster.base64
      return { name, path: `posters/${name}.webp?v=${posterVersion()}`, width: poster.width, height: poster.height, bytes: poster.bytes }
    }
    if (payload?.poster != null && payload.poster !== '') {
      posterUploaded = uploadPoster(payload.poster, '')
      row.locandina = posterUploaded.path
    }
    let posterExtraUploaded = null
    if (payload?.posterExtra != null && payload.posterExtra !== '') {
      posterExtraUploaded = uploadPoster(payload.posterExtra, '-2')
      const rest = String(row.locandine_extra || '').split('|').map((x) => x.trim()).filter(Boolean)
      row.locandine_extra = [posterExtraUploaded.path, ...rest].slice(0, 3).join('|')
    }

    const changes = {}
    const nextFiles = files.map((f) => ({ ...f }))

    // 1. Rimuovi la riga originale dal suo file (se esisteva).
    if (existing && existingFile) {
      const parsed = parseEventsCsv(existingFile.content)
      const kept = parsed.rows.map(normalizeEvent).filter((r) => rowKey(r) !== originalKey)
      const nextContent = (existingFile.bom ? '\uFEFF' : '') + serializeEventRows(kept)
      const nextFile = nextFiles.find((f) => f.name === existingFile.name)
      nextFile.content = nextContent
    }

    // 2. Aggiungi/sostituisci nel file del mese di inizio.
    let target = nextFiles.find((f) => f.name === targetName)
    if (!target) {
      target = { name: targetName, content: '', bom: false }
      nextFiles.push(target)
      nextFiles.sort((a, b) => a.name.localeCompare(b.name))
    }
    const targetParsed = parseEventsCsv(target.content)
    const targetRows = (targetParsed.headerOk ? targetParsed.rows.map(normalizeEvent) : [])
      .filter((r) => !(existing && rowKey(r) === originalKey))
    targetRows.push(row)
    targetRows.sort((a, b) => `${a.inizio}|${a.id}`.localeCompare(`${b.inizio}|${b.id}`))
    target.content = (target.bom ? '\uFEFF' : '') + serializeEventRows(targetRows)

    // 3. Solo i file davvero cambiati finiscono nel commit.
    for (const f of nextFiles) {
      const old = byName.get(f.name)
      const oldContent = old ? old.content : null
      if (f.content !== oldContent) changes[`data/${f.name}`] = f.content
    }
    Object.assign(changes, posterChanges)

    const verb = existing ? 'aggiorna' : 'nuovo'
    const commitResult = await commit(`YammIT! ufficio CSV: ${verb} "${row.titolo}"`, changes)
    return {
      ok: true,
      files: publicFiles(nextFiles),
      event: row,
      replaced: existing ? { id: existing.id, inizio: existing.inizio } : null,
      ...(posterUploaded ? { poster: posterUploaded } : {}),
      ...(posterExtraUploaded ? { posterExtra: posterExtraUploaded } : {}),
      commit: commitResult,
    }
  }

  async function deleteEvent(payload) {
    guardWrite()
    const id = String(payload?.id || '').trim()
    const inizio = String(payload?.inizio || '').trim()
    if (!id) throw new AdminError('ID evento mancante.')
    const files = await loadFiles()
    const changes = {}
    let found = null
    const nextFiles = files.map((f) => {
      const parsed = parseEventsCsv(f.content)
      if (!parsed.headerOk) return f
      const rows = parsed.rows.map(normalizeEvent)
      const kept = rows.filter((r) => !(r.id === id && (!inizio || r.inizio === inizio)))
      if (kept.length === rows.length) return f
      found = rows.find((r) => r.id === id && (!inizio || r.inizio === inizio)) || null
      const content = (f.bom ? '\uFEFF' : '') + serializeEventRows(kept)
      changes[`data/${f.name}`] = content
      return { ...f, content }
    })
    if (!found) throw new AdminError('Evento non trovato: potrebbe essere già stato eliminato.', 404)
    const commitResult = await commit(`YammIT! ufficio CSV: elimina "${found.titolo}"`, changes)
    return { ok: true, files: publicFiles(nextFiles), deleted: found, commit: commitResult }
  }

  async function saveCsvFile(payload) {
    guardWrite()
    const name = String(payload?.name || '').trim()
    if (!CSV_FILE_RE.test(name)) throw new AdminError('Nome file non valido: usa eventi-AAAA-MM.csv.')
    let content = String(payload?.content ?? '')
    if (!content.trim()) throw new AdminError('Il file è vuoto.')
    content = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    if (!content.endsWith('\n')) content += '\n'
    content = content.replace(/\n/g, '\r\n')

    const files = await loadFiles()
    const previous = files.find((f) => f.name === name)
    const bom = previous ? previous.bom : false
    const candidate = { name, content: (bom ? '\uFEFF' : '') + content }
    const allFiles = [...files.filter((f) => f.name !== name), candidate].sort((a, b) => a.name.localeCompare(b.name))

    const errors = validateEventsFiles(allFiles)
    if (errors.length > 0) throw new AdminError(errors.slice(0, 12).join(' ') + (errors.length > 12 ? ` … e altri ${errors.length - 12} errori.` : ''))

    // Convenzione archivio: ogni riga sta nel file del mese del suo inizio.
    const month = name.slice(7, 14)
    parseEventsCsv(content).rows.forEach((raw, i) => {
      const row = normalizeEvent(raw)
      if (row.inizio && !row.inizio.startsWith(month)) {
        errors.push(`${name} riga ${i + 2}: inizio ${row.inizio} fuori dal mese ${name.slice(7, 14)}.`)
      }
    })
    if (errors.length > 0) {
      const onlyMonth = errors.filter((e) => e.includes('fuori dal mese'))
      throw new AdminError(onlyMonth.slice(0, 8).join(' ') + (onlyMonth.length > 8 ? ` … e altri ${onlyMonth.length - 8}.` : ''))
    }

    const oldContent = previous ? previous.content : null
    if (oldContent === candidate.content) return { ok: true, files: publicFiles(files), commit: null, unchanged: true }
    const commitResult = await commit(`YammIT! ufficio CSV: aggiorna ${name}`, { [`data/${name}`]: candidate.content })
    return { ok: true, files: publicFiles(allFiles), commit: commitResult }
  }

  async function saveFonti(payload) {
    guardWrite()
    const config = sanitizeFontiConfig(payload?.config)
    const content = JSON.stringify(config, null, 2) + '\n'
    const previous = await storage.readTextFile('data/fonti.json')
    if (previous === content) return { ok: true, fonti: config, commit: null, unchanged: true }
    const commitResult = await commit('YammIT! ufficio fonti: aggiorna elenco fonti e raggruppamenti', {
      'data/fonti.json': content,
    })
    return { ok: true, fonti: config, commit: commitResult }
  }

  async function saveChangelogEntry(payload) {
    guardWrite()
    const original = payload?.original && typeof payload.original === 'object' ? payload.original : {}
    const originalDate = String(original.date || '').trim()
    const originalTitle = String(original.titleIt || '').trim()
    const entry = sanitizeChangelogEntry(payload?.entry)
    const previous = await storage.readTextFile('data/changelog.json')
    let entries
    try {
      const raw = previous && String(previous).trim() ? JSON.parse(previous) : []
      if (!Array.isArray(raw)) throw new Error('non è un elenco')
      entries = raw
    } catch {
      throw new AdminError('data/changelog.json non valido sul server: salvataggio bloccato.', 500)
    }
    const index = entries.findIndex(
      (e) => e && e.date === originalDate && String(e.title?.it || '') === originalTitle,
    )
    if (index < 0) throw new AdminError('Post non trovato: ricarica la pagina e riprova.', 409)
    const nextEntries = entries.map((e, i) => (i === index ? entry : e))
    const content = JSON.stringify(nextEntries)
    if (content === previous) return { ok: true, entry, entries: nextEntries, commit: null, unchanged: true }
    const commitResult = await commit(`YammIT! ufficio CSV: aggiorna post «${entry.title.it}»`, {
      'data/changelog.json': content,
    })
    return { ok: true, entry, entries: nextEntries, commit: commitResult }
  }

  async function loadRows() {
    const files = await loadFiles()
    const rows = []
    for (const f of files) {
      const parsed = parseEventsCsv(f.content)
      if (!parsed.headerOk) continue
      for (const raw of parsed.rows) rows.push(normalizeEvent(raw))
    }
    return rows
  }

  async function findEvent(payload) {
    const id = String(payload?.id || '').trim()
    if (!id) throw new AdminError('ID evento mancante.')
    const inizio = String(payload?.inizio || '').trim()
    const rows = await loadRows()
    const row = rows.find((r) => r.id === id && (!inizio || r.inizio === inizio))
    if (!row) throw new AdminError('Evento non trovato: ricarica i dati e riprova.', 404)
    return row
  }

  /** Schede sorelle: stesse locandine e stesso luogo (serie con più date). */
  async function findEventSeries(payload) {
    const event = await findEvent(payload)
    const key = posterSetKey(event)
    if (!key) return { event, series: [event], existingPostUrl: instagramPostUrl(event) }
    const rows = await loadRows()
    const cutoff = Date.now() - 24 * 60 * 60 * 1000
    const notPast = (r) => {
      const end = Date.parse(r.fine || r.inizio)
      return Number.isNaN(end) || end >= cutoff
    }
    const allSeries = rows
      .filter((r) => r.visibile === 'si' && posterSetKey(r) === key && placeKey(r) === placeKey(event))
      .sort((a, b) => `${a.inizio}|${a.id}`.localeCompare(`${b.inizio}|${b.id}`))
    const upcoming = allSeries.filter(notPast)
    const series = upcoming.length ? upcoming : allSeries
    const safeSeries = series.some((r) => rowKey(r) === rowKey(event)) ? series : [event, ...series]
    const existingPostUrl = safeSeries.map(instagramPostUrl).find(Boolean) || ''
    return { event, series: safeSeries, existingPostUrl }
  }

  /** Registra il permalink sulle schede della serie: niente post doppioni. */
  async function recordInstagramPost(payload) {
    guardWrite()
    const permalink = String(payload?.permalink || '').trim()
    if (!INSTAGRAM_POST_RE.test(permalink)) return { recorded: false, reason: 'permalink-mancante' }
    const { series } = await findEventSeries(payload)
    const keys = new Set(series.map(rowKey))
    const files = await loadFiles()
    const changes = {}
    let updated = 0
    for (const f of files) {
      const parsed = parseEventsCsv(f.content)
      if (!parsed.headerOk) continue
      let changed = false
      const rows = parsed.rows.map(normalizeEvent).map((row) => {
        if (!keys.has(rowKey(row))) return row
        const existing = instagramPostUrl(row)
        if (existing && existing.replace(/\/+$/, '').toLowerCase() === permalink.replace(/\/+$/, '').toLowerCase()) {
          return row
        }
        changed = true
        updated += 1
        const cleaned = String(row.descrizione || '')
          .replace(PUBLISHED_INSTAGRAM_POST_RE, '')
          .trim()
        return {
          ...row,
          descrizione: `${cleaned}\nPost Instagram: ${permalink}`.trim(),
        }
      })
      if (changed) changes[`data/${f.name}`] = (f.bom ? '\uFEFF' : '') + serializeEventRows(rows)
    }
    if (!updated) return { recorded: true, updated: 0 }
    const commitResult = await commit('YammIT! Instagram: registra permalink post sulle schede', changes)
    return { recorded: true, updated, commit: commitResult }
  }

  return {
    getData,
    saveEvent,
    deleteEvent,
    saveCsvFile,
    saveFonti,
    saveChangelogEntry,
    findEvent,
    findEventSeries,
    recordInstagramPost,
  }
}

export { AdminError }
