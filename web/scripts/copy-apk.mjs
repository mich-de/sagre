// Copia gli APK Android firmati nel sito, cosi' si scaricano da yammit.app/app/.
// Nel repo gli APK stanno in base64 (android-app/release/*.apk.b64):
// qui si decodifica la versione piu' recente dell'app utenti
// in public/app/ prima della build. L'app admin resta solo su GitHub
// (scelta Michele 20/12/2026): niente APK/link admin sul portale.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const releaseDir = join(root, 'android-app', 'release')
const outDir = join(root, 'web', 'public', 'app')
mkdirSync(outDir, { recursive: true })

const patterns = [
  /^yammit-v\d+\.\d+\.apk\.b64$/,
]
for (const pattern of patterns) {
  const candidates = readdirSync(releaseDir)
    .filter((f) => pattern.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  if (!candidates.length) throw new Error(`Nessun APK ${pattern} in android-app/release`)
  const b64 = candidates[candidates.length - 1]
  const apk = b64.replace(/\.b64$/, '')
  writeFileSync(join(outDir, apk), Buffer.from(readFileSync(join(releaseDir, b64), 'utf8'), 'base64'))
  console.log(`APK copiato nel sito: app/${apk}`)
}
