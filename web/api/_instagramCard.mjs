// Composizione della card Instagram in formato Banditore (1080x1350):
// cornice YammIT! tutt'attorno (banda vermiglia, filo inchiostro, accento
// limone), fondo carta, marchio + «IL BANDITORE DICE: …», locandina
// incorniciata e banner vermiglio con data/luogo e yammit.app.
// I testi sono convertiti in tracciati vettoriali con i font del repo:
// niente dipendenze da font di sistema nella funzione Vercel.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'
import sharp from 'sharp'
import { AdminError } from './_adminCore.mjs'

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
export const STORY_WIDTH = 1080
export const STORY_HEIGHT = 1920

const COLORS = {
  paper: '#FFF3DC',
  ink: '#1B2340',
  vermiglio: '#D93A2B',
  limone: '#F2C230',
}

function loadFont(fileUrl) {
  const buffer = readFileSync(fileURLToPath(fileUrl))
  return opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength))
}

let fontBlackCache = null
let fontBoldCache = null
function fontBlack() {
  fontBlackCache ||= loadFont(new URL('./fonts/ArchivoBlack-Regular.ttf', import.meta.url))
  return fontBlackCache
}
function fontBold() {
  fontBoldCache ||= loadFont(new URL('./fonts/Archivo-Bold.woff', import.meta.url))
  return fontBoldCache
}

function singleLine(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

function upper(value) {
  return singleLine(value).toLocaleUpperCase('it-IT')
}

/** Paese/comune ricavato dal campo luogo: ultimo segmento utile, senza sigla provincia. */
export function cardTown(location) {
  const parts = String(location || '')
    .split(',')
    .map((part) =>
      part
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
  while (parts.length && /^(?:italia|italy|na|sa|ce|av|bn|cb|is|lt|fr|rm|cs|pr|bt|fg|br|ba|le|ta|mt|tp|pa|me|ct|rg|sr|en|cl|ag|ss|nu|or|ca|vs|og|ot|ci|sud sardegna)$/i.test(parts[parts.length - 1])) {
    if (parts.length === 1) break
    parts.pop()
  }
  return parts.length ? parts[parts.length - 1] : ''
}

/** Data breve italiana nel fuso di Roma, es. «20 DICEMBRE». */
export function cardDate(start) {
  const raw = String(start || '').trim()
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const formatted = new Intl.DateTimeFormat('it-IT', {
      timeZone: 'Europe/Rome',
      day: 'numeric',
      month: 'long',
    }).format(date)
    return upper(formatted.replace(/,/g, ' '))
  } catch {
    return ''
  }
}

/** Etichetta gratis / prezzo ricavata dalla descrizione, se esplicita. */
export function cardPrice(event) {
  const text = `${event?.titolo || ''}\n${event?.descrizione || ''}`
  if (/\b(?:gratis|gratuit[oaie]|ingresso\s+liber[oa]|entrata\s+liber[oa]|accesso\s+liber[oa])\b/i.test(text)) {
    return 'GRATIS'
  }
  const match =
    text.match(
      /(?:contributo|offerta|ingresso|entrata|biglietto|prezzo|costo|quota|partecipazione)[^.;\n]{0,45}?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|euro)\b/i,
    ) ||
    text.match(/(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|euro)\s+(?:a\s+persona|per\s+persona|ingresso)/i)
  if (!match) return ''
  const amount = match[1].replace('.', ',').replace(/,00$/, '')
  return `${amount}€`
}

/** Testo breve per la testata «IL BANDITORE DICE: …». */
export function cardKicker(event) {
  let title = singleLine(event?.titolo).replace(/\s*\(copia\)\s*$/i, '')
  if (!title) title = 'Evento'
  const parts = title.split(/\s+[-–—]\s+/)
  let main = parts[0].trim()
  if (parts.length > 1) {
    const right = parts.slice(1).join(' - ').trim()
    const rightHead = right.split(/[,;:]/)[0].trim()
    const town = cardTown(event?.luogo).toLowerCase()
    const rightTown = rightHead.toLowerCase()
    const looksLikePlace = Boolean(town) && (rightTown === town || rightTown.startsWith(`${town} `) || rightTown.includes(town))
    const looksLikeEdition = /^\d+\s*[ª°]?\s*(?:edizione|anno)\b/i.test(rightHead)
    if (rightHead && !looksLikePlace && !looksLikeEdition && rightHead.length <= 60) {
      main = rightHead
    }
  }
  return upper(main)
}

/** Testo del banner rosso: data · luogo · prezzo/gratis. */
export function cardBanner(event) {
  const bits = [cardDate(event?.inizio), upper(cardTown(event?.luogo)), cardPrice(event)]
  const label = bits.filter(Boolean).join(' · ')
  return label || upper(event?.titolo || 'YammIT!')
}

/** Indirizzo completo della location, come scritto nei CSV. */
export function cardAddress(event) {
  return singleLine(event?.luogo)
}

/** Profilo Instagram della fonte dichiarata nella riga «Fonte:». */
export function cardInstagramHandle(event) {
  const description = String(event?.descrizione || '')
  const fonte = description
    .split(/\r?\n/)
    .filter((line) => /\bFonte\s*:/i.test(line))
    .join(' ')
  if (/instagram/i.test(fonte)) {
    const at = fonte.match(/@([A-Za-z0-9._]{2,30})/)
    if (at) return at[1].replace(/\.+$/, '')
    const url = fonte.match(/instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[\s,;)]|$)/i)
    if (url && !/^(?:p|reel|reels|tv|explore|stories)$/i.test(url[1])) return url[1].replace(/\.+$/, '')
  }
  const named = description.match(/instagram[^@\n]{0,24}@([A-Za-z0-9._]{2,30})/i)
  return named ? named[1].replace(/\.+$/, '') : ''
}

export function cardCopy(event) {
  const handle = cardInstagramHandle(event)
  return {
    kicker: `IL BANDITORE DICE: ${cardKicker(event)}`,
    banner: cardBanner(event),
    address: cardAddress(event),
    source: handle ? `@${handle}` : '',
  }
}

function fitPath(font, text, { x, y, maxWidth, size, minSize = 18, align = 'left' }) {
  let currentSize = size
  let shown = text
  while (currentSize > minSize && font.getAdvanceWidth(shown, currentSize) > maxWidth) {
    currentSize = Math.max(minSize, currentSize - 0.5)
  }
  if (font.getAdvanceWidth(shown, currentSize) > maxWidth) {
    const chars = [...shown]
    while (chars.length > 1) {
      chars.pop()
      const candidate = `${chars.join('').trimEnd()}…`
      if (font.getAdvanceWidth(candidate, currentSize) <= maxWidth) {
        shown = candidate
        break
      }
    }
  }
  const width = font.getAdvanceWidth(shown, currentSize)
  const drawX = align === 'right' ? x - width : x
  const d = font.getPath(shown, drawX, y, currentSize, { kerning: true }).toPathData(1)
  return { d, width, x: drawX, text: shown, size: currentSize }
}

function brandMarkSvg() {
  return `<g transform="translate(59.3 47.7) scale(0.515)">
    <path d="M34 66h12l5 24H38z" fill="${COLORS.ink}"/>
    <path d="M20 46 76 22v66L20 64z" fill="${COLORS.vermiglio}"/>
    <rect x="11" y="44" width="11" height="22" rx="3" fill="${COLORS.ink}"/>
    <path d="M36 42l13 13 13-15M49 55v14" fill="none" stroke="${COLORS.paper}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M88 36q11 19 0 38M101 26q18 29 0 58" fill="none" stroke="${COLORS.ink}" stroke-width="7" stroke-linecap="round"/>
  </g>`
}


/** Cornice YammIT! tutt'attorno: banda vermiglia, filo inchiostro, angoli limone. */
function outerFrameSvg(width, height) {
  const band = 22
  const line = 6
  const inset = band + line
  const corner = 54
  return `
    <rect x="0" y="0" width="${width}" height="${band}" fill="${COLORS.vermiglio}"/>
    <rect x="0" y="${height - band}" width="${width}" height="${band}" fill="${COLORS.vermiglio}"/>
    <rect x="0" y="0" width="${band}" height="${height}" fill="${COLORS.vermiglio}"/>
    <rect x="${width - band}" y="0" width="${band}" height="${height}" fill="${COLORS.vermiglio}"/>
    <rect x="${band}" y="${band}" width="${width - band * 2}" height="${line}" fill="${COLORS.ink}"/>
    <rect x="${band}" y="${height - inset}" width="${width - band * 2}" height="${line}" fill="${COLORS.ink}"/>
    <rect x="${band}" y="${band}" width="${line}" height="${height - band * 2}" fill="${COLORS.ink}"/>
    <rect x="${width - inset}" y="${band}" width="${line}" height="${height - band * 2}" fill="${COLORS.ink}"/>
    <rect x="0" y="0" width="${corner}" height="${band}" fill="${COLORS.limone}"/>
    <rect x="${width - corner}" y="0" width="${corner}" height="${band}" fill="${COLORS.limone}"/>
    <rect x="0" y="${height - band}" width="${corner}" height="${band}" fill="${COLORS.limone}"/>
    <rect x="${width - corner}" y="${height - band}" width="${corner}" height="${band}" fill="${COLORS.limone}"/>
  `
}

function headerSvg(copy) {
  const black = fontBlack()
  const bold = fontBold()
  const wordX = 166
  const wordY = 78.5
  const wordSize = 57.5
  const yammWidth = black.getAdvanceWidth('Yamm', wordSize)
  const yamm = black.getPath('Yamm', wordX, wordY, wordSize, { kerning: true }).toPathData(1)
  const it = black.getPath('IT!', wordX + yammWidth, wordY, wordSize, { kerning: true }).toPathData(1)
  const kicker = fitPath(bold, copy.kicker, {
    x: 169,
    y: 119,
    maxWidth: 872,
    size: 30.5,
    minSize: 20,
  })
  return `
    ${brandMarkSvg()}
    <path d="${yamm}" fill="${COLORS.ink}"/>
    <path d="${it}" fill="${COLORS.vermiglio}"/>
    <path d="${kicker.d}" fill="${COLORS.ink}"/>
  `
}

function bannerSvg(copy) {
  const bold = fontBold()
  const sourceText = copy.source ? `Fonte: ${copy.source}` : ''
  const addressText = copy.address || ''
  const hasSecondLine = Boolean(sourceText || addressText)
  const baseline = hasSecondLine ? 1295 : 1304
  const rightSize = hasSecondLine ? 37 : 40.3
  const rightText = 'yammit.app'
  const rightWidth = bold.getAdvanceWidth(rightText, rightSize)
  const rightX = 1079 - 42 - rightWidth
  const right = bold.getPath(rightText, rightX, baseline, rightSize, { kerning: true }).toPathData(1)
  const leftMax = Math.max(220, rightX - 24 - 42)
  const left = fitPath(bold, copy.banner, {
    x: 42,
    y: baseline,
    maxWidth: leftMax,
    size: hasSecondLine ? 34 : 37,
    minSize: 20,
  })

  /* Seconda riga: indirizzo completo a sinistra, profilo Instagram della
     fonte a destra. Restano sempre nel banner, anche se lunghi: il testo si
     rimpicciolisce e, solo se serve, si accorcia con i puntini. */
  const secondBaseline = 1334
  const secondSize = 20.5
  const source = sourceText
    ? fitPath(bold, sourceText, {
        x: 1079 - 42,
        y: secondBaseline,
        maxWidth: 470,
        size: secondSize,
        minSize: 15,
        align: 'right',
      })
    : null
  const addressLeft = 42
  const addressRight = source ? source.x - 22 : 1079 - 42
  const address = addressText
    ? fitPath(bold, addressText, {
        x: addressLeft,
        y: secondBaseline,
        maxWidth: Math.max(180, addressRight - addressLeft),
        size: secondSize,
        minSize: 14,
      })
    : null

  return `
    <rect x="0" y="1258" width="${CARD_WIDTH}" height="${CARD_HEIGHT - 1258}" fill="${COLORS.vermiglio}"/>
    <path d="${left.d}" fill="${COLORS.paper}"/>
    <path d="${right}" fill="${COLORS.limone}"/>
    ${address ? `<path d="${address.d}" fill="${COLORS.paper}"/>` : ''}
    ${source ? `<path d="${source.d}" fill="${COLORS.limone}"/>` : ''}
  `
}

/** Genera il JPEG 1080x1350 in formato Banditore a partire dalla locandina. */
export async function composeInstagramCard(posterBuffer, event) {
  const copy = cardCopy(event)
  let oriented
  try {
    oriented = await sharp(posterBuffer)
      .rotate()
      .flatten({ background: COLORS.paper })
      .toBuffer({ resolveWithObject: true })
  } catch (err) {
    throw new AdminError(
      `Impossibile preparare la locandina JPEG: ${err instanceof Error ? err.message : 'immagine non valida'}.`,
      400,
    )
  }
  const sourceW = oriented.info.width
  const sourceH = oriented.info.height
  if (!sourceW || !sourceH) throw new AdminError('Locandina senza dimensioni valide.', 400)
  const boxTop = 158
  const boxWidth = 858
  const boxHeight = 1073
  const aspect = sourceW / sourceH
  let renderW = boxHeight * aspect
  let renderH = boxHeight
  if (renderW > boxWidth) {
    renderW = boxWidth
    renderH = boxWidth / aspect
  }
  renderW = Math.max(1, Math.round(renderW))
  renderH = Math.max(1, Math.round(renderH))
  const left = Math.round((CARD_WIDTH - renderW) / 2)
  const top = boxTop + Math.floor((boxHeight - renderH) / 2)
  let poster
  try {
    poster = await sharp(oriented.data)
      .resize(renderW, renderH, { fit: 'fill' })
      .jpeg({ quality: 92, mozjpeg: true })
      .toBuffer()
  } catch (err) {
    throw new AdminError(
      `Impossibile preparare la locandina JPEG: ${err instanceof Error ? err.message : 'immagine non valida'}.`,
      400,
    )
  }

  const border = 4
  const frameX = left - border
  const frameY = top - border
  const frameW = renderW + border * 2
  const barTop = top + renderH
  const barHeight = Math.max(0, Math.min(27, 1258 - barTop))
  const barX = left + 10
  const barW = Math.max(0, renderW - 9)

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">
    ${headerSvg(copy)}
    <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${border}" fill="${COLORS.ink}"/>
    <rect x="${frameX}" y="${frameY}" width="${border}" height="${renderH + border}" fill="${COLORS.ink}"/>
    <rect x="${left + renderW}" y="${frameY}" width="${border}" height="${renderH + border}" fill="${COLORS.ink}"/>
    ${barHeight > 0 && barW > 0 ? `<rect x="${barX}" y="${barTop}" width="${barW}" height="${barHeight}" fill="${COLORS.ink}"/>` : ''}
    ${bannerSvg(copy)}
    ${outerFrameSvg(CARD_WIDTH, CARD_HEIGHT)}
  </svg>`

  try {
    const buffer = await sharp({
      create: { width: CARD_WIDTH, height: CARD_HEIGHT, channels: 3, background: COLORS.paper },
    })
      .composite([
        { input: poster, left, top },
        { input: Buffer.from(overlay, 'utf8'), left: 0, top: 0 },
      ])
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer()
    return {
      buffer,
      kicker: copy.kicker,
      banner: copy.banner,
      address: copy.address,
      source: copy.source,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    }
  } catch (err) {
    throw new AdminError(
      `Composizione della card Instagram non riuscita: ${err instanceof Error ? err.message : 'errore immagine'}.`,
      500,
    )
  }
}

/** Slide carosello: locandina autentica intera, riempita a 4:5 senza tagli. */
export async function composeInstagramPosterSlide(posterBuffer) {
  try {
    const buffer = await sharp(posterBuffer)
      .rotate()
      .flatten({ background: COLORS.paper })
      .resize(CARD_WIDTH - 56, CARD_HEIGHT - 56, { fit: 'contain', background: COLORS.paper })
      .extend({ top: 28, bottom: 28, left: 28, right: 28, background: COLORS.paper })
      .composite([
        {
          input: Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">${outerFrameSvg(CARD_WIDTH, CARD_HEIGHT)}</svg>`,
            'utf8',
          ),
          left: 0,
          top: 0,
        },
      ])
      .jpeg({ quality: 92, mozjpeg: true })
      .toBuffer()
    return { buffer, width: CARD_WIDTH, height: CARD_HEIGHT }
  } catch (err) {
    throw new AdminError(
      `Impossibile preparare la locandina JPEG: ${err instanceof Error ? err.message : 'immagine non valida'}.`,
      400,
    )
  }
}

/** Storia 9:16: card Banditore intera centrata su fondo carta, logo originale intatto. */
export async function composeInstagramStory(posterBuffer, event) {
  const card = await composeInstagramCard(posterBuffer, event)
  const top = Math.round((STORY_HEIGHT - CARD_HEIGHT) / 2)
  const frame = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${STORY_WIDTH}" height="${STORY_HEIGHT}" viewBox="0 0 ${STORY_WIDTH} ${STORY_HEIGHT}">${outerFrameSvg(STORY_WIDTH, STORY_HEIGHT)}</svg>`,
    'utf8',
  )
  const buffer = await sharp({create:{width:STORY_WIDTH,height:STORY_HEIGHT,channels:3,background:COLORS.paper}})
    .composite([{input:card.buffer,left:0,top},{input:frame,left:0,top:0}]).jpeg({quality:90,mozjpeg:true}).toBuffer()
  return {...card,buffer,width:STORY_WIDTH,height:STORY_HEIGHT}
}
