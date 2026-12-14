// Copia l'APK Android firmato nel sito, cosi' si scarica da yammit.app/app/.
// Nel repo l'APK sta in base64 (android-app/release/yammit-vX.Y.apk.b64):
// qui si decodifica la versione piu' recente in public/app/ prima della build.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const releaseDir = join(root, 'android-app', 'release')
const candidates = readdirSync(releaseDir)
  .filter((f) => /^yammit-v\d+\.\d+\.apk\.b64$/.test(f))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
if (!candidates.length) throw new Error('Nessun APK yammit-v*.apk.b64 in android-app/release')
const b64 = candidates[candidates.length - 1]
const apk = b64.replace(/\.b64$/, '')
const outDir = join(root, 'web', 'public', 'app')
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, apk), Buffer.from(readFileSync(join(releaseDir, b64), 'utf8'), 'base64'))
console.log(`APK copiato nel sito: app/${apk}`)
