// Notifiche push della web app YammIT!.
// GET            -> { publicKey } (null finché le chiavi VAPID non sono
//                   impostate su Vercel: il client mostra "in preparazione")
// POST subscribe -> salva l'iscrizione in un blob privato (una per
//                   endpoint, percorso = hash dell'endpoint, niente nomi/IP)
// POST unsubscribe -> cancella l'iscrizione
// POST send      -> invio a tutti gli iscritti, solo con header
//                   x-push-secret = PUSH_ADMIN_SECRET (mai dal browser
//                   pubblico). Iscrizioni morte (404/410) ripulite.
import { del, get, list, put } from '@vercel/blob'
import { createHash } from 'node:crypto'
import { sendPush, timingSafeEqualText, vapidKeys } from './_webpush.mjs'

const PREFIX = 'push/v1/'
const pathFor = (endpoint) => `${PREFIX}${createHash('sha256').update(endpoint).digest('hex')}.json`

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  try { return JSON.parse(req.body || '{}') } catch { return {} }
}

function validSubscription(sub) {
  return Boolean(
    sub && typeof sub.endpoint === 'string' && sub.endpoint.startsWith('https://') &&
    typeof sub.keys?.p256dh === 'string' && typeof sub.keys?.auth === 'string',
  )
}

async function allSubscriptions() {
  const out = []
  let cursor
  do {
    const page = await list({ prefix: PREFIX, limit: 1000, cursor })
    for (const blob of page.blobs) {
      try {
        const res = await get(blob.pathname, { access: 'private' })
        if (res?.stream) out.push({ pathname: blob.pathname, sub: JSON.parse(await new Response(res.stream).text()) })
      } catch { /* blob illeggibile: salta */ }
    }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return out
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const keys = vapidKeys()

  if (req.method === 'GET') {
    return res.status(200).json({ publicKey: keys?.publicKey || null })
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })

  const body = readBody(req)

  if (body.action === 'subscribe') {
    if (!validSubscription(body.subscription)) return res.status(400).json({ error: 'subscription' })
    const lang = ['it', 'en', 'es', 'pt'].includes(body.lang) ? body.lang : 'it'
    await put(pathFor(body.subscription.endpoint), JSON.stringify({ ...body.subscription, lang }), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true,
    })
    return res.status(204).end()
  }

  if (body.action === 'unsubscribe') {
    if (typeof body.endpoint !== 'string') return res.status(400).json({ error: 'endpoint' })
    await del(pathFor(body.endpoint)).catch(() => {})
    return res.status(204).end()
  }

  if (body.action === 'send') {
    const secret = process.env.PUSH_ADMIN_SECRET || ''
    if (!secret || !timingSafeEqualText(req.headers['x-push-secret'], secret)) {
      return res.status(401).json({ error: 'unauthorized' })
    }
    if (!keys) return res.status(503).json({ error: 'vapid not configured' })
    const title = String(body.title || 'YammIT!').slice(0, 80)
    const text = String(body.body || '').slice(0, 240)
    const url = typeof body.url === 'string' && body.url.startsWith('https://yammit.app/')
      ? body.url : 'https://yammit.app/'
    if (!text) return res.status(400).json({ error: 'body' })
    const subs = await allSubscriptions()
    let sent = 0
    let removed = 0
    for (const { pathname, sub } of subs) {
      try {
        const status = await sendPush(sub, { title, body: text, url, tag: 'yammit' }, keys)
        if (status === 404 || status === 410) { await del(pathname).catch(() => {}); removed += 1 }
        else if (status >= 200 && status < 300) sent += 1
      } catch { /* singola iscrizione rotta: continua */ }
    }
    return res.status(200).json({ subscribers: subs.length, sent, removed })
  }

  return res.status(400).json({ error: 'action' })
}
