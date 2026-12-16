// Immagini dei post Instagram @yammit.app: i JPEG stanno nel Vercel Blob
// privato del progetto (instagram/...), ma la Graph API di Instagram li
// scarica da URL pubblico. Questo endpoint espone solo quel prefisso, con
// nomi generati dall'ufficio (slug + timestamp + suffisso casuale).
import { get } from '@vercel/blob'

const IMAGE_PATH_RE = /^instagram\/[A-Za-z0-9][A-Za-z0-9._-]{0,160}\.jpg$/

export function createInstagramImageHandler({ getBlob = get } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD')
      res.setHeader('Cache-Control', 'no-store')
      return res.status(405).json({ error: 'Metodo non consentito.' })
    }
    const url = new URL(req.url || '/api/instagram-image', 'https://yammit.app')
    const name = String(url.searchParams.get('name') || '')
    if (!IMAGE_PATH_RE.test(name) || name.includes('..')) {
      res.setHeader('Cache-Control', 'no-store')
      return res.status(400).json({ error: 'Immagine non valida.' })
    }
    try {
      const result = await getBlob(name, { access: 'private', useCache: false })
      if (!result || result.statusCode !== 200 || !result.stream) {
        res.setHeader('Cache-Control', 'no-store')
        return res.status(404).json({ error: 'Immagine non trovata.' })
      }
      const buffer = Buffer.from(await new Response(result.stream).arrayBuffer())
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Content-Length', String(buffer.length))
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      if (req.method === 'HEAD') return res.status(200).end()
      return res.status(200).send(buffer)
    } catch (error) {
      console.error('instagram-image:', error instanceof Error ? error.message : 'errore')
      res.setHeader('Cache-Control', 'no-store')
      return res.status(503).json({ error: 'Immagine temporaneamente non disponibile.' })
    }
  }
}

export default createInstagramImageHandler()
