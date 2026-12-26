// Pubblicazione Instagram @yammit.app dall'ufficio: Graph API ufficiale,
// token solo lato server (mai nel browser o nei log). La locandina diventa
// un JPEG 1080x1350, viene caricata su un URL pubblico e il post parte solo
// con conferma esplicita dell'ufficio.

import { AdminError } from './_adminCore.mjs'
import { validatePosterBase64 } from './_poster.mjs'
import { composeInstagramCard, composeInstagramStory, CARD_HEIGHT, CARD_WIDTH } from './_instagramCard.mjs'

const ACCOUNT_USERNAME = 'yammit.app'
const DEFAULT_VERSION = 'v27.0'
const DEFAULT_GRAPH_HOST = 'graph.facebook.com'
const POST_MAX = 2200
const ALT_MAX = 1000
const MAX_REMOTE_BYTES = 15 * 1024 * 1024
const POLL_ATTEMPTS = 20
const POLL_MS = 1500
const MEDIA_CACHE_MS = 30_000
const MAX_MEDIA_CHECK = 150

function normalizePermalink(url) {
  return String(url || '')
    .trim()
    .toLowerCase()
    .replace(/^http:\/\//, 'https://')
    .replace(/\/+$/, '')
}

function normalizeMatchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function graphErrorText(json, text, res) {
  const err = json && json.error
  const message =
    (err && err.message) ||
    (json && json.error_message) ||
    String(text || '').slice(0, 200) ||
    res.statusText ||
    'errore'
  const details = [
    String(res.status),
    err && err.code != null ? `code ${err.code}` : null,
    err && err.error_subcode != null ? `subcode ${err.error_subcode}` : null,
  ]
    .filter(Boolean)
    .join(', ')
  return `${message} (${details})`
}

async function graphCall(pathname, { token, method = 'GET', query = {}, form, base, fetchImpl = fetch } = {}) {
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
  let res
  try {
    res = await fetchImpl(url, init)
  } catch (err) {
    throw new AdminError(
      `Instagram API non raggiungibile: ${err instanceof Error ? err.message : 'errore di rete'}.`,
      502,
    )
  }
  const text = await res.text()
  let json = {}
  if (text) {
    try {
      json = JSON.parse(text)
    } catch {
      json = {}
    }
  }
  if (!res.ok || (json && json.error)) {
    throw new AdminError(`Instagram API: ${graphErrorText(json, text, res)}`, res.status === 429 ? 429 : 502)
  }
  return json
}

async function checkPublicJpeg(raw, fetchImpl) {
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new AdminError('URL pubblico dell\'immagine non valido.', 502)
  }
  if (url.protocol !== 'https:') {
    throw new AdminError('L\'immagine per Instagram deve avere un URL HTTPS pubblico.', 502)
  }
  let res
  try {
    res = await fetchImpl(url, { method: 'HEAD' })
    if (res.status === 405 || res.status === 403) {
      res = await fetchImpl(url, { method: 'GET', headers: { Range: 'bytes=0-1023' } })
    }
  } catch (err) {
    throw new AdminError(
      `Immagine pubblica non raggiungibile per Instagram: ${err instanceof Error ? err.message : 'errore di rete'}.`,
      502,
    )
  }
  if (!res.ok) throw new AdminError(`Immagine pubblica non raggiungibile (${res.status}) per Instagram.`, 502)
  const type = res.headers?.get?.('content-type') || ''
  if (!/^image\/jpe?g/i.test(type)) {
    throw new AdminError(
      `Instagram accetta solo JPEG: l'URL pubblico risponde "${type || 'senza content-type'}".`,
      502,
    )
  }
  const length = Number(res.headers?.get?.('content-length') || 0)
  if (length > 8 * 1024 * 1024) throw new AdminError('Immagine JPEG oltre 8 MB: Instagram non la accetta.', 502)
}

async function loadPosterBuffer(event, readTextFile, fetchImpl, posterValue) {
  const loc = String(posterValue ?? event?.locandina ?? '').trim()
  if (!loc) throw new AdminError('Evento senza locandina: caricane una prima di creare il post Instagram.', 400)
  const local = loc.match(/(?:^|\/)posters\/([A-Za-z0-9][A-Za-z0-9._-]*)\.(?:webp|svg)(?:[?#].*)?$/i)
  if (local && !local[1].includes('..')) {
    const rel = `posters-src/${local[1]}.webp.b64`
    const text = await readTextFile(rel)
    if (!text) {
      throw new AdminError('Sorgente della locandina non trovata nel repository: ricarica la locandina dall\'ufficio.', 404)
    }
    try {
      const { base64 } = validatePosterBase64(text)
      return Buffer.from(base64, 'base64')
    } catch (err) {
      throw new AdminError(`Locandina non valida: ${err instanceof Error ? err.message : 'file corrotto'}.`, 400)
    }
  }
  if (/^https:\/\//i.test(loc)) {
    let res
    try {
      res = await fetchImpl(loc, { signal: AbortSignal.timeout(15000) })
    } catch (err) {
      throw new AdminError(
        `Locandina esterna non raggiungibile: ${err instanceof Error ? err.message : 'errore di rete'}.`,
        502,
      )
    }
    if (!res.ok) throw new AdminError(`Locandina esterna non raggiungibile (${res.status}).`, 502)
    const type = res.headers?.get?.('content-type') || ''
    if (!/^image\//i.test(type)) throw new AdminError('La locandina esterna non è un\'immagine.', 400)
    const length = Number(res.headers?.get?.('content-length') || 0)
    if (length > MAX_REMOTE_BYTES) throw new AdminError('Locandina esterna troppo pesante (massimo 15 MB).', 400)
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length > MAX_REMOTE_BYTES) throw new AdminError('Locandina esterna troppo pesante (massimo 15 MB).', 400)
    return buf
  }
  throw new AdminError(
    'Locandina non supportata: usa una locandina WebP del repository o un URL HTTPS di immagine.',
    400,
  )
}

/** Copertina + locandine extra dell'evento, deduplicate, massimo 4. */
export function eventPosters(event) {
  const extra = String(event?.locandine_extra || '').split('|').map((x) => x.trim()).filter(Boolean)
  return [...new Set([String(event?.locandina || '').trim(), ...extra].filter(Boolean))].slice(0, 4)
}

function resolveMode(event, mode, posterOrder) {
  const posters = eventPosters(event)
  if (!posters.length) throw new AdminError('Evento senza locandina: caricane una prima di creare il post Instagram.', 400)
  const wanted = mode === 'story' ? 'story' : mode === 'carousel' || (mode == null && posters.length > 1) ? 'carousel' : 'card'
  if (wanted === 'carousel' && posters.length < 2) {
    throw new AdminError('Carosello non disponibile: serve almeno una locandina extra.', 400)
  }
  let order = posters.map((_, i) => i)
  if (posterOrder != null) {
    if (!Array.isArray(posterOrder) || posterOrder.length !== posters.length) {
      throw new AdminError('Ordine locandine non valido.', 400)
    }
    order = posterOrder.map((n) => Number(n))
    if (new Set(order).size !== posters.length || order.some((n) => !Number.isInteger(n) || n < 0 || n >= posters.length)) {
      throw new AdminError('Ordine locandine non valido.', 400)
    }
  }
  return { mode: wanted, posters: order.map((i) => posters[i]), posterOrder: order }
}

async function renderSlides(event, readTextFile, fetchImpl, mode, posterOrder) {
  if (typeof readTextFile !== 'function') throw new AdminError('Archivio eventi non disponibile.', 503)
  const resolved = resolveMode(event, mode, posterOrder)
  if (resolved.mode === 'card' || resolved.mode === 'story') {
    const posterBuffer = await loadPosterBuffer(event, readTextFile, fetchImpl, resolved.posters[0])
    const card = resolved.mode === 'story' ? await composeInstagramStory(posterBuffer, event) : await composeInstagramCard(posterBuffer, event)
    return { ...resolved, slides: [card], card }
  }
  /* Anche nei caroselli ogni slide mantiene la cornice Banditore YammIT!
     (testata con marchio, cornice inchiostro e fascia inferiore con data/luogo/fonte). */
  const slides = []
  for (const poster of resolved.posters) {
    const buffer = await loadPosterBuffer(event, readTextFile, fetchImpl, poster)
    slides.push(await composeInstagramCard(buffer, event))
  }
  return { ...resolved, slides, card: slides[0] ?? null }
}

export function createInstagramService({
  token = '',
  userId = '',
  apiVersion = DEFAULT_VERSION,
  graphHost = DEFAULT_GRAPH_HOST,
  uploadImage,
  fetchImpl = fetch,
  wait = sleep,
} = {}) {
  const tokenClean = String(token || '').trim()
  const userIdClean = String(userId || '').trim()
  const version = String(apiVersion || DEFAULT_VERSION).trim().replace(/^\/+|\/+$/g, '') || DEFAULT_VERSION
  const host =
    String(graphHost || DEFAULT_GRAPH_HOST)
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '') || DEFAULT_GRAPH_HOST
  const base = `https://${host}`
  const missing = []
  if (!tokenClean) missing.push('IG_ACCESS_TOKEN')
  if (!userIdClean) missing.push('IG_USER_ID')

  function requireConfigured() {
    if (missing.length) {
      throw new AdminError(
        `Instagram non configurato sul server: manca ${missing.join(', ')}. Aggiungila nelle Environment Variables di Vercel e riprova.`,
        503,
      )
    }
    if (typeof uploadImage !== 'function') {
      throw new AdminError('Archivio immagini Instagram non configurato sul server.', 503)
    }
  }

  const graph = (pathname, opts = {}) =>
    graphCall(pathname, { token: tokenClean, base, fetchImpl, ...opts })

  let mediaCache = null

  /** Legge i post realmente presenti sul profilo @yammit.app (fino a 150 recenti). */
  async function listAccountMedia({ maxItems = MAX_MEDIA_CHECK, force = false } = {}) {
    if (!force && mediaCache && Date.now() - mediaCache.at < MEDIA_CACHE_MS) {
      return mediaCache.items
    }
    const items = []
    let after = ''
    for (let page = 0; page < 2 && items.length < maxItems; page += 1) {
      const res = await graph(`/${version}/${encodeURIComponent(userIdClean)}/media`, {
        query: {
          fields: 'id,caption,permalink,timestamp,media_type',
          limit: Math.min(100, maxItems - items.length),
          ...(after ? { after } : {}),
        },
      })
      const batch = Array.isArray(res?.data) ? res.data : []
      for (const item of batch) {
        if (item && typeof item === 'object') {
          items.push({
            id: String(item.id || ''),
            permalink: String(item.permalink || ''),
            caption: String(item.caption || ''),
            timestamp: String(item.timestamp || ''),
          })
        }
      }
      after = String(res?.paging?.cursors?.after || '')
      if (!after || batch.length === 0) break
    }
    mediaCache = { at: Date.now(), items }
    return items
  }

  async function verifyAccount() {
    const account = await graph(`/${version}/${encodeURIComponent(userIdClean)}`, {
      query: { fields: 'id,username' },
    })
    const username = String(account?.username || '').trim()
    if (username.toLowerCase() !== ACCOUNT_USERNAME) {
      throw new AdminError(
        `L'account Instagram configurato${username ? ` (@${username})` : ''} non è @${ACCOUNT_USERNAME}: pubblicazione bloccata.`,
        403,
      )
    }
    return { id: String(account.id || userIdClean), username }
  }

  async function checkQuota() {
    try {
      const res = await graph(`/${version}/${encodeURIComponent(userIdClean)}/content_publishing_limit`, {
        query: { fields: 'quota_used,config' },
      })
      const data = (res.data && res.data[0]) || {}
      const config = data.config || {}
      const total = Number(config.quota_total ?? data.quota_total)
      const used = Number(data.quota_used ?? config.quota_used ?? 0)
      if (Number.isFinite(total) && Number.isFinite(used) && total > 0 && used >= total) {
        throw new AdminError(
          `Quota di pubblicazione Instagram esaurita (${used}/${total} nelle ultime 24 ore): riprova più tardi. Nessun post pubblicato.`,
          429,
        )
      }
      return { total: Number.isFinite(total) ? total : null, used: Number.isFinite(used) ? used : null }
    } catch (err) {
      if (err instanceof AdminError && err.status === 429) throw err
      // La quota è un controllo in più: se l'API non la espone, il post si prova comunque.
      return null
    }
  }

  async function waitFinished(containerId) {
    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
      const state = await graph(`/${version}/${encodeURIComponent(containerId)}`, {
        query: { fields: 'status_code,status' },
      })
      if (state.status_code === 'FINISHED' || state.status_code === 'PUBLISHED') return
      if (state.status_code === 'ERROR' || state.status_code === 'EXPIRED') {
        throw new AdminError(
          `Contenitore Instagram non pronto: ${state.status || state.status_code}. Nessun post pubblicato.`,
          502,
        )
      }
      await wait(POLL_MS)
    }
    throw new AdminError('Tempo scaduto in attesa del contenitore Instagram. Nessun post pubblicato.', 504)
  }

  return {
    status() {
      return { configured: missing.length === 0, missing: [...missing], account: `@${ACCOUNT_USERNAME}` }
    },

    /** Controlla direttamente sul profilo @yammit.app se esiste già un post
     *  pubblicato per questo evento/serie (permalink, link yammit.app o titolo). */
    async findPublishedDuplicate({ event, series = [], recordedPermalink = '', force = false } = {}) {
      const fallbackUrl = String(recordedPermalink || '').trim()
      if (missing.length > 0) {
        return { checked: false, checkedCount: 0, duplicateUrl: fallbackUrl, reason: fallbackUrl ? 'csv' : '' }
      }
      let mediaList
      try {
        mediaList = await listAccountMedia({ force })
      } catch {
        return { checked: false, checkedCount: 0, duplicateUrl: fallbackUrl, reason: fallbackUrl ? 'csv' : 'error' }
      }

      const events = (Array.isArray(series) && series.length ? series : [event]).filter(Boolean)
      const recordedNorm = normalizePermalink(fallbackUrl)
      const eventIds = new Set(
        events
          .map((e) => String(e?.id || '').trim().toLowerCase())
          .filter((id) => id.length >= 4),
      )
      const normTitles = [
        ...new Set(
          events
            .map((e) => normalizeMatchText(String(e?.titolo || '').replace(/\s*\(copia\)\s*$/i, '')))
            .filter((t) => t.length >= 16),
        ),
      ]

      for (const post of mediaList) {
        const permalink = post.permalink || ''
        if (!permalink) continue
        if (recordedNorm && normalizePermalink(permalink) === recordedNorm) {
          return { checked: true, checkedCount: mediaList.length, duplicateUrl: permalink, reason: 'permalink' }
        }
        const captionLower = post.caption.toLowerCase()
        for (const id of eventIds) {
          if (captionLower.includes(`--${id}`) || captionLower.includes(`/evento/${id}`)) {
            return { checked: true, checkedCount: mediaList.length, duplicateUrl: permalink, reason: 'url' }
          }
        }
        if (normTitles.length) {
          const captionNorm = normalizeMatchText(post.caption)
          for (const title of normTitles) {
            if (captionNorm.includes(title)) {
              return { checked: true, checkedCount: mediaList.length, duplicateUrl: permalink, reason: 'title' }
            }
          }
        }
      }

      // Il profilo @yammit.app è stato controllato e non contiene alcun doppione live.
      return { checked: true, checkedCount: mediaList.length, duplicateUrl: '', reason: '' }
    },

    async previewEvent({ event, readTextFile, mode, posterOrder }) {
      if (!event?.id) throw new AdminError('Evento mancante per l\'anteprima Instagram.', 400)
      const rendered = await renderSlides(event, readTextFile, fetchImpl, mode, posterOrder)
      const images = rendered.slides.map((slide) => ({
        dataUrl: `data:image/jpeg;base64,${slide.buffer.toString('base64')}`,
        width: slide.width,
        height: slide.height,
      }))
      const card = rendered.card
      return {
        ok: true,
        mode: rendered.mode,
        posterCount: eventPosters(event).length,
        posterOrder: rendered.posterOrder,
        images,
        dataUrl: images[0].dataUrl,
        width: images[0].width,
        height: images[0].height,
        kicker: card?.kicker || '',
        banner: card?.banner || '',
        address: card?.address || String(event.luogo || ''),
        source: card?.source || '',
      }
    },

    async publishEvent({ event, caption, readTextFile, mode, posterOrder }) {
      requireConfigured()
      const eventId = String(event?.id || '').trim()
      if (!eventId) throw new AdminError('Evento mancante per il post Instagram.', 400)
      const cleanCaption = String(caption ?? '').replace(/\r\n/g, '\n').trim()
      if (!cleanCaption && mode !== 'story') throw new AdminError('Didascalia mancante.', 400)
      if (cleanCaption.length > POST_MAX) {
        throw new AdminError(`Didascalia troppo lunga: ${cleanCaption.length} caratteri (massimo ${POST_MAX}).`, 400)
      }
      if (typeof readTextFile !== 'function') throw new AdminError('Archivio eventi non disponibile.', 503)

      const rendered = await renderSlides(event, readTextFile, fetchImpl, mode, posterOrder)
      const card = rendered.card
      await verifyAccount()
      await checkQuota()

      const stamp = Date.now()
      const baseName = `${slugify(event.titolo || event.id) || 'evento'}-${slugify(eventId).slice(-12) || 'post'}-${stamp}`
      const imageUrls = []
      for (let i = 0; i < rendered.slides.length; i += 1) {
        let imageUrl
        try {
          imageUrl = await uploadImage(rendered.slides[i].buffer, {
            name: rendered.slides.length > 1 ? `${baseName}-${i + 1}` : baseName,
            eventId,
          })
        } catch (err) {
          throw new AdminError(
            `Caricamento dell'immagine pubblica non riuscito: ${err instanceof Error ? err.message : 'errore archivio'}.`,
            502,
          )
        }
        if (!imageUrl || typeof imageUrl !== 'string') {
          throw new AdminError('Archivio pubblico non ha restituito l\'URL dell\'immagine.', 502)
        }
        await checkPublicJpeg(imageUrl, fetchImpl)
        imageUrls.push(imageUrl)
      }

      const altText = String(event.titolo || '').trim().slice(0, ALT_MAX)
      let containerId
      if (rendered.mode === 'carousel') {
        const childIds = []
        for (const imageUrl of imageUrls) {
          const child = await graph(`/${version}/${encodeURIComponent(userIdClean)}/media`, {
            method: 'POST',
            form: { image_url: imageUrl, is_carousel_item: 'true' },
          })
          if (!child?.id) throw new AdminError('Instagram non ha creato una slide del carosello.', 502)
          await waitFinished(child.id)
          childIds.push(String(child.id))
        }
        const form = { media_type: 'CAROUSEL', children: childIds.join(','), caption: cleanCaption }
        const created = await graph(`/${version}/${encodeURIComponent(userIdClean)}/media`, {
          method: 'POST',
          form,
        })
        if (!created?.id) throw new AdminError('Instagram non ha creato il contenitore del carosello.', 502)
        containerId = created.id
      } else if (rendered.mode === 'story') {
        const created = await graph(`/${version}/${encodeURIComponent(userIdClean)}/media`, {method:'POST',form:{media_type:'STORIES',image_url:imageUrls[0]}})
        if (!created?.id) throw new AdminError('Instagram non ha creato il contenitore della storia.',502)
        containerId = created.id
      } else {
        const form = { image_url: imageUrls[0], caption: cleanCaption }
        if (altText) form.alt_text = altText
        const created = await graph(`/${version}/${encodeURIComponent(userIdClean)}/media`, {
          method: 'POST',
          form,
        })
        if (!created?.id) throw new AdminError('Instagram non ha creato il contenitore del post.', 502)
        containerId = created.id
      }
      await waitFinished(containerId)

      const published = await graph(`/${version}/${encodeURIComponent(userIdClean)}/media_publish`, {
        method: 'POST',
        form: { creation_id: containerId },
      })
      if (!published?.id) throw new AdminError('Instagram non ha restituito l\'ID del post pubblicato.', 502)
      mediaCache = null

      let permalink = ''
      try {
        const info = await graph(`/${version}/${encodeURIComponent(published.id)}`, {
          query: { fields: 'permalink' },
        })
        permalink = String(info?.permalink || '')
      } catch {
        // Il permalink è un extra: il post è già pubblicato.
      }

      return {
        ok: true,
        account: `@${ACCOUNT_USERNAME}`,
        mediaId: String(published.id),
        ...(permalink ? { permalink } : {}),
        imageUrl: imageUrls[0],
        imageUrls,
        mode: rendered.mode,
        posterCount: rendered.slides.length,
        publishedAt: new Date().toISOString(),
        card: { width: card?.width || CARD_WIDTH, height: card?.height || CARD_HEIGHT, kicker: card?.kicker || '', banner: card?.banner || '' },
      }
    },
  }
}
