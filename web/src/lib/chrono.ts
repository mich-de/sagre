import type { CalendarEvent } from './googleCalendar'
import { addDays, eventStart, startOfDay, weekendWindow } from './dates'
export function relevantDay(e: CalendarEvent, today: Date): Date {
  const s = startOfDay(eventStart(e)); return s < today ? today : s
}
export function chronoCounts(events: CalendarEvent[]) {
  const today = startOfDay(new Date()); const tomorrow = addDays(today, 1)
  const wk = weekendWindow(today); const weekEnd = addDays(today, 7)
  let oggi=0, domani=0, weekend=0, settimana=0
  for (const e of events) { const d=relevantDay(e,today)
    if(d.getTime()===today.getTime())oggi++
    if(d.getTime()===tomorrow.getTime())domani++
    if(d>=wk.from&&d<=wk.to)weekend++
    if(d<=weekEnd)settimana++ }
  return {oggi,domani,weekend,settimana}
}
