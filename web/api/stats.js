// Statistiche pubbliche aggregate, senza Firebase.
// Ogni apertura è un minuscolo blob privato il cui percorso contiene solo
// giorno + Paese + desktop/mobile/bot. IP e user-agent non vengono salvati.
import { list, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'

const BOT_RE = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|twitterbot|linkedinbot|pinterest|googleother|google-inspectiontool|headless|phantom|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|python-requests|curl\/|wget\/|axios|node-fetch|go-http-client|java\/|libwww|scrapy|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|applebot|yandex|baiduspider|duckduckbot/i
const MOBILE_RE = /android|iphone|ipad|ipod|mobile|tablet|silk|kindle|playbook|blackberry|windows phone|opera mini|iemobile/i
const PATH_RE = /^stats\/v1\/(\d{4}-\d{2}-\d{2})\/([A-Z]{2})\/(desktop|mobile|bot)\/[a-z0-9-]+\.txt$/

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
async function listMonth(month) {
  const blobs = []
  let cursor
  do {
    const page = await list({ prefix: `stats/v1/${month}`, limit: 1000, cursor })
    blobs.push(...page.blobs)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return blobs
}
async function loadStats() {
  const cutoffDate = new Date(Date.now() - 29 * 86400000)
  const cutoff = dayInRome(cutoffDate)
  const months = [...new Set([cutoff.slice(0, 7), dayInRome().slice(0, 7)])]
  const blobs = (await Promise.all(months.map(listMonth))).flat()
  const countries = {}, devices = { desktop: 0, mobile: 0, bot: 0 }, days = {}
  let total = 0
  for (const blob of blobs) {
    const m = PATH_RE.exec(blob.pathname)
    if (!m || m[1] < cutoff) continue
    total++
    countries[m[2]] = (countries[m[2]] || 0) + 1
    devices[m[3]]++
    days[m[1]] = (days[m[1]] || 0) + 1
  }
  return {
    total,
    countries: Object.entries(countries).map(([code, count]) => ({ code, count }))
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
      const pathname = `stats/v1/${dayInRome()}/${countryOf(req)}/${classify(req)}/${randomUUID()}.txt`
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
