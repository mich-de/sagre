// Statistiche pubbliche aggregate, senza Firebase.
// Ogni apertura è un minuscolo blob privato il cui percorso contiene solo
// giorno + Paese + desktop/mobile/bot + fonte di provenienza classificata
// (google, instagram, whatsapp, diretto...). IP, user-agent e URL di
// provenienza grezzo non vengono salvati: il referrer viene ridotto subito
// a una voce di una lista chiusa.
import { list, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'

const BOT_RE = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|twitterbot|linkedinbot|pinterest|googleother|google-inspectiontool|headless|phantom|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|python-requests|curl\/|wget\/|axios|node-fetch|go-http-client|java\/|libwww|scrapy|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|applebot|yandex|baiduspider|duckduckbot/i
const MOBILE_RE = /android|iphone|ipad|ipod|mobile|tablet|silk|kindle|playbook|blackberry|windows phone|opera mini|iemobile/i
const PATH_RE = /^stats\/(v1|v2)\/(\d{4}-\d{2}-\d{2})\/([A-Z]{2})\/(desktop|mobile|bot)(?:\/([a-z0-9-]+))?\/[a-z0-9-]+\.txt$/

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
function sameOrigin(req) {
  const { host, origin } = req.headers
  if (!origin || !host) return true
  try { return new URL(origin).host === host } catch { return false }
}
async function listMonth(version, month) {
  const blobs = []
  let cursor
  do {
    const page = await list({ prefix: `stats/${version}/${month}`, limit: 1000, cursor })
    blobs.push(...page.blobs)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return blobs
}
async function loadStats() {
  const cutoffDate = new Date(Date.now() - 29 * 86400000)
  const cutoff = dayInRome(cutoffDate)
  const months = [...new Set([cutoff.slice(0, 7), dayInRome().slice(0, 7)])]
  const blobs = (await Promise.all(
    months.flatMap((month) => [listMonth('v1', month), listMonth('v2', month)]),
  )).flat()
  const countries = {}, devices = { desktop: 0, mobile: 0, bot: 0 }, days = {}, sources = {}
  let total = 0
  for (const blob of blobs) {
    const m = PATH_RE.exec(blob.pathname)
    if (!m || m[2] < cutoff) continue
    total++
    countries[m[3]] = (countries[m[3]] || 0) + 1
    devices[m[4]]++
    days[m[2]] = (days[m[2]] || 0) + 1
    // Le aperture v1 sono anteriori alla rilevazione della provenienza.
    const source = m[1] === 'v2' && m[5] ? m[5] : 'non-rilevata'
    sources[source] = (sources[source] || 0) + 1
  }
  return {
    total,
    countries: Object.entries(countries).map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    sources: Object.entries(sources).map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    devices,
    days: Object.entries(days).map(([day, count]) => ({ day, count }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    periodDays: 30,
    updatedAt: new Date().toISOString(),
  }
}

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      if (!sameOrigin(req)) return res.status(403).json({ error: 'Origine non valida' })
      const pathname = `stats/v2/${dayInRome()}/${countryOf(req)}/${classify(req)}/${sourceOf(req, readBody(req))}/${randomUUID()}.txt`
      await put(pathname, '1', {
        access: 'private', contentType: 'text/plain', addRandomSuffix: false,
        cacheControlMaxAge: 31536000,
      })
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
