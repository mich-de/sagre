// Statistiche pubbliche aggregate, senza Firebase.
// Ogni apertura è un minuscolo blob privato il cui percorso contiene solo
// giorno + Paese + desktop/mobile/bot + fonte di provenienza classificata
// (google, instagram, whatsapp, diretto...) + pagina di arrivo. Le parole
// cercate stanno in blob separati e aggregati, senza collegamento alla
// visita. IP, user-agent e URL di provenienza grezzo non vengono salvati:
// il referrer viene ridotto subito a una voce di una lista chiusa.
import { list, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'

const BOT_RE = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|twitterbot|linkedinbot|pinterest|googleother|google-inspectiontool|headless|phantom|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|python-requests|curl\/|wget\/|axios|node-fetch|go-http-client|java\/|libwww|scrapy|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|applebot|yandex|baiduspider|duckduckbot/i
const MOBILE_RE = /android|iphone|ipad|ipod|mobile|tablet|silk|kindle|playbook|blackberry|windows phone|opera mini|iemobile/i
const PATH_RE = /^stats\/(v1|v2|v3)\/(\d{4}-\d{2}-\d{2})\/([A-Z]{2})\/(desktop|mobile|bot)(?:\/([a-z0-9-]+))?(?:\/([a-z0-9-]+))?\/[a-z0-9-]+\.txt$/
const SEARCH_RE = /^stats-search\/v1\/(\d{4}-\d{2}-\d{2})\/(eventi|paesi|fonti|esterno)\/([a-z0-9-]+)\/([A-Za-z0-9_-]+)\/[a-z0-9-]+\.txt$/

// Lista chiusa delle provenienze: tutto il resto diventa "altro-sito".
const SOURCE_ALIASES = {
  google: 'google', 'google-search': 'google', googlesearch: 'google',
  'google-news': 'google-news', googlenews: 'google-news', news: 'google-news',
  'google-maps': 'google-maps', maps: 'google-maps', gmb: 'google-maps',
  bing: 'bing', duckduckgo: 'duckduckgo', ddg: 'duckduckgo', yahoo: 'yahoo',
  ecosia: 'ecosia', brave: 'brave', yandex: 'yandex', baidu: 'baidu',
  qwant: 'qwant', startpage: 'startpage', mojeek: 'mojeek',
  instagram: 'instagram', ig: 'instagram', insta: 'instagram',
  facebook: 'facebook', fb: 'facebook', meta: 'facebook',
  whatsapp: 'whatsapp', wa: 'whatsapp',
  telegram: 'telegram', tg: 'telegram',
  tiktok: 'tiktok', tt: 'tiktok',
  youtube: 'youtube', yt: 'youtube',
  x: 'x', twitter: 'x',
  linkedin: 'linkedin', pinterest: 'pinterest', threads: 'threads',
  reddit: 'reddit', snapchat: 'snapchat', discord: 'discord',
  chatgpt: 'chatgpt', openai: 'chatgpt', perplexity: 'perplexity',
  gemini: 'gemini', copilot: 'copilot', claude: 'claude',
  email: 'email', newsletter: 'email', mail: 'email',
  qr: 'qr', qrcode: 'qr', 'qr-code': 'qr',
}
const HOST_SOURCES = [
  [/^(?:www\.)?google\.[a-z.]+$/, 'google'],
  [/^news\.google\.[a-z.]+$/, 'google-news'],
  [/^(?:maps\.google\.[a-z.]+|www\.google\.[a-z.]+\/maps)$/, 'google-maps'],
  [/^(?:www\.)?bing\.com$/, 'bing'],
  [/^(?:html\.|lite\.)?duckduckgo\.com$/, 'duckduckgo'],
  [/^(?:[a-z]+\.)?search\.yahoo\.[a-z.]+$/, 'yahoo'],
  [/^(?:www\.)?ecosia\.org$/, 'ecosia'],
  [/^search\.brave\.com$/, 'brave'],
  [/^(?:www\.)?yandex\.[a-z.]+$/, 'yandex'],
  [/^(?:www\.)?baidu\.com$/, 'baidu'],
  [/^(?:www\.)?qwant\.com$/, 'qwant'],
  [/^(?:www\.)?startpage\.com$/, 'startpage'],
  [/^(?:www\.)?mojeek\.com$/, 'mojeek'],
  [/^(?:[a-z]+\.)?instagram\.com$/, 'instagram'],
  [/^(?:[a-z]+\.)?(?:facebook\.com|fb\.watch|fb\.me|messenger\.com)$/, 'facebook'],
  [/^(?:chat\.)?whatsapp\.com$|^wa\.me$/, 'whatsapp'],
  [/^(?:web\.)?telegram\.org$|^t\.me$/, 'telegram'],
  [/^(?:[a-z]+\.)?tiktok\.com$/, 'tiktok'],
  [/^(?:[a-z]+\.)?youtube\.com$|^youtu\.be$/, 'youtube'],
  [/^(?:www\.)?(?:x\.com|twitter\.com|t\.co)$/, 'x'],
  [/^(?:[a-z]+\.)?linkedin\.com$|^lnkd\.in$/, 'linkedin'],
  [/^(?:[a-z]+\.)?pinterest\.[a-z.]+$|^pin\.it$/, 'pinterest'],
  [/^(?:www\.)?threads\.(?:net|com)$/, 'threads'],
  [/^(?:[a-z]+\.)?reddit\.com$|^redd\.it$/, 'reddit'],
  [/^(?:www\.)?snapchat\.com$/, 'snapchat'],
  [/^(?:www\.)?discord\.(?:com|gg)$/, 'discord'],
  [/^(?:www\.)?chatgpt\.com$|^chat\.openai\.com$/, 'chatgpt'],
  [/^(?:www\.)?perplexity\.ai$/, 'perplexity'],
  [/^gemini\.google\.com$/, 'gemini'],
  [/^copilot\.microsoft\.com$/, 'copilot'],
  [/^(?:www\.)?claude\.ai$/, 'claude'],
]
function sourceFromLabel(value) {
  const key = String(value || '').trim().toLowerCase().replace(/[ _]+/g, '-')
  return SOURCE_ALIASES[key] || null
}
function sourceOf(req, body) {
  // 1) Etichetta esplicita sul link (utm_source / ref / src): è l'unico modo
  //    per distinguere WhatsApp e Instagram, che dalle app non passano referrer.
  const labelled = sourceFromLabel(body?.utmSource) || sourceFromLabel(body?.ref)
  if (labelled) return labelled
  const medium = String(body?.utmMedium || '').trim().toLowerCase()
  if (medium === 'email' || medium === 'newsletter') return 'email'
  if (medium === 'qr' || medium === 'qrcode') return 'qr'
  // 2) Referrer del browser, ridotto subito a fonte nota.
  const raw = String(body?.referrer || '')
  if (raw) {
    try {
      const url = new URL(raw)
      const host = url.hostname.toLowerCase()
      if (host && host !== String(req.headers.host || '').toLowerCase()) {
        for (const [re, code] of HOST_SOURCES) if (re.test(host)) return code
        return 'altro-sito'
      }
    } catch { /* referrer non valido: trattato come diretto */ }
  }
  if (medium === 'social' || medium === 'social-media') return 'social'
  if (medium === 'organic' || medium === 'search') return 'motore'
  if (body?.utmSource || body?.ref) return 'campagna'
  // 3) Nessuna provenienza: link digitato, preferito, o app che la nasconde.
  return 'diretto'
}

const LANDINGS = new Set(['home','evento','locandine','paesi','fonti','meteo','statistiche','cosa-e','app','privacy','aggiornamenti','altro'])
function landingOf(value) {
  const raw = String(value || '/').split('?')[0].replace(/^#/, '')
  if (raw === '/' || raw === '') return 'home'
  const first = raw.split('/').filter(Boolean)[0] || 'home'
  return LANDINGS.has(first) ? first : 'altro'
}
// Parola cercata: solo testo breve e pulito. Niente email, telefoni, URL o
// sequenze numeriche lunghe; mai collegata a visita, IP o sessione.
function cleanTerm(value) {
  const term = String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
  if (term.length < 3 || term.length > 60) return null
  if (term.split(' ').length > 6) return null
  if (/@|https?:|www\.|\d{6,}/.test(term)) return null
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '\-.’]*$/u.test(term)) return null
  return term
}
function encodeTerm(term) {
  return Buffer.from(term, 'utf8').toString('base64url')
}
function decodeTerm(code) {
  try { return cleanTerm(Buffer.from(code, 'base64url').toString('utf8')) } catch { return null }
}
const SEARCH_SOURCES = new Set(['google','google-news','bing','duckduckgo','yahoo','ecosia','brave','yandex','baidu','qwant','startpage','mojeek','motore'])
function externalTerm(body, source) {
  const labelled = cleanTerm(body?.utmTerm)
  if (labelled) return labelled
  if (!SEARCH_SOURCES.has(source)) return null
  try {
    const url = new URL(String(body?.referrer || ''))
    for (const key of ['q','query','p','text','search']) {
      const term = cleanTerm(url.searchParams.get(key))
      if (term) return term
    }
  } catch { /* Google e altri non passano la parola: resta non rilevata */ }
  return null
}
async function putSearch(day, area, source, term) {
  const clean = cleanTerm(term)
  if (!clean) return false
  await put(`stats-search/v1/${day}/${area}/${source}/${encodeTerm(clean)}/${randomUUID()}.txt`, '1', {
    access: 'private', contentType: 'text/plain', addRandomSuffix: false,
    cacheControlMaxAge: 31536000,
  })
  return true
}
function readBody(req) {
  if (!req.body) return {}
  if (typeof req.body === 'object') return req.body
  try { return JSON.parse(String(req.body)) } catch { return {} }
}

function dayInRome(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  return `${v.year}-${v.month}-${v.day}`
}
function classify(req) {
  const ua = String(req.headers['user-agent'] || '')
  if (!ua || BOT_RE.test(ua)) return 'bot'
  return MOBILE_RE.test(ua) ? 'mobile' : 'desktop'
}
function countryOf(req) {
  const raw = String(req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || '').toUpperCase()
  return /^[A-Z]{2}$/.test(raw) && raw !== 'XX' ? raw : 'XX'
}
// Il mirror GitHub Pages non ha /api: chiama questa API in assoluto.
// CORS solo per le origini note del sito, niente *.
const ALLOWED_ORIGINS = new Set([
  'https://mich-de.github.io',
  'https://yammit.app',
  'https://www.yammit.app',
  'https://eventi-penisola-sorrentina-e-dintorni.vercel.app',
])
function cors(req, res) {
  const origin = String(req.headers.origin || '')
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Max-Age', '86400')
  }
}
function sameOrigin(req) {
  const { host, origin } = req.headers
  if (!origin || !host) return true
  if (ALLOWED_ORIGINS.has(origin)) return true
  try { return new URL(origin).host === host } catch { return false }
}
async function listMonth(prefix, month) {
  const blobs = []
  let cursor
  do {
    const page = await list({ prefix: `${prefix}/${month}`, limit: 1000, cursor })
    blobs.push(...page.blobs)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return blobs
}
async function loadStats() {
  const cutoffDate = new Date(Date.now() - 29 * 86400000)
  const cutoff = dayInRome(cutoffDate)
  const months = [...new Set([cutoff.slice(0, 7), dayInRome().slice(0, 7)])]
  const [blobs, searchBlobs] = await Promise.all([
    Promise.all(months.flatMap((month) => [
      listMonth('stats/v1', month), listMonth('stats/v2', month), listMonth('stats/v3', month),
    ])).then((x) => x.flat()),
    Promise.all(months.map((month) => listMonth('stats-search/v1', month))).then((x) => x.flat()),
  ])
  const countries = {}, devices = { desktop: 0, mobile: 0, bot: 0 }, days = {}, sources = {}
  const landings = {}, journeys = {}, searchMap = new Map()
  let searchTotal = 0
  let total = 0
  for (const blob of blobs) {
    const m = PATH_RE.exec(blob.pathname)
    if (!m || m[2] < cutoff) continue
    total++
    countries[m[3]] = (countries[m[3]] || 0) + 1
    devices[m[4]]++
    days[m[2]] = (days[m[2]] || 0) + 1
    // Le aperture v1 sono anteriori alla rilevazione della provenienza.
    const source = m[1] !== 'v1' && m[5] ? m[5] : 'non-rilevata'
    sources[source] = (sources[source] || 0) + 1
    const landing = m[1] === 'v3' && m[6] ? m[6] : 'non-rilevata'
    landings[landing] = (landings[landing] || 0) + 1
    const journey = `${source}|${landing}`
    journeys[journey] = (journeys[journey] || 0) + 1
  }
  for (const blob of searchBlobs) {
    const m = SEARCH_RE.exec(blob.pathname)
    if (!m || m[1] < cutoff) continue
    const term = decodeTerm(m[4])
    if (!term) continue
    searchTotal++
    const hit = searchMap.get(term) || { term, count: 0, areas: {}, sources: {} }
    hit.count++
    hit.areas[m[2]] = (hit.areas[m[2]] || 0) + 1
    hit.sources[m[3]] = (hit.sources[m[3]] || 0) + 1
    searchMap.set(term, hit)
  }
  return {
    total,
    countries: Object.entries(countries).map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    sources: Object.entries(sources).map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    devices,
    landings: Object.entries(landings).map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    journeys: Object.entries(journeys).map(([key, count]) => {
      const [source, landing] = key.split('|')
      return { source, landing, count }
    }).sort((a, b) => b.count - a.count).slice(0, 30),
    searches: [...searchMap.values()]
      .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, 'it'))
      .slice(0, 50),
    searchTotal,
    days: Object.entries(days).map(([day, count]) => ({ day, count }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    periodDays: 30,
    updatedAt: new Date().toISOString(),
  }
}

export default async function handler(req, res) {
  cors(req, res)
  if (req.method === 'OPTIONS') return res.status(204).end()
  try {
    if (req.method === 'POST') {
      if (!sameOrigin(req)) return res.status(403).json({ error: 'Origine non valida' })
      const body = readBody(req)
      const day = dayInRome()
      const source = sourceOf(req, body)
      if (body?.type === 'search') {
        const area = ['eventi', 'paesi', 'fonti'].includes(body.area) ? body.area : 'eventi'
        await putSearch(day, area, source, body.term)
        res.setHeader('Cache-Control', 'no-store')
        return res.status(204).end()
      }
      const pathname = `stats/v3/${day}/${countryOf(req)}/${classify(req)}/${source}/${landingOf(body?.landing)}/${randomUUID()}.txt`
      await put(pathname, '1', {
        access: 'private', contentType: 'text/plain', addRandomSuffix: false,
        cacheControlMaxAge: 31536000,
      })
      const term = externalTerm(body, source)
      if (term) await putSearch(day, 'esterno', source, term)
      res.setHeader('Cache-Control', 'no-store')
      return res.status(204).end()
    }
    if (req.method === 'GET') {
      const stats = await loadStats()
      res.setHeader('Cache-Control', 'no-store')
      return res.status(200).json(stats)
    }
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Metodo non consentito' })
  } catch (error) {
    console.error('stats:', error instanceof Error ? error.message : 'errore')
    res.setHeader('Cache-Control', 'no-store')
    return res.status(503).json({ error: 'Statistiche temporaneamente non disponibili' })
  }
}
