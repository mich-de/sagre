import type { CalendarEvent } from './googleCalendar'
import { currentLocale } from './i18n'
import { addDays, eventStart, eventTimeLabel, isOngoing, isOver, occursOn, startOfDay, weekendWindow } from './dates'
import { dayPartOf, DAY_PARTS, type DayPartId } from './dayparts'
import { categorize } from './categorize'
import { isEveningOn } from './filters'
import { localizedLocation, localizedTitle } from './eventI18n'

/* ---------------------------------------------------------------------------
 * Il Banditore: risponde dal calendario vero, non inventa.
 * Niente API esterne e niente chiavi: legge gli stessi eventi del
 * cartellone e li racconta per fascia della giornata. Se una cosa non
 * c'è in calendario, lo dice e propone il giorno dopo.
 * ------------------------------------------------------------------------- */

export interface BotAnswer {
  /** Frase del banditore, già pronta da leggere/ascoltare. */
  text: string
  /** Tutti gli eventi trovati: la chat ne mostra 8 e gli altri si aprono col pulsante «altri». */
  events: CalendarEvent[]
  /** Totale trovato, anche oltre il limite mostrato. */
  total: number
  /** Giorno a cui si riferiscono le schede (per l'orario/fascia). */
  day: Date
}

const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, ' ')

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function sortForDay(events: CalendarEvent[], day: Date, now: Date): CalendarEvent[] {
  const order: Record<DayPartId, number> = { giorno: 0, mattina: 1, pomeriggio: 2, sera: 3, notte: 4 }
  return [...events].sort((a, b) => {
    /* In corso adesso prima di tutto: è la risposta a "che faccio ora?". */
    const live = Number(isOngoing(b, now)) - Number(isOngoing(a, now))
    if (live) return live
    const part = order[dayPartOf(a, day)] - order[dayPartOf(b, day)]
    if (part) return part
    return eventStart(a).getTime() - eventStart(b).getTime()
  })
}

/** Eventi di un giorno non ancora finiti (per oggi) o tutti (giorni futuri). */
export function eventsOnDay(events: CalendarEvent[], day: Date, now = new Date()): CalendarEvent[] {
  const isToday = startOfDay(day).getTime() === startOfDay(now).getTime()
  return sortForDay(
    events.filter((e) => occursOn(e, day) && (!isToday || !isOver(e, now))),
    day,
    now,
  )
}

export function todayCount(events: CalendarEvent[], now = new Date()): number {
  return eventsOnDay(events, now, now).length
}

function dayLabel(day: Date, now: Date): string {
  const d = startOfDay(day).getTime()
  const t = startOfDay(now).getTime()
  if (d === t) return 'oggi'
  if (d === addDays(now, 1).getTime()) return 'domani'
  return day.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' })
}

function breakdown(events: CalendarEvent[], day: Date): string {
  const counts = new Map<DayPartId, number>()
  for (const e of events) counts.set(dayPartOf(e, day), (counts.get(dayPartOf(e, day)) ?? 0) + 1)
  const parts = DAY_PARTS.filter((p) => counts.has(p.id)).map(
    (p) => `${counts.get(p.id)} ${p.id === 'giorno' ? 'tutto il giorno' : p.label.toLowerCase()}`,
  )
  return parts.length > 1 ? ` (${parts.join(', ')})` : ''
}

function placesLine(events: CalendarEvent[]): string {
  const places = [...new Set(events.map((e) => e.location.split(',').pop()?.trim()).filter(Boolean))]
  if (!places.length) return ''
  const shown = places.slice(0, 4).join(', ')
  return ` In ${plural(places.length, 'paese', 'paesi')}: ${shown}${places.length > 4 ? ' e altri' : ''}.`
}

function describe(label: string, found: CalendarEvent[], day: Date, now: Date): string {
  if (!found.length) return `Per ${label} non ho niente in cartellone.`
  const live = startOfDay(day).getTime() === startOfDay(now).getTime() ? found.filter((e) => isOngoing(e, now)).length : 0
  const next = found.find((e) => !e.allDay && eventStart(e) > now && startOfDay(eventStart(e)).getTime() === startOfDay(day).getTime())
  let text = `${label === 'oggi' || label === 'domani' ? `Per ${label}` : label} ho ${plural(found.length, 'appuntamento', 'appuntamenti')}${breakdown(found, day)}.`
  if (live) text += ` ${plural(live, 'è già in corso', 'sono già in corso')} adesso.`
  if (next) {
    const time = eventStart(next).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })
    text += ` Il prossimo a partire è alle ${time}: ${localizedTitle(next)}.`
  }
  text += placesLine(found)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const CATEGORY_WORDS: Array<{ words: string[]; key: string; label: string }> = [
  { words: ['tombolat', 'tombola', 'bingo'], key: 'tombolata', label: 'tombolate scostumate' },
  { words: ['presep', 'nativity', 'belen', 'presepio'], key: 'presepe-vivente', label: 'presepi viventi' },
  { words: ['concert', 'gospel', 'jazz', 'coro', 'concierto', 'concerto'], key: 'concerti', label: 'concerti' },
  { words: ['brunch', 'colazione'], key: 'brunch-natalizi', label: 'brunch natalizi' },
  { words: ['cenon', 'veglion', 'san silvestro', 'new year', 'nochevieja', 'passagem de ano'], key: 'cenoni-capodanno', label: 'cenoni di Capodanno' },
  { words: ['sagra', 'sagre', 'zeppol', 'mangiare', 'cibo', 'culinar', 'degustaz', 'food festival', 'gastronom'], key: 'sagra', label: 'sagre ed eventi culinari' },
  { words: ['mercat', 'mercatin'], key: 'mercato', label: 'mercatini' },
  { words: ['musica', 'dj'], key: 'musica', label: 'musica' },
  { words: ['teatro', 'spettacol'], key: 'spettacolo', label: 'spettacoli' },
]

const STOP = new Set(['cosa', 'che', 'c', 'e', 'ce', 'ci', 'sono', 'sta', 'stanno', 'fare', 'faccio', 'in', 'a', 'di', 'del', 'della', 'per', 'con', 'il', 'lo', 'la', 'le', 'gli', 'un', 'una', 'eventi', 'evento', 'feste', 'festa', 'stasera', 'oggi', 'domani', 'weekend', 'fine', 'settimana', 'mattina', 'pomeriggio', 'sera', 'notte', 'ora', 'adesso', 'gratis', 'gratuito', 'gratuita', 'vicino', 'dove', 'quando', 'quali', 'quale', 'mi', 'consigli', 'dimmi', 'banditore', 'corso', 'viventi', 'vivente', 'scostumate', 'scostumata', 'natalizi', 'natalizio'])

/** Risposta a una domanda libera ("stasera a Sorrento?", "presepi domani"...). */
export function answerQuery(all: CalendarEvent[], rawQuery: string, now = new Date()): BotAnswer {
  const q = norm(rawQuery)
  const today = startOfDay(now)

  /* --- quando --- */
  let day = today
  let label = 'oggi'
  let weekend = false
  if (/\bdomani\b/.test(q)) { day = addDays(today, 1); label = 'domani' }
  else if (/weekend|fine settimana|sabato|domenica/.test(q)) weekend = true

  let found: CalendarEvent[]
  if (weekend) {
    const wk = weekendWindow(now)
    const days = [wk.from, addDays(wk.from, 1), wk.to]
    const seen = new Set<string>()
    found = []
    for (const d of days) for (const e of eventsOnDay(all, d, now)) {
      if (!seen.has(e.id)) { seen.add(e.id); found.push(e) }
    }
    day = wk.from
    label = 'questo weekend'
  } else {
    found = eventsOnDay(all, day, now)
  }

  /* --- fascia della giornata --- */
  const partWord: Array<[RegExp, DayPartId, string]> = [
    [/stasera|\bsera\b/, 'sera', 'stasera'],
    [/mattina|stamattina/, 'mattina', 'stamattina'],
    [/pomeriggio/, 'pomeriggio', 'questo pomeriggio'],
    [/\bnotte\b|dopo mezzanotte/, 'notte', 'stanotte'],
  ]
  for (const [re, part, partLabel] of partWord) {
    if (re.test(q)) {
      /* Solo chi parte in quella fascia: le mostre tutto-il-giorno non
         diventano "stasera" solo perché a quell'ora sono ancora aperte. */
      /* «Stasera»/«domani sera»: stessa regola dei chip (dalle 18 in poi o
         già in corso alle 18), non solo fascia 18–23. */
      found = part === 'sera' ? found.filter((e) => isEveningOn(e, day)) : found.filter((e) => dayPartOf(e, day) === part)
      if (!weekend && label === 'oggi') label = partLabel
      else if (!weekend && label === 'domani' && part === 'sera') label = 'domani sera'
      break
    }
  }

  if (/\bora\b|adesso|in corso/.test(q)) {
    found = all.filter((e) => isOngoing(e, now))
    label = 'adesso'
    day = today
  }

  /* --- categoria --- */
  const cat = CATEGORY_WORDS.find((c) => c.words.some((w) => q.includes(w)))
  if (cat) {
    found = found.filter((e) => categorize(e.title, e.description).key === cat.key)
    label = `${cat.label} ${label === 'adesso' ? 'in corso adesso' : label}`
  }

  /* --- gratis --- */
  if (/gratis|gratuito|gratuita|ingresso libero|free|gratuita|entrada gratuita/.test(q)) {
    found = found.filter((e) => /ingresso (libero|gratuito)|gratis|gratuit/i.test(`${e.title} ${e.description}`))
    label = `eventi gratuiti ${label}`
  }

  /* --- paese / parole libere: quello che resta della domanda cerca nel testo --- */
  const terms = q.split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOP.has(t) && !(cat && cat.words.some((w) => t.startsWith(w))))
  if (terms.length) {
    const matched = found.filter((e) => {
      const hay = norm(`${e.title} ${e.location}`)
      return terms.every((t) => hay.includes(t))
    })
    if (matched.length) {
      found = matched
      if (!cat) label = `${label} · ${terms.join(' ')}`
    } else if (!cat && !/gratis|gratuito/.test(q)) {
      return {
        text: `Per «${terms.join(' ')}» ${label} non trovo niente in cartellone. Prova con un paese (Sorrento, Meta, Vico…) o chiedimi «stasera» o «domani».`,
        events: [], total: 0, day,
      }
    }
  }

  if (!found.length && cat && !weekend) {
    const upcoming: CalendarEvent[] = []
    for (let i = 1; i <= 7 && upcoming.length < 8; i++) {
      for (const e of eventsOnDay(all, addDays(today, i), now)) {
        if (categorize(e.title, e.description).key === cat.key && !upcoming.some((u) => u.id === e.id)) upcoming.push(e)
      }
    }
    if (upcoming.length) {
      const firstDay = startOfDay(eventStart(upcoming[0])) < addDays(today, 1) ? addDays(today, 1) : startOfDay(eventStart(upcoming[0]))
      return {
        text: `Per ${label} non ho niente in cartellone, ma nei prossimi giorni arrivano ${cat.label}: te li mostro qui sotto, dal primo in poi.`,
        events: upcoming, total: upcoming.length, day: firstDay,
      }
    }
  }

  if (!found.length && label === 'oggi') {
    const tomorrow = eventsOnDay(all, addDays(today, 1), now)
    return {
      text: `Oggi in cartellone non resta niente${tomorrow.length ? `, ma domani ho ${plural(tomorrow.length, 'appuntamento', 'appuntamenti')}. Te li mostro qui sotto.` : '.'}`,
      events: tomorrow, total: tomorrow.length, day: addDays(today, 1),
    }
  }

  return { text: describe(label, found, day, now), events: found, total: found.length, day }
}

/** Saluto d'apertura: il riassunto di oggi, senza che nessuno chieda. */
export function greeting(all: CalendarEvent[], now = new Date()): BotAnswer {
  const date = now.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' })
  const answer = answerQuery(all, 'oggi', now)
  const hour = now.getHours()
  const hello = hour < 13 ? 'Buongiorno' : hour < 19 ? 'Buon pomeriggio' : 'Buonasera'
  return { ...answer, text: `${hello}! Sono il Banditore di YammIT!. ${date.charAt(0).toUpperCase()}${date.slice(1)}: ${answer.text.charAt(0).toLowerCase()}${answer.text.slice(1)} Chiedimi pure «stasera», «domani», un paese o una categoria.` }
}

/** Testo pronto da mandare su WhatsApp con gli appuntamenti di oggi. */
export function todayShareText(all: CalendarEvent[], now = new Date()): string {
  const found = eventsOnDay(all, now, now)
  const date = now.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long' })
  const lines = [...found].sort((a, b) => Number(a.allDay) - Number(b.allDay)).slice(0, 15).map((e) => {
    const time = e.allDay || startOfDay(eventStart(e)).getTime() < startOfDay(now).getTime()
      ? 'tutto il giorno'
      : eventTimeLabel(e)
    return `• ${time} — ${localizedTitle(e)}${e.location ? ` (${localizedLocation(e)})` : ''}`
  })
  return [`Cosa c'è oggi in penisola sorrentina e dintorni — ${date}`, ...lines, '', 'Cartellone completo: https://yammit.app/'].join('\n')
}

export { dayLabel }
