// Conversioni tra gli orari scritti a mano dall'ufficio (data e ora italiane)
// e i valori ISO UTC salvati nei CSV. Nessuna dipendenza: Intl basta.

const PARTS_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

const INPUT_RE = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?)?$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

const pad = (n: number) => String(n).padStart(2, '0')

function romeParts(ts: number) {
  const out: Record<string, string> = {}
  for (const p of PARTS_FMT.formatToParts(new Date(ts))) {
    if (p.type !== 'literal') out[p.type] = p.value
  }
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    second: Number(out.second),
  }
}

/** Offset di Europe/Rome in minuti rispetto a UTC in quell'istante (estate 120). */
function romeOffsetMinutes(ts: number): number {
  const p = romeParts(ts)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - ts) / 60000)
}

export function isValidDateInput(value: string): boolean {
  if (!DATE_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const check = new Date(Date.UTC(y, m - 1, d))
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d
}

export function isValidTimeInput(value: string): boolean {
  return TIME_RE.test(value) && Number(value.slice(0, 2)) < 24 && Number(value.slice(3, 5)) < 60
}

export function addDaysIso(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + days))
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`
}

/** Valore CSV (UTC o data secca) -> data e ora italiane per gli input. */
export function isoToRomeInput(iso: string): { date: string; time: string } {
  const raw = String(iso || '').trim()
  if (!raw) return { date: '', time: '' }
  const m = raw.match(INPUT_RE)
  if (!m) return { date: raw.slice(0, 10), time: '' }
  const date = m[1]
  if (!m[2]) return { date, time: '' }
  const localTime = `${m[2]}:${m[3]}`
  if (!m[5]) return { date, time: localTime }
  const ts = Date.parse(raw)
  if (Number.isNaN(ts)) return { date, time: localTime }
  const p = romeParts(ts)
  return {
    date: `${p.year}-${pad(p.month)}-${pad(p.day)}`,
    time: `${pad(p.hour)}:${pad(p.minute)}`,
  }
}

/** Data e ora italiane -> ISO UTC con Z, oppure solo data se manca l'ora. */
export function romeInputToIso(date: string, time: string): string {
  if (!isValidDateInput(date)) return ''
  if (!time) return date
  if (!isValidTimeInput(time)) return date
  const [y, mo, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, d, hh, mm, 0)
  const off1 = romeOffsetMinutes(guess)
  let ts = guess - off1 * 60000
  const off2 = romeOffsetMinutes(ts)
  if (off2 !== off1) ts = guess - off2 * 60000
  return new Date(ts).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

/** Riga leggibile per l'anteprima: "ven 24 dic 2026 · 12:30–17:00". */
export function formatEventWhenIt(inizio: string, fine: string, allDay: boolean): string {
  if (!inizio) return ''
  if (!isValidDateInput(inizio.slice(0, 10))) return inizio
  const startIsDateOnly = !inizio.includes('T')
  const startTs = startIsDateOnly ? Date.parse(`${inizio}T12:00:00Z`) : Date.parse(inizio)
  if (Number.isNaN(startTs)) return inizio
  const dayFmt = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const timeFmt = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const fmtDay = (iso: string) => {
    const ts = Date.parse(iso.includes('T') ? iso : `${iso}T12:00:00Z`)
    return Number.isNaN(ts) ? iso : dayFmt.format(new Date(ts))
  }
  if (allDay || startIsDateOnly) {
    const startDay = fmtDay(inizio.slice(0, 10))
    if (fine && isValidDateInput(fine.slice(0, 10))) {
      // Fine tutto il giorno esclusiva: si mostra l'ultimo giorno incluso.
      const last = addDaysIso(fine.slice(0, 10), -1)
      if (last > inizio.slice(0, 10)) return `${startDay} → ${fmtDay(last)}`
    }
    return `${startDay} · tutto il giorno`
  }
  const base = `${dayFmt.format(new Date(startTs))} · ${timeFmt.format(new Date(startTs))}`
  if (!fine) return base
  const endTs = Date.parse(fine.includes('T') ? fine : `${fine}T23:59:00Z`)
  if (Number.isNaN(endTs) || endTs <= startTs) return base
  const sameDay = fmtDay(fine.slice(0, 10)) === fmtDay(inizio.slice(0, 10)) && fine.includes('T')
  return sameDay ? `${base}–${timeFmt.format(new Date(endTs))}` : `${base} → ${fmtDay(fine.slice(0, 10))} ${timeFmt.format(new Date(endTs))}`
}
