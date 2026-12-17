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
      .filter((line) => !/^\s*Fonte\s*:/i.test(line))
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
