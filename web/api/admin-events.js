// Funzione Vercel: ufficio CSV e fonti.
// Legge i file da GitHub (mich-de/sagre) e li riscrive con un commit via
// Git Data API. Il token GitHub e la password admin restano nelle variabili
// d'ambiente del server, mai nel browser.
//
// Variabili richieste in produzione:
//   ADMIN_PASSWORD          password di accesso all'ufficio
//   GITHUB_TOKEN            PAT fine-grained con Contents: Read and write
//   GITHUB_REPO             opzionale, default mich-de/sagre
//   GITHUB_BRANCH           opzionale, default main
//   ADMIN_SESSION_SECRET    opzionale, default derivato dalla password
//   2FA TOTP gestita dal sito: segreto in Vercel Blob privato (nessuna variabile richiesta)
//   ADMIN_TOTP_SECRET       fallback opzionale, usato solo se il sito non ha ancora salvato la 2FA
//   Instagram @yammit.app: IG_ACCESS_TOKEN e IG_USER_ID (server only);
//     i JPEG dei post stanno in Vercel Blob privato (instagram/…) e vengono
//     serviti pubblicamente da api/instagram-image.js per la Graph API.

import { get, put } from '@vercel/blob'
import { createAdminHandler } from './_adminHandler.mjs'
import { createInstagramService } from './_instagram.mjs'
import { AdminError } from './_adminCore.mjs'
import { CSV_FILE_RE } from './_csv.mjs'

const REPO = process.env.GITHUB_REPO || 'mich-de/sagre'
const BRANCH = process.env.GITHUB_BRANCH || 'main'
const TOKEN = process.env.GITHUB_TOKEN || ''

function ghHeaders(extra = {}) {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'yammit-admin',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
    ...extra,
  }
}

async function gh(path, options = {}) {
  let res
  try {
    res = await fetch(`https://api.github.com${path}`, {
      ...options,
      headers: ghHeaders(options.headers),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new Error('GitHub non raggiungibile o troppo lento: riprova tra poco.')
  }
  if (!res.ok) {
    let msg = `GitHub ${res.status}`
    try {
      const body = await res.json()
      if (body?.message) msg += `: ${body.message}`
    } catch {
      /* risposta non JSON */
    }
    if (res.status === 401) msg = 'Token GitHub non valido o scaduto (GITHUB_TOKEN).'
    if (res.status === 403 && /rate limit/i.test(msg)) msg = 'Limite richieste GitHub raggiunto: riprova tra qualche minuto.'
    if (res.status === 403) msg = 'Il token GitHub non ha il permesso Contents: Read and write sul repo.'
    if (res.status === 404) msg = `Repo o file non trovato su GitHub (${REPO}@${BRANCH}).`
    const err = new Error(msg)
    err.status = res.status
    throw err
  }
  return res
}

const contentsPath = (rel) => `/repos/${REPO}/contents/web/${rel}?ref=${encodeURIComponent(BRANCH)}`
const rawBase = `https://raw.githubusercontent.com/${REPO}/${encodeURIComponent(BRANCH)}/web/`

function createGitHubStorage() {
  async function listCsvFiles() {
    const res = await gh(`/repos/${REPO}/contents/web/data?ref=${encodeURIComponent(BRANCH)}`)
    const entries = await res.json()
    const csvs = (Array.isArray(entries) ? entries : []).filter((e) => e.type === 'file' && CSV_FILE_RE.test(e.name))
    const files = await Promise.all(csvs.map(async (entry) => {
      if (TOKEN) {
        const r = await gh(contentsPath(`data/${entry.name}`))
        const body = await r.json()
        const content = Buffer.from(String(body.content || '').replace(/\n/g, ''), 'base64').toString('utf8')
        return { name: entry.name, content, sha: body.sha }
      }
      let r
      try {
        r = await fetch(`${rawBase}data/${entry.name}`, {
          headers: { 'User-Agent': 'yammit-admin' },
          cache: 'no-store',
          signal: AbortSignal.timeout(20_000),
        })
      } catch {
        throw new Error(`GitHub non raggiungibile o troppo lento (${entry.name}): riprova tra poco.`)
      }
      if (!r.ok) throw new Error(`GitHub raw ${r.status} per ${entry.name}`)
      return { name: entry.name, content: await r.text(), sha: entry.sha }
    }))
    return files.sort((a, b) => a.name.localeCompare(b.name))
  }

  async function readTextFile(rel) {
    try {
      if (TOKEN) {
        const res = await gh(contentsPath(rel))
        const body = await res.json()
        return Buffer.from(String(body.content || '').replace(/\n/g, ''), 'base64').toString('utf8')
      }
      let res
      try {
        res = await fetch(`${rawBase}${rel}`, {
          headers: { 'User-Agent': 'yammit-admin' },
          cache: 'no-store',
          signal: AbortSignal.timeout(20_000),
        })
      } catch {
        throw new Error(`GitHub non raggiungibile o troppo lento (${rel}): riprova tra poco.`)
      }
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`GitHub raw ${res.status}`)
      return await res.text()
    } catch (err) {
      if (err?.status === 404) return null
      throw err
    }
  }

  async function commitFiles(message, changes) {
    if (!TOKEN) throw new AdminError('GITHUB_TOKEN non configurato: salvataggio su GitHub non disponibile.', 503)
    const refRes = await gh(`/repos/${REPO}/git/ref/heads/${encodeURIComponent(BRANCH)}`)
    const ref = await refRes.json()
    const headSha = ref.object?.sha
    if (!headSha) throw new Error('Impossibile leggere il riferimento del branch.')
    const commitRes = await gh(`/repos/${REPO}/git/commits/${headSha}`)
    const headCommit = await commitRes.json()
    const baseTree = headCommit.tree.sha

    const tree = []
    for (const [rel, content] of Object.entries(changes)) {
      const blobRes = await gh(`/repos/${REPO}/git/blobs`, {
        method: 'POST',
        body: JSON.stringify({ content: Buffer.from(content, 'utf8').toString('base64'), encoding: 'base64' }),
      })
      const blob = await blobRes.json()
      tree.push({ path: `web/${rel}`, mode: '100644', type: 'blob', sha: blob.sha })
    }
    const treeRes = await gh(`/repos/${REPO}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: baseTree, tree }),
    })
    const newTree = await treeRes.json()
    const newCommitRes = await gh(`/repos/${REPO}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message, tree: newTree.sha, parents: [headSha] }),
    })
    const newCommit = await newCommitRes.json()
    const patchRes = await fetch(`https://api.github.com/repos/${REPO}/git/refs/heads/${encodeURIComponent(BRANCH)}`, {
      method: 'PATCH',
      headers: ghHeaders(),
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    })
    if (!patchRes.ok) {
      const text = await patchRes.text().catch(() => '')
      if (patchRes.status === 422 || /fast forward/i.test(text)) {
        throw new AdminError('Il branch main è cambiato mentre salvavi (es. automazione AI). Ricarica i dati e riprova.', 409)
      }
      throw new AdminError(`Salvataggio su GitHub non riuscito (${patchRes.status}).`, 502)
    }
    return {
      commitSha: newCommit.sha,
      commitUrl: `https://github.com/${REPO}/commit/${newCommit.sha}`,
      branch: BRANCH,
      local: false,
    }
  }

  return { listCsvFiles, readTextFile, commitFiles }
}

const TOTP_BLOB = 'admin/totp/v1/config.json'

// La configurazione 2FA è un blob privato: la legge solo la funzione server
// con il token Blob del progetto, mai il browser né il repo pubblico.
function createBlobTotpStore() {
  return {
    async load() {
      const result = await get(TOTP_BLOB, { access: 'private', useCache: false })
      if (!result || result.statusCode !== 200 || !result.stream) return null
      const text = await new Response(result.stream).text()
      const data = JSON.parse(text)
      if (!data || typeof data !== 'object' || typeof data.active !== 'boolean') {
        throw new Error('Configurazione 2FA non valida.')
      }
      return {
        active: data.active,
        ...(typeof data.secret === 'string' ? { secret: data.secret } : {}),
        ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
      }
    },
    async save(record) {
      await put(
        TOTP_BLOB,
        JSON.stringify({ version: 1, active: record.active, ...(record.secret ? { secret: record.secret } : {}), updatedAt: new Date().toISOString() }),
        {
          access: 'private',
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'application/json',
          cacheControlMaxAge: 60,
        },
      )
    },
  }
}

const instagram = createInstagramService({
  token: process.env.IG_ACCESS_TOKEN || '',
  userId: process.env.IG_USER_ID || '',
  apiVersion: process.env.IG_API_VERSION || 'v27.0',
  graphHost: process.env.IG_GRAPH_HOST || 'graph.facebook.com',
  async uploadImage(buffer, { name }) {
    const blob = await put(`instagram/${name}.jpg`, buffer, {
      access: 'private',
      addRandomSuffix: true,
      contentType: 'image/jpeg',
      cacheControlMaxAge: 31536000,
    })
    const publicBase = (process.env.IG_PUBLIC_BASE || 'https://yammit.app').replace(/\/+$/, '')
    return `${publicBase}/api/instagram-image?name=${encodeURIComponent(blob.pathname)}`
  },
})

const handler = createAdminHandler({
  storage: createGitHubStorage(),
  mode: 'github',
  writable: Boolean(TOKEN),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  sessionSecret: process.env.ADMIN_SESSION_SECRET || '',
  totpSecret: process.env.ADMIN_TOTP_SECRET || '',
  totpStore: createBlobTotpStore(),
  instagram,
  repo: REPO,
  branch: BRANCH,
  readOnlyReason: TOKEN ? '' : 'GITHUB_TOKEN non configurato: puoi leggere i dati ma non salvarli.',
})

export default handler
