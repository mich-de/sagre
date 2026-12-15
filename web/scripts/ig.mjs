#!/usr/bin/env node
// Pubblica su Instagram @yammit.app con la Graph API ufficiale
// (API Instagram con accesso unificato / Instagram Login): nessuna password,
// nessun browser, nessuna API non ufficiale. Legge IG_ACCESS_TOKEN e
// IG_USER_ID da web/.env.local (ignorato da git) oppure dall'ambiente;
// i token non vengono mai stampati.
//
// Uso: node scripts/ig.mjs <comando> [opzioni]
//   login    scambia un eventuale IG_SHORT_TOKEN e salva token + IG_USER_ID
//   status   verifica account e quota di pubblicazione
//   refresh  rinnova il token long-lived (60 giorni)
//   prepare  converte una locandina in JPEG 1080x1350 (o 1080x1920 con --story)
//   publish  pubblica post, carosello o storia da URL HTTPS pubblici (--yes)
import { parseArgs } from 'node:util'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const envPath = join(webDir, '.env.local')
const igOutDir = join(webDir, 'public', 'posters', 'ig')

const HELP = `Uso: node scripts/ig.mjs <comando> [opzioni]

Comandi:
  login [--short-token]   Valida il token e salva IG_ACCESS_TOKEN + IG_USER_ID in web/.env.local.
                          Con --short-token (o senza IG_ACCESS_TOKEN) scambia IG_SHORT_TOKEN
                          usando IG_APP_SECRET e ottiene il token long-lived di 60 giorni.
  status                  Verifica /me e la quota di pubblicazione delle ultime 24 ore.
  refresh                 Rinnova il token long-lived; riscrive IG_ACCESS_TOKEN in web/.env.local.
  prepare <file> [--story] [--name slug]
                          Converte una locandina in JPEG 1080x1350 (post) o 1080x1920 (storia)
                          in public/posters/ig/ e stampa l'URL pubblico da deployare.
  publish --image <URL> [--image <URL> ...] [--caption TESTO | --caption-file FILE]
          [--alt TESTO] [--story] [--yes]
                          Pubblica su @yammit.app. Piu' --image = carosello (max 10, stesse
                          dimensioni). Senza --yes mostra solo l'anteprima. --story accetta
                          una sola immagine.

Variabili (web/.env.local o ambiente):
  IG_ACCESS_TOKEN, IG_USER_ID, IG_APP_SECRET, IG_SHORT_TOKEN
  IG_PUBLIC_BASE (default https://yammit.app), IG_API_VERSION (default v27.0)
  IG_GRAPH_HOST (default graph.facebook.com per l'accesso unificato;
    per un token Instagram Login: graph.instagram.com)

Note:
  - Il token della dashboard (API Instagram con accesso unificato > Genera token)
    e' gia' long-lived: salvalo in IG_ACCESS_TOKEN con IG_USER_ID e lancia "login".
  - L'API accetta solo JPEG su URL HTTPS pubblici: dopo "prepare" serve il deploy.
  - Limite API: 100 post ogni 24 ore; caroselli contano come un post.
`

function loadEnvFile() {
  if (!existsSync(envPath)) return
  let text = readFileSync(envPath, 'utf8')
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!m) continue
    let value = m[2]
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (value && (process.env[m[1]] === undefined || process.env[m[1]] === '')) process.env[m[1]] = value
  }
}

function saveEnvLocal(updates) {
  const created = !existsSync(envPath)
  const lines = created ? ['# Credenziali locali Instagram @yammit.app — non committare (ignorato da git).'] : readFileSync(envPath, 'utf8').split(/\r?\n/)
  if (lines.length && lines[lines.length - 1] === '') lines.pop()
  const pending = new Map(Object.entries(updates))
  const out = lines.map((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=/)
    if (!m || !pending.has(m[1])) return line
    const value = pending.get(m[1])
    pending.delete(m[1])
    return `${m[1]}=${value}`
  })
  if (created && out.length && !out.some((l) => l.startsWith('IG_ACCESS_TOKEN='))) out.push('')
  for (const [k, v] of pending) out.push(`${k}=${v}`)
  writeFileSync(envPath, `${out.join('\n')}\n`, 'utf8')
}

function apiVersion() {
  return process.env.IG_API_VERSION || 'v27.0'
}

function publicBase() {
  return (process.env.IG_PUBLIC_BASE || 'https://yammit.app').replace(/\/+$/, '')
}

function graphBase() {
  return `https://${process.env.IG_GRAPH_HOST || 'graph.facebook.com'}`
}

async function graphCall(pathname, { token, method = 'GET', query = {}, form, base = graphBase() } = {}) {
  const url = new URL(`${base}${pathname}`)
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  const init = { method }
  if (method === 'POST') {
    const body = new URLSearchParams()
    for (const [k, v] of Object.entries(form || {})) {
      if (v !== undefined && v !== null && v !== '') body.set(k, String(v))
    }
    if (token) body.set('access_token', token)
    init.body = body
  } else if (token) {
    url.searchParams.set('access_token', token)
  }
  const res = await fetch(url, init)
  const text = await res.text()
  let json = {}
  if (text) {
    try {
      json = JSON.parse(text)
    } catch {
      json = {}
    }
  }
  const err = json.error
  if (!res.ok || err) {
    const message = (err && err.message) || json.error_message || text.slice(0, 200) || res.statusText
    const details = [
      String(res.status),
      err && err.code != null ? `code ${err.code}` : null,
      err && err.error_subcode != null ? `subcode ${err.error_subcode}` : null,
    ].filter(Boolean).join(', ')
    throw new Error(`Instagram API: ${message} (${details})`)
  }
  return json
}

function requireAuth() {
  const token = process.env.IG_ACCESS_TOKEN
  const userId = process.env.IG_USER_ID
  if (!token) throw new Error('IG_ACCESS_TOKEN mancante. Salvalo in web/.env.local (vedi README).')
  if (!userId) throw new Error('IG_USER_ID mancante. Lancia "node scripts/ig.mjs login" per ricavarlo.')
  return { token, userId }
}

async function fetchMe(token, userIdHint) {
  // Con l'accesso unificato il token e' di un System User: /me non e'
  // l'account Instagram, quindi si interroga direttamente IG_USER_ID.
  if (userIdHint) {
    const user = await graphCall(`/${apiVersion()}/${userIdHint}`, { token, query: { fields: 'id,username' } })
    if (!user.username) throw new Error(`L'account Instagram ${userIdHint} non ha restituito username.`)
    return { userId: String(user.id || userIdHint), username: user.username }
  }
  const me = await graphCall(`/${apiVersion()}/me`, { token, query: { fields: 'user_id,username' } })
  const userId = String(me.user_id || '')
  if (!userId || !me.username) {
    throw new Error('Impossibile ricavare l\'account Instagram da /me: imposta IG_USER_ID in web/.env.local.')
  }
  return { userId, username: me.username }
}

async function publishingLimit(token, userId) {
  const res = await graphCall(`/${apiVersion()}/${userId}/content_publishing_limit`, {
    token,
    query: { fields: 'quota_used,config' },
  })
  const data = (res.data && res.data[0]) || {}
  const config = data.config || {}
  const total = Number(config.quota_total ?? data.quota_total)
  const used = Number(data.quota_used ?? config.quota_used ?? 0)
  return { total, used }
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function cmdLogin(opts) {
  let token = process.env.IG_ACCESS_TOKEN
  const wantExchange = Boolean(opts['short-token']) || !token
  if (wantExchange) {
    const shortToken = process.env.IG_SHORT_TOKEN
    if (!shortToken) {
      throw new Error('Manca IG_ACCESS_TOKEN e non c\'e\' IG_SHORT_TOKEN da scambiare in web/.env.local.')
    }
    const secret = process.env.IG_APP_SECRET
    if (!secret) throw new Error('IG_SHORT_TOKEN presente ma manca IG_APP_SECRET (Instagram App Secret).')
    const exchanged = await graphCall('/access_token', {
      query: { grant_type: 'ig_exchange_token', client_secret: secret, access_token: shortToken },
    })
    if (!exchanged.access_token) throw new Error('Lo scambio non ha restituito un access_token.')
    token = exchanged.access_token
    console.log(`Token long-lived ottenuto: ${Math.round(Number(exchanged.expires_in || 0) / 86400)} giorni.`)
  }
  if (!token) throw new Error('Nessun token: metti IG_ACCESS_TOKEN in web/.env.local.')
  const me = await fetchMe(token, process.env.IG_USER_ID)
  if (process.env.IG_USER_ID && process.env.IG_USER_ID !== me.userId) {
    console.warn(`Nota: IG_USER_ID precedente (${process.env.IG_USER_ID}) diverso da quello dell'account; lo aggiorno.`)
  }
  saveEnvLocal({ IG_ACCESS_TOKEN: token, IG_USER_ID: me.userId })
  console.log(`OK: @${me.username} (user_id ${me.userId}). Credenziali salvate in web/.env.local.`)
}

async function cmdStatus() {
  const { token, userId } = requireAuth()
  const me = await fetchMe(token, userId)
  if (me.userId !== userId) {
    console.warn(`Attenzione: IG_USER_ID in .env.local (${userId}) diverso dall'account (${me.userId}).`)
  }
  console.log(`Account: @${me.username} (user_id ${me.userId})`)
  try {
    const limit = await publishingLimit(token, userId)
    if (Number.isFinite(limit.total) && Number.isFinite(limit.used)) {
      console.log(`Quota pubblicazione: ${limit.used}/${limit.total} nelle ultime 24 ore.`)
    } else {
      console.warn('Quota pubblicazione: risposta senza totali, riprova piu\' tardi.')
    }
  } catch (err) {
    console.warn(`Quota non verificata: ${err.message}`)
  }
  console.log('Token valido. Rigenera il token dalla dashboard prima della scadenza.')
}

async function cmdRefresh() {
  const { token } = requireAuth()
  const res = await graphCall('/refresh_access_token', {
    query: { grant_type: 'ig_refresh_token', access_token: token },
  })
  if (!res.access_token) throw new Error('Il refresh non ha restituito un access_token.')
  saveEnvLocal({ IG_ACCESS_TOKEN: res.access_token })
  console.log(`Token rinnovato: ${Math.round(Number(res.expires_in || 0) / 86400)} giorni. Riscritto IG_ACCESS_TOKEN in web/.env.local.`)
}

async function cmdPrepare(positionals, opts) {
  const src = positionals[1]
  if (!src) throw new Error('Uso: node scripts/ig.mjs prepare <locandina> [--story] [--name slug]')
  if (!existsSync(src)) throw new Error(`File non trovato: ${src}`)
  const story = Boolean(opts.story)
  const width = 1080
  const height = story ? 1920 : 1350
  const name = slugify(opts.name || basename(src, extname(src)))
  if (!name) throw new Error('Nome immagine non valido.')
  const fileName = story ? `${name}-story.jpg` : `${name}.jpg`
  mkdirSync(igOutDir, { recursive: true })
  const outPath = join(igOutDir, fileName)
  const info = await sharp(src)
    .flatten({ background: '#ffffff' })
    .resize(width, height, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(outPath)
  const rel = relative(webDir, outPath).replaceAll('\\', '/').replace(/^public\//, '')
  console.log(`Scritto public/${rel} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`)
  console.log(`URL pubblico: ${publicBase()}/${rel}`)
  console.log('Fai il deploy (commit e push su main con [deploy] nel messaggio) prima di pubblicare: l\'URL deve rispondere 200 JPEG.')
}

async function checkPublicImage(raw) {
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`URL non valido: ${raw}`)
  }
  if (url.protocol !== 'https:') throw new Error(`Serve un URL HTTPS pubblico: ${raw}`)
  let res = await fetch(url, { method: 'HEAD' })
  if (res.status === 405 || res.status === 403) {
    res = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-1023' } })
  }
  if (!res.ok) throw new Error(`Immagine non raggiungibile (${res.status}): ${raw}`)
  const type = res.headers.get('content-type') || ''
  if (!/^image\/jpe?g/i.test(type)) {
    throw new Error(`L'API accetta solo JPEG: ${raw} risponde "${type || 'senza content-type'}".`)
  }
  const length = Number(res.headers.get('content-length') || 0)
  if (length > 8 * 1024 * 1024) throw new Error(`Immagine oltre 8 MB: ${raw}`)
}

async function waitFinished(containerId, token) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const state = await graphCall(`/${apiVersion()}/${containerId}`, {
      token,
      query: { fields: 'status_code,status' },
    })
    if (state.status_code === 'FINISHED' || state.status_code === 'PUBLISHED') return
    if (state.status_code === 'ERROR' || state.status_code === 'EXPIRED') {
      throw new Error(`Contenitore ${containerId} non pronto: ${state.status || state.status_code}`)
    }
    await sleep(2000)
  }
  throw new Error(`Timeout in attesa del contenitore ${containerId}.`)
}

async function cmdPublish(opts) {
  const images = opts.image || []
  if (!images.length) throw new Error('Serve almeno --image <URL HTTPS JPEG> (ripetibile per il carosello).')
  const story = Boolean(opts.story)
  if (story && images.length > 1) throw new Error('Una storia accetta una sola immagine.')
  if (!story && images.length > 10) throw new Error('Un carosello accetta al massimo 10 immagini.')
  let caption = ''
  if (opts['caption-file']) caption = readFileSync(opts['caption-file'], 'utf8')
  if (opts.caption) caption = opts.caption
  caption = caption.replace(/\r\n/g, '\n').trim()
  if (caption.length > 2200) throw new Error(`Didascalia troppo lunga: ${caption.length} caratteri (max 2200).`)
  if (opts.alt && opts.alt.length > 1000) throw new Error('Alt text oltre 1000 caratteri.')
  for (const url of images) await checkPublicImage(url)

  const kind = story ? 'storia' : images.length > 1 ? `carosello (${images.length} immagini)` : 'post immagine'
  console.log(`Tipo: ${kind}`)
  images.forEach((url, index) => console.log(`  ${index + 1}. ${url}`))
  if (caption) console.log(`Didascalia (${caption.length}/2200):\n${caption}`)
  else if (!story) console.log('Didascalia: nessuna')
  if (opts.alt && !story && images.length === 1) console.log(`Alt text: ${opts.alt}`)

  if (!opts.yes) {
    console.log('Anteprima soltanto: aggiungi --yes per pubblicare davvero su @yammit.app.')
    return
  }

  const { token, userId } = requireAuth()
  try {
    const limit = await publishingLimit(token, userId)
    console.log(`Quota API: ${limit.used}/${limit.total} nelle ultime 24 ore.`)
    if (Number.isFinite(limit.total) && Number.isFinite(limit.used) && limit.used >= limit.total) {
      throw new Error('Quota pubblicazione esaurita: riprova piu\' tardi. Nessun post pubblicato.')
    }
  } catch (err) {
    if (/Quota pubblicazione/.test(err.message)) throw err
    console.warn(`Quota non verificata: ${err.message}`)
  }

  const version = apiVersion()
  let containerId
  if (images.length === 1) {
    const form = { image_url: images[0] }
    if (story) form.media_type = 'STORIES'
    else if (caption) form.caption = caption
    if (!story && opts.alt) form.alt_text = opts.alt
    const created = await graphCall(`/${version}/${userId}/media`, { token, method: 'POST', form })
    await waitFinished(created.id, token)
    containerId = created.id
    console.log(`Contenitore pronto: ${containerId}`)
  } else {
    const children = []
    for (const url of images) {
      const created = await graphCall(`/${version}/${userId}/media`, {
        token,
        method: 'POST',
        form: { image_url: url, is_carousel_item: 'true' },
      })
      await waitFinished(created.id, token)
      children.push(created.id)
    }
    const form = { media_type: 'CAROUSEL', children: children.join(',') }
    if (caption) form.caption = caption
    const parent = await graphCall(`/${version}/${userId}/media`, { token, method: 'POST', form })
    await waitFinished(parent.id, token)
    containerId = parent.id
    console.log(`Carosello pronto: ${containerId} (${children.length} elementi)`)
  }

  const published = await graphCall(`/${version}/${userId}/media_publish`, {
    token,
    method: 'POST',
    form: { creation_id: containerId },
  })
  console.log(`Pubblicato: media id ${published.id}`)
  try {
    const info = await graphCall(`/${version}/${published.id}`, { token, query: { fields: 'permalink' } })
    if (info.permalink) console.log(`Link: ${info.permalink}`)
  } catch {
    // Il permalink e' un extra: il post e' gia' pubblicato.
  }
}

async function main() {
  loadEnvFile()
  const { values: opts, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      'short-token': { type: 'boolean' },
      story: { type: 'boolean' },
      image: { type: 'string', multiple: true },
      caption: { type: 'string' },
      'caption-file': { type: 'string' },
      alt: { type: 'string' },
      name: { type: 'string' },
      yes: { type: 'boolean' },
    },
  })
  const command = positionals[0]
  if (opts.help || !command || command === 'help') {
    console.log(HELP)
    return
  }
  switch (command) {
    case 'login':
      await cmdLogin(opts)
      break
    case 'status':
      await cmdStatus()
      break
    case 'refresh':
      await cmdRefresh()
      break
    case 'prepare':
      await cmdPrepare(positionals, opts)
      break
    case 'publish':
      await cmdPublish(opts)
      break
    default:
      throw new Error(`Comando sconosciuto: ${command}. Usa --help.`)
  }
}

main().catch((err) => {
  console.error(`Errore: ${err.message}`)
  process.exit(1)
})
