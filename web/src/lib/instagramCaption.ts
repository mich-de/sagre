// Didascalia di partenza per un post Instagram di @yammit.app.
// Titolo, data e indirizzo completo della location stanno sempre in testa;
// il profilo Instagram della fonte e il rimando alla scheda stanno sempre in
// coda, anche quando la descrizione viene accorciata per stare nei 2200
// caratteri del limite Instagram.

import type { CsvEvent } from './eventsCsv'
import { formatEventWhenIt } from './romeTime'
import { instagramHandle } from './social'

export const INSTAGRAM_CAPTION_MAX = 2200

export type InstagramCaptionEvent = Pick<
  CsvEvent,
  'titolo' | 'inizio' | 'fine' | 'tutto_giorno' | 'luogo' | 'descrizione'
>

export function buildInstagramCaption(event: InstagramCaptionEvent): string {
  const title = event.titolo.trim() || 'Evento'
  const allDay = event.tutto_giorno === 'si' || (Boolean(event.inizio) && !event.inizio.includes('T'))
  const when = formatEventWhenIt(event.inizio, event.fine || '', allDay)
  const place = event.luogo.replace(/\s+/g, ' ').trim()
  const handle = instagramHandle(event.descrizione)
  const meta = [when, place].filter(Boolean).join(' · ')
  const footer = [
    handle ? `Fonte: @${handle}` : '',
    'Scheda completa su @yammit.app — link in bio.',
  ]
    .filter(Boolean)
    .join('\n')
  const head = meta ? `${title}\n\n${meta}` : title

  let desc = event.descrizione.replace(/\r\n/g, '\n').trim()
  if (handle) {
    /* La riga Fonte grezza diventa «Fonte: @handle» in coda: qui si toglie
       per non ripeterla e perché la coda resta intatta anche se il testo
       viene accorciato. */
    desc = desc
      .split('\n')
      .filter((line) => !/^\s*(Fonte|Post Instagram)\s*:/i.test(line))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  /* Testa e coda restano sempre intere: se titolo e luogo fossero lunghissimi
     si accorcia la testa, non la riga Fonte né il rimando alla scheda. */
  const sepTotal = 4
  if (footer.length + sepTotal >= INSTAGRAM_CAPTION_MAX) return footer.slice(0, INSTAGRAM_CAPTION_MAX)
  const maxHead = INSTAGRAM_CAPTION_MAX - footer.length - sepTotal
  let safeHead = head
  if (safeHead.length > maxHead) {
    safeHead = maxHead > 1 ? `${safeHead.slice(0, maxHead - 1).trimEnd()}…` : safeHead.slice(0, maxHead)
  }
  if (!desc) return `${safeHead}\n\n${footer}`
  const room = INSTAGRAM_CAPTION_MAX - safeHead.length - footer.length - sepTotal
  if (room < 40) return `${safeHead}\n\n${footer}`
  const text = desc.length > room ? `${desc.slice(0, Math.max(0, room - 1)).trimEnd()}…` : desc
  return `${safeHead}\n\n${text}\n\n${footer}`
}


function cleanDescription(description: string): string {
  return description
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !/^\s*(Fonte|Post Instagram)\s*:/i.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function sentences(text: string): string[] {
  return cleanDescription(text)
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 24)
}

/** Testo unico per una serie con le stesse locandine: tutte le date in elenco,
 *  dettagli condivisi una volta sola (premi, contatti, prenotazione). */
export function buildInstagramSeriesCaption(events: InstagramCaptionEvent[]): string {
  if (events.length < 2) return events[0] ? buildInstagramCaption(events[0]) : ''
  const sorted = [...events].sort((a, b) => a.inizio.localeCompare(b.inizio))
  const splitTitle = (title: string) => {
    const m = title.match(/^(.{3,80}?)\s*[:\-–—]\s+(.+)$/)
    return m ? { head: m[1].trim(), tail: m[2].trim() } : { head: title.trim(), tail: '' }
  }
  const parts = sorted.map((e) => splitTitle(e.titolo.trim() || 'Evento'))
  const commonHead = parts.every((p) => p.head.toLowerCase() === parts[0].head.toLowerCase() && p.tail)
    ? parts[0].head
    : ''
  const title = commonHead || parts[0].head
  const place = sorted[0].luogo.replace(/\s+/g, ' ').trim()
  const lines = sorted.map((event, i) => {
    const allDay = event.tutto_giorno === 'si' || (Boolean(event.inizio) && !event.inizio.includes('T'))
    const when = formatEventWhenIt(event.inizio, event.fine || '', allDay)
    const label = commonHead ? parts[i].tail : event.titolo.trim()
    return `📅 ${when} — ${label}`
  })
  const handle = sorted.map((e) => instagramHandle(e.descrizione)).find(Boolean)
  const footer = [handle ? `Fonte: @${handle}` : '', 'Schede complete su @yammit.app — link in bio.']
    .filter(Boolean)
    .join('\n')
  const head = [title, place ? `📍 ${place}` : '', lines.join('\n')].filter(Boolean).join('\n\n')

  const firstSentences = sentences(sorted[0].descrizione)
  const otherSets = sorted.slice(1).map((e) => new Set(sentences(e.descrizione).map((x) => x.toLowerCase())))
  const shared = firstSentences.filter((x) => otherSets.every((set) => set.has(x.toLowerCase())))
  const sharedText = [...new Set(shared)].join(' ')
  if (!sharedText) return `${head}\n\n${footer}`.slice(0, INSTAGRAM_CAPTION_MAX)
  const room = INSTAGRAM_CAPTION_MAX - head.length - footer.length - 4
  if (room < 40) return `${head}\n\n${footer}`.slice(0, INSTAGRAM_CAPTION_MAX)
  const text = sharedText.length > room ? `${sharedText.slice(0, Math.max(0, room - 1)).trimEnd()}…` : sharedText
  return `${head}\n\n${text}\n\n${footer}`
}
