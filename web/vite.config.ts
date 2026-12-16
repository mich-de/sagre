import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAdminHandler } from './api/_adminHandler.mjs'
import { AdminError } from './api/_adminCore.mjs'
import { CSV_FILE_RE } from './api/_csv.mjs'

// GitHub Pages serve il sito sotto /sagre/, Vercel alla radice.
// VITE_BASE permette di forzare la base in qualsiasi ambiente.
const base = process.env.VITE_BASE ?? (process.env.VERCEL ? '/' : '/sagre/')

const dataDir = fileURLToPath(new URL('./data', import.meta.url))

/** Ufficio CSV/fonti in sviluppo: stessa API della funzione Vercel, ma
 *  legge e scrive direttamente i file in web/data. Password di default
 *  "admin" (si può cambiare con ADMIN_PASSWORD nell'ambiente). */
function localAdminApi(): Plugin {
  const targetOf = (rel: string) => {
    const clean = String(rel || '').replace(/^\/+/, '').replace(/^data\//, '')
    const target = resolve(dataDir, clean)
    if (target !== dataDir && !target.startsWith(dataDir + sep)) {
      throw new AdminError('Percorso non consentito.', 400)
    }
    return target
  }

  const storage = {
    async listCsvFiles() {
      const names = (await readdir(dataDir)).filter((name) => CSV_FILE_RE.test(name)).sort()
      const files = []
      for (const name of names) {
        files.push({ name, content: await readFile(resolve(dataDir, name), 'utf8') })
      }
      return files
    },
    async readTextFile(rel: string) {
      try {
        return await readFile(targetOf(rel), 'utf8')
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return null
        throw err
      }
    },
    async commitFiles(message: string, changes: Record<string, string>) {
      const rootDir = resolve(dataDir, '..')
      for (const [rel, content] of Object.entries(changes)) {
        let target: string
        if (/^data\/[A-Za-z0-9._-]+$/.test(rel)) {
          target = targetOf(rel)
        } else if (/^posters-src\/[a-z0-9-]+\.webp\.b64$/.test(rel)) {
          target = resolve(rootDir, rel)
        } else {
          throw new AdminError(`File non consentito: ${rel}`, 400)
        }
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, content, 'utf8')
        // In sviluppo la pagina Fonti legge la copia in public/data: tienila allineata.
        if (rel === 'data/fonti.json') {
          const publicCopy = resolve(dataDir, '..', 'public', 'data', 'fonti.json')
          await mkdir(dirname(publicCopy), { recursive: true })
          await writeFile(publicCopy, content, 'utf8')
        }
        // In sviluppo la locandina caricata è subito visibile dal sito locale.
        if (rel.startsWith('posters-src/')) {
          const webp = resolve(rootDir, 'public', 'posters', rel.slice('posters-src/'.length, -4))
          await mkdir(dirname(webp), { recursive: true })
          await writeFile(webp, Buffer.from(content, 'base64'))
        }
      }
      return {
        local: true,
        message,
        files: Object.keys(changes),
        at: new Date().toISOString(),
      }
    },
  }

  // In sviluppo la 2FA del sito va in un file locale ignorato da git.
  const totpFile = fileURLToPath(new URL('./.yammit-totp.local', import.meta.url))
  const totpStore = {
    async load() {
      try {
        const text = await readFile(totpFile, 'utf8')
        const data = JSON.parse(text)
        if (!data || typeof data !== 'object' || typeof data.active !== 'boolean') {
          throw new Error('Configurazione 2FA locale non valida.')
        }
        return data as { active: boolean; secret?: string; updatedAt?: string }
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return null
        throw err
      }
    },
    async save(record: { active: boolean; secret?: string }) {
      await writeFile(
        totpFile,
        JSON.stringify({ version: 1, active: record.active, ...(record.secret ? { secret: record.secret } : {}), updatedAt: new Date().toISOString() }),
        { encoding: 'utf8', mode: 0o600 },
      )
    },
  }

  const handler = createAdminHandler({
    storage,
    mode: 'local',
    writable: true,
    adminPassword: process.env.ADMIN_PASSWORD || 'admin',
    totpSecret: process.env.ADMIN_TOTP_SECRET || '',
    totpStore,
  })

  return {
    name: 'yammit-local-admin-api',
    configureServer(server) {
      // I CSV e fonti vengono scritti dall'ufficio locale: non sono moduli
      // del sito, quindi il watcher non deve ricaricare la pagina a ogni salvataggio.
      void server.watcher.unwatch(dataDir)
      server.middlewares.use('/api/admin-events', (req, res) => {
        Promise.resolve(handler(req, res)).catch((err) => {
          if (!res.headersSent) res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Errore imprevisto.' }))
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), localAdminApi()],
  server: {
    watch: {
      // I CSV/fonti locali si modificano dall'ufficio senza ricaricare la pagina.
      ignored: ['**/data/**'],
    },
  },
})
