// Locandine caricate dall'ufficio: validazione del WebP inviato dal browser
// (che ridimensiona e converte prima dell'invio) e nomi stabili per
// posters-src/<nome>.webp.b64. Nessuna dipendenza nativa: bastano pochi
// controlli sull'intestazione del file.

const MAX_BYTES = 3_000_000
const MIN_DIM = 120
const MAX_DIM = 5200

export function slugifyPoster(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44)
    .replace(/-+$/g, '')
}

function readVp8Size(buf) {
  // Chunk 'VP8 ' (lossy): start code 9d 01 2a dopo 3 byte di frame tag.
  if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null
  return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
}

function readVp8lSize(buf) {
  if (buf[20] !== 0x2f) return null
  const bits = buf.readUInt32LE(21)
  return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
}

function readVp8xSize(buf) {
  const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
  const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
  return { width, height }
}

export function webpSize(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 30) return null
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null
  const fourcc = buf.toString('ascii', 12, 16)
  if (fourcc === 'VP8X' && buf.length >= 30) return readVp8xSize(buf)
  if (fourcc === 'VP8 ' && buf.length >= 30) return readVp8Size(buf)
  if (fourcc === 'VP8L' && buf.length >= 25) return readVp8lSize(buf)
  return null
}

/**
 * Valida un WebP in base64 (accetta anche data URL). Restituisce base64 pulito
 * e dimensioni. Lancia Error con messaggio comprensibile se non va bene.
 */
export function validatePosterBase64(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('Immagine mancante.')
  let raw = input.trim()
  const comma = raw.indexOf(',')
  if (raw.startsWith('data:')) raw = comma >= 0 ? raw.slice(comma + 1) : ''
  raw = raw.replace(/\s+/g, '')
  if (!raw || !/^[A-Za-z0-9+/]+=*$/.test(raw)) throw new Error('Immagine non valida (base64 corrotto).')
  const buf = Buffer.from(raw, 'base64')
  if (buf.length === 0) throw new Error('Immagine vuota.')
  if (buf.length > MAX_BYTES) {
    throw new Error(`Locandina troppo pesante (${(buf.length / 1024 / 1024).toFixed(1)} MB): massimo ${MAX_BYTES / 1024 / 1024} MB.`)
  }
  const dims = webpSize(buf)
  if (!dims) throw new Error('Formato non supportato: la locandina deve essere WebP.')
  if (dims.width < MIN_DIM || dims.height < MIN_DIM) throw new Error('Immagine troppo piccola (minimo 120px per lato).')
  if (dims.width > MAX_DIM || dims.height > MAX_DIM) throw new Error(`Immagine troppo grande (${dims.width}x${dims.height}): massimo ${MAX_DIM}px per lato.`)
  return { base64: buf.toString('base64'), bytes: buf.length, width: dims.width, height: dims.height }
}

/** Nome file locandina: slug del titolo + anno dell'evento. */
export function posterBaseName(titolo, inizio) {
  const yearMatch = String(inizio || '').match(/^(\d{4})/)
  const year = yearMatch ? yearMatch[1] : String(new Date().getUTCFullYear())
  const slug = slugifyPoster(titolo)
  return `${slug || 'locandina'}-${year}`
}

/** Versione nel query string per forzare il ricaricamento dopo un nuovo upload. */
export function posterVersion(date = new Date()) {
  const iso = new Date(date).toISOString() // YYYY-MM-DDTHH:MM:SS.sssZ
  return iso.slice(0, 10).replace(/-/g, '') + iso.slice(11, 16).replace(':', '')
}
