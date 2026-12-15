// Handler HTTP dell'ufficio CSV e fonti, indipendente dallo storage.
// Lo usano la funzione Vercel (storage GitHub) e il dev server Vite
// (storage su file locali). Password, sessione e regole di scrittura
// restano qui, in un posto solo.

import { createHmac, timingSafeEqual, createHash, randomBytes } from 'node:crypto'
import { createAdminActions, AdminError } from './_adminCore.mjs'

const COOKIE = 'yammit_admin'
const SESSION_DAYS = 7

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function safeEqual(a, b) {
  const ha = createHash('sha256').update(String(a)).digest()
  const hb = createHash('sha256').update(String(b)).digest()
  return timingSafeEqual(ha, hb)
}

function parseCookies(req) {
  const out = {}
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const key = part.slice(0, i).trim()
    try {
      out[key] = decodeURIComponent(part.slice(i + 1).trim())
    } catch {
      out[key] = part.slice(i + 1).trim()
    }
  }
  return out
}

async function readBody(req) {
  if (req.body != null) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body)
      } catch {
        throw new AdminError('Corpo della richiesta non valido.')
      }
    }
    return req.body
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 2_500_000) throw new AdminError('Richiesta troppo grande.', 413)
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new AdminError('Corpo della richiesta non valido.')
  }
}

/**
 * @param {object} options
 * @param {object} options.storage listCsvFiles(), readTextFile(rel), commitFiles(message, changes)
 * @param {'github'|'local'} [options.mode]
 * @param {boolean} [options.writable]
 * @param {string} [options.adminPassword]
 * @param {string} [options.sessionSecret]
 * @param {string} [options.repo]
 * @param {string} [options.branch]
 * @param {string} [options.readOnlyReason]
 */
export function createAdminHandler({
  storage,
  mode = 'github',
  writable = true,
  adminPassword = '',
  sessionSecret = '',
  repo = '',
  branch = '',
  readOnlyReason = '',
}) {
  const secret = sessionSecret || (adminPassword ? `yammit-session:${adminPassword}` : randomBytes(32).toString('hex'))
  const logins = new Map()

  function sign(exp) {
    return createHmac('sha256', secret).update(String(exp)).digest('base64url')
  }

  function makeCookie(req) {
    const exp = Date.now() + SESSION_DAYS * 86400 * 1000
    const token = `${exp}.${sign(exp)}`
    const secure = req.headers['x-forwarded-proto'] === 'https' || /^https:/i.test(req.headers.origin || '') ? '; Secure' : ''
    return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secure}`
  }

  function clearCookie() {
    return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`
  }

  function isAuthenticated(req) {
    if (!adminPassword) return false
    const token = parseCookies(req)[COOKIE]
    if (!token) return false
    const dot = token.indexOf('.')
    if (dot < 0) return false
    const exp = Number(token.slice(0, dot))
    const sig = token.slice(dot + 1)
    if (!Number.isFinite(exp) || exp < Date.now()) return false
    return safeEqual(sig, sign(exp))
  }

  function clientIp(req) {
    return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'
  }

  function sameOrigin(req) {
    const origin = req.headers.origin
    if (!origin) return true
    try {
      return new URL(origin).host === req.headers.host
    } catch {
      return false
    }
  }

  return async function adminHandler(req, res) {
    let body = {}
    try {
      if (req.method === 'POST') {
        if (!sameOrigin(req)) return send(res, 403, { error: 'Origine non consentita.' })
        body = await readBody(req)
      } else if (req.method !== 'GET') {
        return send(res, 405, { error: 'Metodo non consentito.' })
      }

      const url = new URL(req.url || '/api/admin-events', 'https://yammit.app')
      const action = body.action || url.searchParams.get('action') || 'session'
      const actions = createAdminActions({ storage, mode, writable })

      if (action === 'session') {
        return send(res, 200, {
          authenticated: isAuthenticated(req),
          configured: Boolean(adminPassword),
          writable,
          mode,
          ...(repo ? { repo } : {}),
          ...(branch ? { branch } : {}),
          ...(readOnlyReason ? { readOnlyReason } : {}),
          ...(adminPassword ? {} : { error: 'ADMIN_PASSWORD non configurato sul server: l\'ufficio è bloccato.' }),
        })
      }

      if (action === 'login') {
        if (!adminPassword) {
          return send(res, 503, { error: 'ADMIN_PASSWORD non configurato sul server. Aggiungila e riprova.' })
        }
        const ip = clientIp(req)
        const now = Date.now()
        const entry = logins.get(ip)
        if (entry && entry.lockedUntil > now) {
          return send(res, 429, { error: 'Troppi tentativi. Aspetta qualche minuto e riprova.' })
        }
        if (!safeEqual(body.password || '', adminPassword)) {
          const fails = (entry && entry.resetAt > now ? entry.fails : 0) + 1
          logins.set(ip, {
            fails,
            resetAt: now + 10 * 60 * 1000,
            lockedUntil: fails >= 8 ? now + 5 * 60 * 1000 : 0,
          })
          return send(res, 401, { error: 'Password non corretta.' })
        }
        logins.delete(ip)
        res.setHeader('Set-Cookie', makeCookie(req))
        return send(res, 200, { ok: true, authenticated: true })
      }

      if (action === 'logout') {
        res.setHeader('Set-Cookie', clearCookie())
        return send(res, 200, { ok: true })
      }

      if (!isAuthenticated(req)) return send(res, 401, { error: 'Sessione scaduta: accedi di nuovo.' })

      let result
      switch (action) {
        case 'data':
          result = await actions.getData()
          break
        case 'save-event':
          result = await actions.saveEvent(body)
          break
        case 'delete-event':
          result = await actions.deleteEvent(body)
          break
        case 'save-csv':
          result = await actions.saveCsvFile(body)
          break
        case 'save-fonti':
          result = await actions.saveFonti(body)
          break
        default:
          return send(res, 400, { error: `Azione sconosciuta: ${action}` })
      }
      return send(res, 200, result)
    } catch (err) {
      const status = err instanceof AdminError && err.status >= 400 && err.status < 600 ? err.status : 500
      const message = err instanceof Error ? err.message : 'Errore imprevisto.'
      return send(res, status, { error: message })
    }
  }
}
