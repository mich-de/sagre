// CSV (data/eventi-AAAA-MM.csv, separatore ;) -> public/data/events.json + eventi.ics
// Fonte principale eventi: GitHub. Modifica a mano in Excel, poi build.
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, 'data')

function parseCsv(text) {
  const rows = []
  let row = [], field = '', quoted = false
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++ } else quoted = false }
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ';') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((f) => f !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f !== '')) rows.push(row)
  return rows
}

const events = []
for (const file of readdirSync(dataDir).filter((f) => /^eventi-\d{4}-\d{2}\.csv$/.test(f)).sort()) {
  const rows = parseCsv(readFileSync(join(dataDir, file), 'utf8'))
  const head = rows[0]
  for (const r of rows.slice(1)) {
    const o = Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))
    if (o.visibile && o.visibile.toLowerCase() !== 'si') continue
    if (!o.id || !o.titolo || !o.inizio) throw new Error(`${file}: riga senza id/titolo/inizio`)
    events.push({
      id: o.id, title: o.titolo, description: o.descrizione || '', location: o.luogo || '',
      start: o.inizio, end: o.fine || o.inizio, allDay: (o.tutto_giorno || '').toLowerCase() === 'si',
      htmlLink: '', photoUrl: o.locandina || null, created: o.creato || '', updated: o.aggiornato || '',
    })
  }
}
const ids = new Set()
for (const e of events) {
  const k = `${e.id}|${e.start}`
  if (ids.has(k)) throw new Error(`Doppione: ${e.title} ${e.start}`)
  ids.add(k)
}
events.sort((a, b) => a.start.localeCompare(b.start))

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const fmt = (iso, allDay) => allDay
  ? `;VALUE=DATE:${iso.slice(0, 10).replace(/-/g, '')}`
  : `:${new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0]}Z`
const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Eventi Penisola Sorrentina//IT',
  'X-WR-CALNAME:Eventi & Sagre penisola sorrentina e dintorni', 'X-WR-TIMEZONE:Europe/Rome',
  ...events.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.id}@eventi-penisola`, `DTSTAMP:${now}`,
    `DTSTART${fmt(e.start, e.allDay)}`, `DTEND${fmt(e.end, e.allDay)}`,
    `SUMMARY:${esc(e.title)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
    'END:VEVENT']),
  'END:VCALENDAR'].join('\r\n')

mkdirSync(join(root, 'public', 'data'), { recursive: true })
writeFileSync(join(root, 'public', 'data', 'events.json'), JSON.stringify(events))
writeFileSync(join(root, 'public', 'data', 'eventi.ics'), ics)
console.log(`events.json + eventi.ics: ${events.length} eventi, ${events.filter((e) => e.photoUrl).length} con locandina`)
