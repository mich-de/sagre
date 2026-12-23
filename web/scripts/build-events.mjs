// CSV (data/eventi-AAAA-MM.csv, separatore ;) -> public/data/events.json + eventi.ics
// Fonte principale eventi: GitHub. Modifica a mano in Excel, poi build.
import { readdirSync, readFileSync, mkdirSync, writeFileSync, rmSync, existsSync, cpSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { buildNotFoundPage } from './not-found.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, 'data')
const ORIGIN = 'https://yammit.app'
// Stessa regola di base di vite.config.ts: GitHub Pages sotto /sagre/, Vercel alla radice.
const BASE = process.env.VITE_BASE ?? (process.env.VERCEL ? '/' : '/sagre/')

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
    // Locandine extra sfogliabili in scheda: colonna opzionale
    // locandine_extra, indirizzi separati da |. La prima (locandina)
    // resta copertina per card, muro, OG e condivisione; tetto 4 totali.
    const extraPosters = [...new Set((o.locandine_extra || '').split('|').map((x) => x.trim()).filter(Boolean))]
      .filter((x) => x !== o.locandina)
    if (extraPosters.length > 3) throw new Error(`${file}: ${o.id} ha più di 3 locandine extra`)
    const photoUrls = [o.locandina, ...extraPosters].filter(Boolean)
    for (const poster of photoUrls) {
      const m = poster.split('?')[0].match(/(?:^|\/)posters\/([^/]+\.webp)$/)
      if (m && !existsSync(join(root, 'posters-src', `${m[1]}.b64`))) {
        throw new Error(`${file}: ${o.id} locandina mancante in posters-src: ${m[1]}`)
      }
    }
    events.push({
      id: o.id, title: o.titolo, description: o.descrizione || '', location: o.luogo || '',
      start: o.inizio, end: o.fine || o.inizio, allDay: (o.tutto_giorno || '').toLowerCase() === 'si',
      htmlLink: '', photoUrl: o.locandina || null, photoUrls, created: o.creato || '', updated: o.aggiornato || '',
      // auto_ai: timestamp ISO dell'ultimo controllo/caricamento automatico AI; vuoto = manuale/non marcato.
      autoAi: o.auto_ai || '',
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

// Traduzioni contenuti EN/ES/PT: file separati per lingua+mese in
// data/i18n/<lingua>/<AAAA-MM>.json, generati localmente con
// scripts/translate-events.py (Argos Translate, nessun servizio a
// pagamento). NON vengono incorporate in events.json: il sito scarica a
// runtime da GitHub Pages solo la lingua selezionata e i mesi necessari,
// così events.json resta leggero e una traduzione nuova non richiede
// deploy Vercel. Qui validiamo solo copertura e hash sorgente.
const i18nDir = join(dataDir, 'i18n')
const translatedByLang = { en: 0, es: 0, pt: 0 }
if (existsSync(i18nDir)) {
  const hashes = new Map(events.map((e) => [
    `${e.id}|${e.start}`,
    createHash('sha256').update(`${e.title}\n${e.description}\n${e.location}`).digest('hex').slice(0, 16),
  ]))
  for (const lang of Object.keys(translatedByLang)) {
    const langDir = join(i18nDir, lang)
    if (!existsSync(langDir)) continue
    const seen = new Set()
    for (const file of readdirSync(langDir).filter((f) => /^\d{4}-\d{2}\.json$/.test(f))) {
      const store = JSON.parse(readFileSync(join(langDir, file), 'utf8'))
      for (const [key, entry] of Object.entries(store.events || {})) {
        if (hashes.get(key) === entry.sourceHash && entry.translation?.title) seen.add(key)
      }
    }
    translatedByLang[lang] = seen.size
  }
}
console.log(`traduzioni eventi EN ${translatedByLang.en}/${events.length}, ES ${translatedByLang.es}/${events.length}, PT ${translatedByLang.pt}/${events.length} (file lingua/mese, runtime)`)

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const fmt = (iso, allDay) => allDay
  ? `;VALUE=DATE:${iso.slice(0, 10).replace(/-/g, '')}`
  : `:${new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0]}Z`
const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//YammIT!//IT',
  'X-WR-CALNAME:YammIT! — sagre ed eventi in penisola sorrentina e dintorni', 'X-WR-TIMEZONE:Europe/Rome',
  ...events.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.id}@eventi-penisola`, `DTSTAMP:${now}`,
    `DTSTART${fmt(e.start, e.allDay)}`, `DTEND${fmt(e.end, e.allDay)}`,
    `SUMMARY:${esc(e.title)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
    `URL:${eventUrl(e)}`,
    'END:VEVENT']),
  'END:VCALENDAR'].join('\r\n')

// Locandine WebP: sorgenti testo posters-src/*.webp.b64 (push GitHub solo
// UTF-8) decodificate in public/posters/*.webp. I vecchi wrapper .svg
// (JPEG base64) vengono rimossi dal checkout di build: nel sito pubblicato
// restano solo i .webp.
const postersSrc = join(root, 'posters-src')
const postersOut = join(root, 'public', 'posters')
mkdirSync(postersOut, { recursive: true })
let posterCount = 0
if (existsSync(postersSrc)) {
  for (const f of readdirSync(postersSrc).filter((f) => f.endsWith('.webp.b64'))) {
    writeFileSync(join(postersOut, f.slice(0, -4)), Buffer.from(readFileSync(join(postersSrc, f), 'utf8').trim(), 'base64'))
    posterCount++
  }
}
for (const f of readdirSync(postersOut).filter((f) => f.endsWith('.svg'))) rmSync(join(postersOut, f))
console.log(`locandine WebP: ${posterCount}`)

// Icone PWA PNG (iPhone Home): sorgenti testo icons-src/*.png.b64 decodificate
// in public/icons/*.png (push GitHub solo UTF-8, come le locandine).
const iconsSrc = join(root, 'icons-src')
const iconsOut = join(root, 'public', 'icons')
mkdirSync(iconsOut, { recursive: true })
let iconCount = 0
if (existsSync(iconsSrc)) {
  for (const f of readdirSync(iconsSrc).filter((f) => f.endsWith('.png.b64'))) {
    writeFileSync(join(iconsOut, f.slice(0, -4)), Buffer.from(readFileSync(join(iconsSrc, f), 'utf8').trim(), 'base64'))
    iconCount++
  }
}
console.log(`icone PWA PNG: ${iconCount}`)

// Anteprime social (WhatsApp/Facebook): NON leggono WebP ne' SVG, vogliono
// JPG/PNG sotto ~300 KB. Da ogni locandina WebP generiamo una JPG in
// public/og/ (max 800px, qualita' 78) usata solo come og:image; sul sito
// resta la WebP leggera. Anche l'immagine di default diventa JPG.
const ogOut = join(root, 'public', 'og')
rmSync(ogOut, { recursive: true, force: true })
mkdirSync(ogOut, { recursive: true })
const ogDims = new Map()
try {
  const sharp = (await import('sharp')).default
  for (const f of readdirSync(postersOut).filter((f) => f.endsWith('.webp'))) {
    const name = f.replace(/\.webp$/, '.jpg')
    const info = await sharp(join(postersOut, f))
      .resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff8ec' })
      .jpeg({ quality: 78, mozjpeg: true })
      .toFile(join(ogOut, name))
    ogDims.set(name, info)
  }
  const ogDefault = join(root, 'public', 'og-image.svg')
  if (existsSync(ogDefault)) {
    const info = await sharp(readFileSync(ogDefault), { density: 150 })
      .resize(1200, 630, { fit: 'cover' }).flatten({ background: '#fff8ec' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(join(root, 'public', 'og-image.jpg'))
    ogDims.set('og-image.jpg', info)
  }
  console.log(`anteprime OG JPG: ${ogDims.size}`)
} catch (err) {
  console.warn(`anteprime OG non generate (${err.message}): og:image resta WebP`)
}


// --- Pagine SEO evento: /evento/<slug>--<id>/ statiche con meta OG/JSON-LD,
// generate dai CSV a ogni build. I crawler (Google, WhatsApp, Facebook) non
// leggono il frammento #/?e=...: qui trovano titolo, descrizione, locandina;
// il visitatore viene portato alla scheda nel cartellone. Vecchi link ?e= vengono rediretti dal router a /evento/<slug>.
function slugOf(e) {
  const words = `${e.title} ${e.location || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .split('-').filter(Boolean)
  let slug = ''
  for (const w of words) { if (slug && slug.length + 1 + w.length > 72) break; slug = slug ? `${slug}-${w}` : w }
  return `${slug || 'evento'}--${e.id}`
}
function eventUrl(e) { return `${ORIGIN}/evento/${slugOf(e)}/` }
const escHtml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const plain = (t) => String(t || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim()
// Mai tagliare a metà parola in meta/schema: confine di parola + ellissi.
const truncateWords = (t, max) => {
  const s = plain(t)
  if (s.length <= max) return s
  const cut = s.slice(0, max - 1)
  const at = cut.lastIndexOf(' ')
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.\-–—]+$/, '')}…`
}
// Prezzo solo se dichiarato in descrizione: gratuito esplicito o importo €.
function offersOf(e) {
  const d = e.description || ''
  if (/\b(ingresso (?:libero|gratuito)|gratuito|gratis|free entry)\b/i.test(d) && !/\b(non|non è|non e')\s+(?:gratuito|gratis)\b/i.test(d)) {
    return { '@type': 'Offer', price: 0, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: eventUrl(e) }
  }
  const m = d.match(/(?:€\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)|(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*€)/)
  if (m) {
    const raw = m[1] || m[2]
    const price = /^\d{1,3}(?:\.\d{3})+/.test(raw) ? Number(raw.replace(/\./g, '').replace(',', '.')) : Number(raw.replace(',', '.'))
    return { '@type': 'Offer', price, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: eventUrl(e) }
  }
  return null
}
// Organizzatore solo se la descrizione lo dichiara (Fonte:/a cura di/organizzato da).
function organizerOf(e) {
  const d = plain(e.description)
  const m = d.match(/(?:a cura di|organizzato da(?:l|lla|llo|lle|i|gli)?|organizzazione)\s*:?\s*([^.;\n]{3,80})/i)
    || d.match(/fonte\s*:?\s*([^.;\n]{3,80})/i)
  if (!m) return null
  const name = m[1].replace(/\s+(?:https?:|www\.).*$/i, '').trim()
  if (/^(post|pagina|profilo|sito|articolo|locandina)\b/i.test(name)) return null
  return name ? { '@type': 'Organization', name } : null
}
function localityOf(location) {
  const parts = String(location || '').split(',').map((s) => s.trim()).filter(Boolean)
  return parts.length > 1 ? parts[parts.length - 1] : ''
}
const romeHM = (iso) => {
  const parts = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Rome' }).formatToParts(new Date(iso))
  return { h: Number(parts.find((x) => x.type === 'hour').value) % 24, m: Number(parts.find((x) => x.type === 'minute').value) }
}
// Fine mostrata solo se dichiarata in locandina/post e trascritta in
// descrizione ("10:00-22:00", "dalle 10 alle 22", "fino alle 22:00") e
// coincidente con l'archivio: le durate di comodo non sono chiusure vere.
function explicitEnd(e) {
  if (e.allDay || !e.end || !(new Date(e.end) > new Date(e.start))) return null
  const text = ` ${e.description || ''} `.replace(/\s+/g, ' ')
  const from = romeHM(e.start), until = romeHM(e.end)
  const same = (d, h, m) => d.h === Number(h) && d.m === Number(m || 0)
  const ranges = [
    /\b(\d{1,2})[:.](\d{2})\s*(?:-|–|—|\/|alle|a)\s*(\d{1,2})[:.](\d{2})\b/gi,
    /\bdalle\s+(?:ore\s+)?(\d{1,2})(?:[:.](\d{2}))?\s+alle\s+(?:ore\s+)?(\d{1,2})(?:[:.](\d{2}))?\b/gi,
    /\bore\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|—)\s*(\d{1,2})(?:[:.](\d{2}))?\b/gi,
  ]
  for (const re of ranges) for (const m of text.matchAll(re)) {
    if (same(from, m[1], m[2]) && same(until, m[3], m[4])) return `${String(until.h).padStart(2, '0')}:${String(until.m).padStart(2, '0')}`
  }
  const endOnly = /\b(?:fino\s+alle|termina\s+alle|finisce\s+alle|chiude\s+alle|chiusura\s+(?:alle|ore)|fine\s+(?:alle|ore)|orario\s+di\s+fine\s*:?\s*(?:ore\s+)?)(\d{1,2})(?:[:.](\d{2}))?\b/gi
  for (const m of text.matchAll(endOnly)) {
    if (same(until, m[1], m[2])) return `${String(until.h).padStart(2, '0')}:${String(until.m).padStart(2, '0')}`
  }
  return null
}
const fmtDate = (e) => {
  const base = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...(e.allDay ? {} : { hour: '2-digit', minute: '2-digit' }), timeZone: 'Europe/Rome' }).format(new Date(e.start))
  const end = explicitEnd(e)
  return end ? `${base}–${end}` : base
}
function posterAbs(e, poster = e.photoUrl) {
  if (!poster) return `${ORIGIN}/og-image.svg`
  if (/^https?:\/\//.test(poster)) return poster
  return ORIGIN + (poster.startsWith('/') ? poster : `/${poster}`)
}
// og:image per WhatsApp/Facebook: JPG generata in public/og/, mai WebP/SVG.
function ogImage(e) {
  const fallback = { url: `${ORIGIN}/og-image.jpg`, dims: ogDims.get('og-image.jpg') }
  if (!e.photoUrl) return fallback
  const clean = e.photoUrl.split('?')[0]
  const m = clean.match(/(?:^|\/)posters\/([^/]+)\.webp$/)
  if (m) {
    const name = `${m[1]}.jpg`
    if (ogDims.has(name)) return { url: `${ORIGIN}/og/${name}`, dims: ogDims.get(name) }
  }
  if (/^https?:\/\//.test(clean) && /\.(jpe?g|png)$/i.test(clean)) return { url: clean, dims: null }
  return fallback
}
const eventoDir = join(root, 'public', 'evento')
rmSync(eventoDir, { recursive: true, force: true })
const slugById = Object.create(null)
const future = events.filter((e) => new Date(e.end || e.start) >= new Date(Date.now() - 864e5))
for (const e of events) {
  const slug = slugOf(e), url = eventUrl(e), img = posterAbs(e), og = ogImage(e)
  slugById[e.id] = slug
  const when = fmtDate(e)
  const desc = truncateWords(`${e.title}: ${when}${e.location ? `, ${e.location}` : ''}. ${truncateWords(e.description, 220)}`, 300)
  const target = `/#/evento/${slug}`
  // endDate onesta: solo fine esplicita in locandina o intervallo tutto-giorno
  // plurigiorno; le durate di comodo non sono chiusure vere.
  const endHM = explicitEnd(e)
  const schemaEnd = endHM ? e.end : (e.allDay && e.end && e.end.slice(0, 10) > e.start.slice(0, 10) ? e.end.slice(0, 10) : null)
  const offers = offersOf(e), organizer = organizerOf(e), locality = localityOf(e.location)
  const ld = { '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.start,
    ...(schemaEnd ? { endDate: schemaEnd } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url, image: (e.photoUrls?.length ? e.photoUrls.map((p) => posterAbs(e, p)) : [img]), description: desc,
    ...(offers ? { offers } : {}), ...(organizer ? { organizer } : {}),
    ...(e.location ? { location: { '@type': 'Place', name: e.location,
      address: { '@type': 'PostalAddress', streetAddress: e.location, ...(locality ? { addressLocality: locality } : {}), addressCountry: 'IT' } } } : {}) }
  const html = `<!doctype html><html lang="it"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(e.title)} — ${escHtml(when)} | YammIT!</title>
<meta name="description" content="${escHtml(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="it" href="${url}">
<link rel="alternate" hreflang="en" href="${url}?lang=en">
<link rel="alternate" hreflang="es" href="${url}?lang=es">
<link rel="alternate" hreflang="pt" href="${url}?lang=pt">
<link rel="alternate" hreflang="x-default" href="${url}">
<meta property="og:type" content="event"><meta property="og:locale" content="it_IT">
<meta property="og:site_name" content="YammIT!">
<meta property="og:title" content="${escHtml(e.title)}">
<meta property="og:description" content="${escHtml(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${escHtml(og.url)}">
<meta property="og:image:secure_url" content="${escHtml(og.url)}">
<meta property="og:image:type" content="image/jpeg">${og.dims ? `
<meta property="og:image:width" content="${og.dims.width}"><meta property="og:image:height" content="${og.dims.height}">` : ''}
<meta property="og:image:alt" content="Locandina: ${escHtml(e.title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escHtml(e.title)}">
<meta name="twitter:description" content="${escHtml(desc)}">
<meta name="twitter:image" content="${escHtml(og.url)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head><body>
<h1>${escHtml(e.title)}</h1><p>${escHtml(when)}${e.location ? ` · ${escHtml(e.location)}` : ''}</p>
<p>${escHtml(truncateWords(e.description, 600))}</p>
${(e.photoUrls || []).map((p, i) => `<p><img src="${escHtml(posterAbs(e, p))}" alt="Locandina ${i + 1} di ${escHtml(e.title)}" loading="lazy"></p>`).join('\n')}
<p><a href="${target}">Apri la scheda evento con locandina e dettagli</a></p>
<script>var l=new URLSearchParams(location.search).get('lang');location.replace((l?('/?lang='+encodeURIComponent(l)):'')+${JSON.stringify(target)})</script>
</body></html>`
  mkdirSync(join(eventoDir, slug), { recursive: true })
  writeFileSync(join(eventoDir, slug, 'index.html'), html)
}
const lastmodOf = (e) => {
  const raw = e.updated || e.created || ''
  const d = raw ? new Date(raw) : null
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null
}
const homeLastmod = future.map(lastmodOf).filter(Boolean).sort().pop()
const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  `<url><loc>${ORIGIN}/</loc>${homeLastmod ? `<lastmod>${homeLastmod}</lastmod>` : ''}</url>`,
  ...future.map((e) => { const lm = lastmodOf(e); return `<url><loc>${eventUrl(e)}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}</url>` }),
  '</urlset>'].join('\n')
writeFileSync(join(root, 'public', 'sitemap.xml'), sitemap)
// Sitemap e pagine devono nascere insieme: un URL futuro senza index.html
// è un 404 annunciato a Google. Se succede, meglio fermare la build.
const missingSeo = future.filter((e) => !existsSync(join(eventoDir, slugOf(e), 'index.html')))
if (missingSeo.length) {
  throw new Error(`Pagine SEO mancanti per ${missingSeo.length} URL in sitemap: ${missingSeo.map((e) => e.id).join(', ')}`)
}
const seoSlugs = events.map((e) => slugOf(e))
if (new Set(seoSlugs).size !== seoSlugs.length) throw new Error('Slug SEO evento duplicati: due schede si sovrascrivono')
// 404 statica per Vercel/GitHub Pages; i vecchi /evento/<id>/ vengono rimandati
// alla scheda canonica quando l'id esiste ancora.
writeFileSync(join(root, 'public', '404.html'), buildNotFoundPage({ base: BASE, slugById }))
console.log(`pagine SEO evento: ${events.length}, sitemap: ${future.length + 1} URL, 404 statica generata`)

mkdirSync(join(root, 'public', 'data'), { recursive: true })
writeFileSync(join(root, 'public', 'data', 'events.json'), JSON.stringify(events))
if (process.env.VERCEL) {
  // Su Vercel /data/eventi.ics è un rewrite verso GitHub Pages (feed
  // sempre aggiornato): un file statico in dist vincerebbe sul rewrite
  // e resterebbe fermo all'ultimo deploy. Qui va tolto, non scritto.
  rmSync(join(root, 'public', 'data', 'eventi.ics'), { force: true })
} else {
  writeFileSync(join(root, 'public', 'data', 'eventi.ics'), ics)
}
// Traduzioni lingua/mese + changelog: copiati come file statici, letti a
// runtime da GitHub Pages (nessun deploy Vercel per soli dati).
if (existsSync(i18nDir)) {
  rmSync(join(root, 'public', 'data', 'i18n'), { recursive: true, force: true })
  cpSync(i18nDir, join(root, 'public', 'data', 'i18n'), { recursive: true })
}
const changelogPath = join(dataDir, 'changelog.json')
if (existsSync(changelogPath)) {
  writeFileSync(join(root, 'public', 'data', 'changelog.json'), readFileSync(changelogPath))
}
// Fonti e raggruppamenti per la pagina Fonti, modificabili dall'ufficio admin.
const fontiPath = join(dataDir, 'fonti.json')
if (existsSync(fontiPath)) {
  writeFileSync(join(root, 'public', 'data', 'fonti.json'), readFileSync(fontiPath))
}
// Link donazioni "Offrimi un caffè" (Revolut, PayPal, Buy Me a Coffee), letti a runtime da sito e app Android.
const donatePath = join(dataDir, 'donate.json')
if (existsSync(donatePath)) {
  writeFileSync(join(root, 'public', 'data', 'donate.json'), readFileSync(donatePath))
}
console.log(`events.json + eventi.ics: ${events.length} eventi, ${events.filter((e) => e.photoUrl).length} con locandina`)
