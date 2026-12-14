// Statistiche pubbliche aggregate e privacy-friendly.
//
// POST /api/stats registra una sola apertura per sessione del browser.
// Il paese arriva dall'header geografico di Vercel e il tipo di accesso
// viene classificato dallo user-agent, ma IP e user-agent NON vengono
// salvati: su Firestore finisce solo un contatore giornaliero
// (giorno + codice paese + desktop/mobile/bot).
//
// GET /api/stats restituisce gli aggregati degli ultimi 30 giorni.

const BOT_RE =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|twitterbot|linkedinbot|pinterest|googleother|google-inspectiontool|headless|phantom|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|python-requests|curl\/|wget\/|axios|node-fetch|go-http-client|java\/|libwww|scrapy|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|applebot|yandex|baiduspider|duckduckbot/i

const MOBILE_RE =
  /android|iphone|ipad|ipod|mobile|tablet|silk|kindle|playbook|blackberry|windows phone|opera mini|iemobile/i

function firebaseConfig() {
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID
  const apiKey = process.env.VITE_FIREBASE_API_KEY
  if (!projectId || !apiKey) return null
  return {
    projectId,
    apiKey,
    base: `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`,
  }
}

function dayInRome(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const value = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  return `${value.year}-${value.month}-${value.day}`
}

function classify(req) {
  const ua = String(req.headers['user-agent'] || '')
  if (!ua || BOT_RE.test(ua)) return 'bot'
  if (MOBILE_RE.test(ua)) return 'mobile'
  return 'desktop'
}

function countryOf(req) {
  const raw = String(
    req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || '',
  ).toUpperCase()
  return /^[A-Z]{2}$/.test(raw) && raw !== 'XX' ? raw : 'XX'
}

function sameOrigin(req) {
  const host = req.headers.host
  const origin = req.headers.origin
  if (!origin || !host) return true
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

async function recordVisit(req, cfg) {
  const day = dayInRome()
  const country = countryOf(req)
  const device = classify(req)
  const document = `projects/${cfg.projectId}/databases/(default)/documents/public_stats_daily/${day}_${country}_${device}`

  const response = await fetch(`${cfg.base}:commit?key=${encodeURIComponent(cfg.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: document,
            fields: {
              day: { stringValue: day },
              country: { stringValue: country },
              device: { stringValue: device },
            },
          },
          updateMask: { fieldPaths: ['day', 'country', 'device'] },
          updateTransforms: [
            { fieldPath: 'count', increment: { integerValue: '1' } },
          ],
        },
      ],
    }),
  })

  if (!response.ok) {
    throw new Error(`Firestore commit ${response.status}`)
  }
}

function fieldValue(field) {
  if (!field) return undefined
  if ('stringValue' in field) return field.stringValue
  if ('integerValue' in field) return Number(field.integerValue)
  if ('doubleValue' in field) return Number(field.doubleValue)
  return undefined
}

async function loadStats(cfg) {
  const cutoff = dayInRome(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000))
  const url = `${cfg.base}/public_stats_daily?pageSize=1000&orderBy=${encodeURIComponent('day desc')}&key=${encodeURIComponent(cfg.apiKey)}`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Firestore list ${response.status}`)

  const data = await response.json()
  const countries = {}
  const devices = { desktop: 0, mobile: 0, bot: 0 }
  const days = {}
  let total = 0

  for (const doc of data.documents || []) {
    const fields = doc.fields || {}
    const day = fieldValue(fields.day)
    const country = fieldValue(fields.country)
    const device = fieldValue(fields.device)
    const count = Number(fieldValue(fields.count) || 0)
    if (!day || day < cutoff || !/^[A-Z]{2}$/.test(country || '') || !(device in devices)) {
      continue
    }
    total += count
    countries[country] = (countries[country] || 0) + count
    devices[device] += count
    days[day] = (days[day] || 0) + count
  }

  return {
    total,
    countries: Object.entries(countries)
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    devices,
    days: Object.entries(days)
      .map(([day, count]) => ({ day, count }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    periodDays: 30,
    updatedAt: new Date().toISOString(),
  }
}

export default async function handler(req, res) {
  const cfg = firebaseConfig()
  if (!cfg) {
    res.status(503).json({ error: 'Statistiche non configurate' })
    return
  }

  try {
    if (req.method === 'POST') {
      if (!sameOrigin(req)) {
        res.status(403).json({ error: 'Origine non valida' })
        return
      }
      await recordVisit(req, cfg)
      res.setHeader('Cache-Control', 'no-store')
      res.status(204).end()
      return
    }

    if (req.method === 'GET') {
      const stats = await loadStats(cfg)
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
      res.status(200).json(stats)
      return
    }

    res.setHeader('Allow', 'GET, POST')
    res.status(405).json({ error: 'Metodo non consentito' })
  } catch (error) {
    console.error('stats:', error instanceof Error ? error.message : 'errore')
    res.setHeader('Cache-Control', 'no-store')
    res.status(503).json({ error: 'Statistiche temporaneamente non disponibili' })
  }
}
