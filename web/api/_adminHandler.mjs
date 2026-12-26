// Handler HTTP dell'ufficio CSV e fonti, indipendente dallo storage.
// Lo usano la funzione Vercel (storage GitHub) e il dev server Vite
// (storage su file locali). Password, sessione e regole di scrittura
// restano qui, in un posto solo.

import { createHmac, timingSafeEqual, createHash, randomBytes } from 'node:crypto'
import { createAdminActions, AdminError } from './_adminCore.mjs'

const COOKIE = 'yammit_admin'
const SESSION_DAYS = 7
const TOTP_STEP = 30
const TOTP_ISSUER = 'YammIT'
const TOTP_LABEL = 'YammIT! Ufficio CSV'

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function normalizeBase32(value) {
  return String(value || '').toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '')
}

function base32Decode(value) {
  const clean = normalizeBase32(value)
  if (!clean || /[^A-Z2-7]/.test(clean)) return Buffer.alloc(0)
  let bits = 0
  let acc = 0
  const out = []
  for (const ch of clean) {
    acc = (acc << 5) | B32.indexOf(ch)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((acc >>> bits) & 0xff)
    }
  }
  return Buffer.from(out)
}

function base32Encode(buf) {
  let bits = 0
  let acc = 0
  let out = ''
  for (const byte of buf) {
    acc = (acc << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += B32[(acc >>> bits) & 31]
    }
  }
  if (bits > 0) out += B32[(acc << (5 - bits)) & 31]
  return out
}

function hotp(key, counter) {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(counter))
  const h = createHmac('sha1', key).update(msg).digest()
  const offset = h[h.length - 1] & 0x0f
  const bin = ((h[offset] & 0x7f) << 24) | (h[offset + 1] << 16) | (h[offset + 2] << 8) | h[offset + 3]
  return String(bin % 1_000_000).padStart(6, '0')
}

/** Verifica un codice TOTP a 6 cifre, tollerando ±1 finestra da 30 secondi. */
function verifyTotp(key, code, now = Date.now()) {
  if (!key || key.length < 10) return false
  const clean = String(code || '').replace(/\D/g, '')
  if (clean.length !== 6) return false
  const step = Math.floor(now / 1000 / TOTP_STEP)
  for (let delta = -1; delta <= 1; delta++) {
    const candidate = hotp(key, step + delta)
    const a = Buffer.from(candidate)
    const b = Buffer.from(clean)
    if (a.length === b.length && timingSafeEqual(a, b)) return step + delta
  }
  return false
}

function totpUri(secret) {
  const params = new URLSearchParams({
    secret,
    issuer: TOTP_ISSUER,
    algorithm: 'SHA1',
    digits: '6',
    period: String(TOTP_STEP),
  })
  return `otpauth://totp/${encodeURIComponent(TOTP_LABEL)}?${params.toString()}`
}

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
    if (size > 6_000_000) throw new AdminError('Richiesta troppo grande (locandine: massimo 3 MB).', 413)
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
 * @param {string} [options.totpSecret] segreto base32 per 2FA TOTP (ADMIN_TOTP_SECRET, fallback)
 * @param {object} [options.totpStore] archivio 2FA gestito dal sito: load(), save(record)
 * @param {object} [options.instagram] servizio Instagram creato da createInstagramService()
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
  totpSecret = '',
  totpStore = null,
  instagram = null,
  repo = '',
  branch = '',
  readOnlyReason = '',
}) {
  const secret = sessionSecret || (adminPassword ? `yammit-session:${adminPassword}` : randomBytes(32).toString('hex'))
  const logins = new Map()
  const envTotpRaw = String(totpSecret || '').trim()
  const envTotpKey = normalizeBase32(envTotpRaw) ? base32Decode(envTotpRaw) : Buffer.alloc(0)
  const totpStoreReady = Boolean(totpStore && typeof totpStore.load === 'function' && typeof totpStore.save === 'function')
  const usedTotpSteps = new Map()

  async function resolveTotp() {
    if (totpStoreReady) {
      let record
      try {
        record = await totpStore.load()
      } catch {
        return { active: false, invalid: false, unavailable: true, source: '', key: Buffer.alloc(0) }
      }
      if (record) {
        if (record.active === false) {
          return { active: false, invalid: false, unavailable: false, source: 'site', key: Buffer.alloc(0) }
        }
        const raw = normalizeBase32(record.secret || '')
        const key = raw ? base32Decode(raw) : Buffer.alloc(0)
        if (record.active === true && key.length >= 10) {
          return { active: true, invalid: false, unavailable: false, source: 'site', key }
        }
        return { active: false, invalid: true, unavailable: false, source: 'site', key: Buffer.alloc(0) }
      }
    }
    if (envTotpRaw) {
      if (envTotpKey.length >= 10) {
        return { active: true, invalid: false, unavailable: false, source: 'env', key: envTotpKey }
      }
      return { active: false, invalid: true, unavailable: false, source: 'env', key: Buffer.alloc(0) }
    }
    return { active: false, invalid: false, unavailable: false, source: '', key: Buffer.alloc(0) }
  }

  function totpProblem(totp) {
    if (totp.unavailable) {
      return 'Archivio sicuro 2FA non raggiungibile: accesso con password sospeso per sicurezza. Riprova tra poco.'
    }
    if (totp.invalid) {
      return totp.source === 'env'
        ? 'ADMIN_TOTP_SECRET non valida: usa il segreto base32 generato dall\'ufficio.'
        : 'Segreto 2FA archiviato non valido: l\'accesso è bloccato.'
    }
    return ''
  }

  function makeSetupToken(nextSecret) {
    const payload = Buffer.from(JSON.stringify({ s: nextSecret, exp: Date.now() + 10 * 60 * 1000 })).toString('base64url')
    const sig = createHmac('sha256', secret).update(`totp-setup:${payload}`).digest('base64url')
    return `${payload}.${sig}`
  }

  function readSetupToken(token) {
    const parts = String(token || '').split('.')
    if (parts.length !== 2 || !parts[0] || !parts[1]) return ''
    const expected = createHmac('sha256', secret).update(`totp-setup:${parts[0]}`).digest('base64url')
    if (!safeEqual(parts[1], expected)) return ''
    try {
      const data = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'))
      if (!data || typeof data.s !== 'string' || !Number.isFinite(data.exp) || data.exp < Date.now()) return ''
      const key = base32Decode(data.s)
      return key.length >= 10 ? normalizeBase32(data.s) : ''
    } catch {
      return ''
    }
  }

  async function saveTotpStore(record) {
    try {
      await totpStore.save(record)
    } catch {
      throw new AdminError('Salvataggio della configurazione 2FA non riuscito: riprova tra poco.', 503)
    }
  }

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
        const totp = await resolveTotp()
        const problem = totpProblem(totp)
        return send(res, 200, {
          authenticated: isAuthenticated(req),
          configured: Boolean(adminPassword),
          writable,
          mode,
          totpRequired: totp.active,
          totpConfigured: totp.active,
          ...(problem ? { totpError: problem } : {}),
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
        const totp = await resolveTotp()
        if (totp.unavailable || totp.invalid) {
          return send(res, 503, { error: totpProblem(totp) })
        }
        const ip = clientIp(req)
        const now = Date.now()
        const entry = logins.get(ip)
        if (entry && entry.lockedUntil > now) {
          return send(res, 429, { error: 'Troppi tentativi. Aspetta qualche minuto e riprova.' })
        }
        const fail = () => {
          const fails = (entry && entry.resetAt > now ? entry.fails : 0) + 1
          logins.set(ip, {
            fails,
            resetAt: now + 10 * 60 * 1000,
            lockedUntil: fails >= 8 ? now + 5 * 60 * 1000 : 0,
          })
        }
        if (!safeEqual(body.password || '', adminPassword)) {
          fail()
          return send(res, 401, { error: 'Password non corretta.', ...(totp.active ? { totpRequired: true } : {}) })
        }
        if (totp.active) {
          const code = String(body.code || body.totp || '').trim()
          if (!code) {
            fail()
            return send(res, 401, {
              error: 'Inserisci il codice a 6 cifre dell\'app authenticator.',
              totpRequired: true,
            })
          }
          if (verifyTotp(totp.key, code, now) === false) {
            fail()
            return send(res, 401, {
              error: 'Codice 2FA non valido o scaduto: usa il codice attuale dell\'app.',
              totpRequired: true,
            })
          }
          // Lo stesso codice non si può riusare nella stessa finestra.
          for (const [usedCode, usedAt] of usedTotpSteps) {
            if (now - usedAt > 2 * TOTP_STEP * 1000) usedTotpSteps.delete(usedCode)
          }
          const cleanCode = code.replace(/\D/g, '')
          if (usedTotpSteps.has(cleanCode)) {
            fail()
            return send(res, 401, {
              error: 'Codice 2FA già usato: aspetta il codice successivo.',
              totpRequired: true,
            })
          }
          usedTotpSteps.set(cleanCode, now)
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
        case 'save-changelog-entry':
          result = await actions.saveChangelogEntry(body)
          break
        case 'instagram-status': {
          if (!instagram) {
            return send(res, 200, {
              configured: false,
              missing: ['IG_ACCESS_TOKEN', 'IG_USER_ID'],
              account: '@yammit.app',
            })
          }
          return send(res, 200, instagram.status())
        }
        case 'instagram-preview': {
          if (!instagram) {
            return send(res, 503, { error: 'Anteprima Instagram non disponibile sul server.' })
          }
          const found = actions.findEventSeries
            ? await actions.findEventSeries(body)
            : { event: await actions.findEvent(body), series: [], existingPostUrl: '' }
          const [preview, dup] = await Promise.all([
            instagram.previewEvent({
              event: found.event,
              mode: body.mode,
              posterOrder: body.posterOrder,
              readTextFile: (rel) => storage.readTextFile(rel),
            }),
            instagram.findPublishedDuplicate
              ? instagram.findPublishedDuplicate({
                  event: found.event,
                  series: found.series,
                  recordedPermalink: found.existingPostUrl,
                })
              : Promise.resolve({ checked: false, checkedCount: 0, duplicateUrl: found.existingPostUrl || '', reason: '' }),
          ])
          result = {
            ...preview,
            series: (found.series || []).map((row) => ({
              id: row.id,
              titolo: row.titolo,
              inizio: row.inizio,
              fine: row.fine,
              tutto_giorno: row.tutto_giorno,
              luogo: row.luogo,
              descrizione: row.descrizione,
            })),
            existingPostUrl: dup.duplicateUrl || '',
            checkedInstagramProfile: Boolean(dup.checked),
            checkedPostsCount: Number(dup.checkedCount || 0),
          }
          break
        }
        case 'instagram-publish': {
          if (!instagram) {
            return send(res, 503, { error: 'Pubblicazione Instagram non disponibile sul server.' })
          }
          if (body.confirmed !== true) {
            return send(res, 400, { error: 'Serve conferma esplicita prima di pubblicare su Instagram.' })
          }
          const found = actions.findEventSeries
            ? await actions.findEventSeries(body)
            : { event: await actions.findEvent(body), series: [], existingPostUrl: '' }
          const dup = instagram.findPublishedDuplicate
            ? await instagram.findPublishedDuplicate({
                event: found.event,
                series: found.series,
                recordedPermalink: found.existingPostUrl,
                force: true,
              })
            : { checked: false, checkedCount: 0, duplicateUrl: found.existingPostUrl || '', reason: '' }
          if (body.mode !== 'story' && dup.duplicateUrl && body.forceRepublish !== true) {
            return send(res, 409, {
              error: `Post già presente sul tuo Instagram @yammit.app: ${dup.duplicateUrl}`,
              existingPostUrl: dup.duplicateUrl,
              checkedInstagramProfile: Boolean(dup.checked),
            })
          }
          const caption = String(body.caption ?? '').replace(/\r\n/g, '\n').trim()
          result = await instagram.publishEvent({
            event: found.event,
            caption,
            mode: body.mode,
            posterOrder: body.posterOrder,
            readTextFile: (rel) => storage.readTextFile(rel),
          })
          if (result?.permalink && actions.recordInstagramPost) {
            try {
              const recorded = await actions.recordInstagramPost({ ...body, permalink: result.permalink })
              result = { ...result, recorded: Boolean(recorded?.recorded), recordedCount: recorded?.updated || 0 }
            } catch (err) {
              result = {
                ...result,
                recorded: false,
                recordWarning: err instanceof Error ? err.message : 'Permalink non registrato sulle schede.',
              }
            }
          }
          break
        }
        case 'security': {
          const totp = await resolveTotp()
          const problem = totpProblem(totp)
          return send(res, 200, {
            passwordConfigured: Boolean(adminPassword),
            totpConfigured: totp.active,
            totpRequired: totp.active,
            totpInvalid: totp.invalid,
            totpSource: totp.source || '',
            totpCanManage: totpStoreReady,
            totpStoreAvailable: !totp.unavailable,
            ...(problem ? { totpError: problem } : {}),
            sessionDays: SESSION_DAYS,
          })
        }
        case 'totp-generate': {
          if (!totpStoreReady) {
            return send(res, 503, { error: 'Archivio sicuro 2FA non configurato sul server.' })
          }
          const totp = await resolveTotp()
          if (totp.unavailable) {
            return send(res, 503, { error: 'Archivio sicuro 2FA non raggiungibile: riprova tra poco.' })
          }
          const nextSecret = base32Encode(randomBytes(20))
          return send(res, 200, {
            ok: true,
            secret: nextSecret,
            otpauthUrl: totpUri(nextSecret),
            setupToken: makeSetupToken(nextSecret),
            stepSeconds: TOTP_STEP,
            digits: 6,
            algorithm: 'SHA1',
          })
        }
        case 'totp-enable': {
          if (!totpStoreReady) {
            return send(res, 503, { error: 'Archivio sicuro 2FA non configurato sul server.' })
          }
          const nextSecret = readSetupToken(body.setupToken)
          if (!nextSecret) {
            return send(res, 400, { error: 'Richiesta di attivazione scaduta: genera un nuovo segreto e riprova.' })
          }
          const code = String(body.code || body.totp || '').trim()
          if (!code) {
            return send(res, 400, { error: 'Inserisci il codice a 6 cifre mostrato dall\'app authenticator.' })
          }
          if (verifyTotp(base32Decode(nextSecret), code) === false) {
            return send(res, 400, { error: 'Codice 2FA non valido o scaduto: usa il codice attuale mostrato dall\'app.' })
          }
          await saveTotpStore({ active: true, secret: nextSecret })
          return send(res, 200, { ok: true, totpConfigured: true, totpSource: 'site' })
        }
        case 'totp-disable': {
          if (!totpStoreReady) {
            return send(res, 503, { error: 'Archivio sicuro 2FA non configurato sul server.' })
          }
          const totp = await resolveTotp()
          if (totp.unavailable) {
            return send(res, 503, { error: 'Archivio sicuro 2FA non raggiungibile: riprova tra poco.' })
          }
          if (!totp.active) {
            return send(res, 200, { ok: true, totpConfigured: false })
          }
          const code = String(body.code || body.totp || '').trim()
          if (verifyTotp(totp.key, code) === false) {
            return send(res, 400, { error: 'Codice 2FA non valido o scaduto: usa il codice attuale mostrato dall\'app.' })
          }
          await saveTotpStore({ active: false })
          return send(res, 200, { ok: true, totpConfigured: false })
        }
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
