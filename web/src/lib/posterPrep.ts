// Preparazione locandina nel browser: ridimensiona, converte in WebP e
// restituisce il base64 da inviare all'ufficio. Il server ricontrolla tutto.

const MAX_LONG_SIDE = 1600
const TARGET_BYTES = 1_900_000
const MAX_SOURCE_BYTES = 20 * 1024 * 1024

export interface PreparedPoster {
  base64: string
  dataUrl: string
  width: number
  height: number
  bytes: number
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Impossibile leggere l\'immagine preparata.'))
    reader.readAsDataURL(blob)
  })
}

function loadImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file).then((bitmap) => ({
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    }))
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, cleanup: () => URL.revokeObjectURL(url) })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Immagine non leggibile: prova con un altro file.'))
    }
    img.src = url
  })
}

function encodeWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/webp', quality))
}

/**
 * Carica un file immagine, lo ridimensiona (lato lungo max 1600px) e lo
 * converte in WebP. Sono accettati solo file immagine; l'WebP è obbligatorio
 * perché il repo salva locandine solo in quel formato.
 */
export async function preparePoster(file: File): Promise<PreparedPoster> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File non supportato: scegli un\'immagine (JPG, PNG, WebP).')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(`Immagine troppo pesante (${(file.size / 1024 / 1024).toFixed(1)} MB): massimo 20 MB.`)
  }
  const loaded = await loadImage(file)
  try {
    if (!loaded.width || !loaded.height) throw new Error('Immagine vuota o non valida.')
    const scale = Math.min(1, MAX_LONG_SIDE / Math.max(loaded.width, loaded.height))
    const width = Math.max(1, Math.round(loaded.width * scale))
    const height = Math.max(1, Math.round(loaded.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Browser senza supporto canvas: aggiorna il browser.')
    ctx.fillStyle = '#fff8ec'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(loaded.source, 0, 0, width, height)
    let blob: Blob | null = null
    for (const quality of [0.86, 0.78, 0.68, 0.56]) {
      blob = await encodeWebp(canvas, quality)
      if (blob && blob.size <= TARGET_BYTES) break
    }
    if (!blob) throw new Error('Impossibile convertire l\'immagine in WebP.')
    if (blob.type !== 'image/webp') {
      throw new Error('Questo browser non sa creare WebP: usa Chrome, Edge o Safari aggiornato.')
    }
    const dataUrl = await blobToDataUrl(blob)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    return { base64, dataUrl, width, height, bytes: blob.size }
  } finally {
    loaded.cleanup()
  }
}

/** Formatta i byte in KB/MB leggibili. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
