// Proxy cache Open-Meteo: una chiamata condivisa da tutti i visitatori
// invece di una per telefono (che faceva scattare il 429 del servizio).
// In caso di limite/guasto a monte si serve l'ultima risposta buona;
// se non ce n'è, 200 con unavailable:true così la console resta pulita
// e il client usa la sua cache locale.

const cache = new Map()
const ALLOWED = ['latitude', 'longitude', 'daily', 'current', 'timezone', 'forecast_days', 'models']

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    res.status(405).json({ error: 'Metodo non consentito' })
    return
  }
  const params = new URLSearchParams()
  for (const key of ALLOWED) {
    const value = req.query?.[key]
    if (typeof value === 'string' && value.length < 500) params.set(key, value)
  }
  const lats = (params.get('latitude') || '').split(',').filter(Boolean)
  const lons = (params.get('longitude') || '').split(',').filter(Boolean)
  const numeric = (v) => Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 180
  if (!lats.length || lats.length !== lons.length || lats.length > 20 || !lats.every(numeric) || !lons.every(numeric)) {
    res.status(400).json({ error: 'Coordinate non valide' })
    return
  }
  params.set('timezone', 'Europe/Rome')
  const key = params.toString()
  const ttl = params.has('current') ? 15 * 60 * 1000 : 3 * 60 * 60 * 1000
  const hit = cache.get(key)
  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=86400')
  if (hit && Date.now() - hit.at < ttl) {
    res.status(200).json(hit.data)
    return
  }
  try {
    const upstream = await fetch(`https://api.open-meteo.com/v1/forecast?${key}`)
    if (!upstream.ok) throw new Error(String(upstream.status))
    const data = await upstream.json()
    cache.set(key, { at: Date.now(), data })
    res.status(200).json(data)
  } catch {
    if (hit) res.status(200).json(hit.data)
    else res.status(200).json({ unavailable: true })
  }
}
