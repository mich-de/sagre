import type { CalendarEvent } from './googleCalendar'
import { eventStart, startOfDay } from './dates'

/* Fasce della giornata: chi sfoglia il cartellone ragiona "cosa faccio
   stamattina / stasera", non per ora esatta. I confini seguono le abitudini
   delle feste locali: la mattina finisce a pranzo, il pomeriggio copre
   mercatini e parate, la sera è il cuore (concerti, falò, tombolata),
   la notte è il dopo-mezzanotte dei veglioni. */
export type DayPartId = 'giorno' | 'mattina' | 'pomeriggio' | 'sera' | 'notte'

export interface DayPart {
  id: DayPartId
  label: string
  range: string
  /** Classi del timbro fascia: fondo tenue + testo scuro, contrasto AA. */
  chip: string
  dot: string
}

export const DAY_PARTS: DayPart[] = [
  { id: 'giorno', label: 'Tutto il giorno', range: 'senza orario fisso', chip: 'bg-paper-2 text-ink-soft border-ink/25', dot: 'bg-ink-faint' },
  { id: 'mattina', label: 'Mattina', range: '6:00–13:00', chip: 'bg-[#fdf0c2] text-[#6b4e00] border-[#c98a12]/50', dot: 'bg-senape' },
  { id: 'pomeriggio', label: 'Pomeriggio', range: '13:00–18:00', chip: 'bg-[#e3efdb] text-[#2f521f] border-foglia/40', dot: 'bg-foglia' },
  { id: 'sera', label: 'Sera', range: '18:00–23:00', chip: 'bg-[#fbe3dc] text-[#7d170c] border-vermiglio/40', dot: 'bg-vermiglio' },
  { id: 'notte', label: 'Notte', range: '23:00–6:00', chip: 'bg-[#dde7f5] text-maiolica-deep border-maiolica/40', dot: 'bg-maiolica' },
]

/** In che fascia cade l'evento nel giorno in cui viene mostrato.
 *  Tutto-il-giorno e feste già iniziate i giorni prima non hanno un'ora
 *  d'inizio sensata per quel giorno: stanno in "Tutto il giorno". */
export function dayPartOf(event: CalendarEvent, shownDay: Date): DayPartId {
  if (event.allDay) return 'giorno'
  const start = eventStart(event)
  if (startOfDay(start).getTime() < startOfDay(shownDay).getTime()) return 'giorno'
  const h = start.getHours()
  if (h >= 6 && h < 13) return 'mattina'
  if (h >= 13 && h < 18) return 'pomeriggio'
  if (h >= 18 && h < 23) return 'sera'
  return 'notte'
}

export interface DayPartGroup {
  part: DayPart
  events: CalendarEvent[]
}

/** Eventi di un giorno divisi per fascia, in ordine di giornata.
 *  Dentro la fascia resta l'ordine d'orario già presente nella lista. */
export function groupByDayPart(events: CalendarEvent[], shownDay: Date): DayPartGroup[] {
  const byId = new Map<DayPartId, CalendarEvent[]>()
  for (const e of events) {
    const id = dayPartOf(e, shownDay)
    const list = byId.get(id)
    if (list) list.push(e)
    else byId.set(id, [e])
  }
  return DAY_PARTS.filter((p) => byId.has(p.id)).map((part) => ({ part, events: byId.get(part.id)! }))
}
