import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Megaphone, Send, Share2, X } from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { answerQuery, eventsOnDay, todayCount, todayShareText, type BotAnswer } from '../lib/oggiBot'
import { addDays, eventStart, eventTimeLabel, isOngoing, startOfDay } from '../lib/dates'
import { dayPartOf } from '../lib/dayparts'
import { categorize } from '../lib/categorize'
import { eventCanonicalUrl } from '../lib/eventUrl'
import type { CalendarEvent } from '../lib/googleCalendar'

/* ---------------------------------------------------------------------------
 * Il Banditore, versione tascabile.
 * Non una chat gigante: un pulsante piccolo e, al tocco, le tre risposte
 * che servono davvero sul telefono — cosa è in corso ora, cosa c'è stasera,
 * cosa c'è domani — più i primi appuntamenti cliccabili. Le domande libere
 * restano, ma in fondo e senza rubare schermo.
 * ------------------------------------------------------------------------- */

interface Message {
  id: number
  from: 'bot' | 'user'
  text: string
  events?: CalendarEvent[]
  total?: number
  day?: Date
}

const PAGE = 4
const CATEGORIES = ['Tombolate', 'Presepi viventi', 'Concerti', 'Sagre', 'Cenoni', 'Gratis']

let nextId = 1

export function OggiBot() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { events, loading, error } = useCalendarEvents()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())
  const [now, setNow] = useState(() => new Date())
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) setNow(new Date())
  }, [open])
  const today = useMemo(() => (loading ? [] : eventsOnDay(events, now, now)), [events, loading, now])
  const tomorrow = useMemo(
    () => (loading ? [] : eventsOnDay(events, addDays(now, 1), now)),
    [events, loading, now],
  )
  const count = loading ? null : todayCount(events, now)
  const live = today.filter((e) => isOngoing(e, now))
  const tonight = today.filter((e) => dayPartOf(e, now) === 'sera' || dayPartOf(e, now) === 'notte')
  const next = today.find((e) => !e.allDay && eventStart(e) > now)
  const picks = (today.length ? today : tomorrow).slice(0, 3)
  const picksDay = today.length ? now : addDays(now, 1)

  const pushAnswer = useCallback((answer: BotAnswer) => {
    setTyping(true)
    window.setTimeout(() => {
      setTyping(false)
      setMessages((m) => [...m, { id: nextId++, from: 'bot', text: answer.text, events: answer.events, total: answer.total, day: answer.day }])
    }, 140)
  }, [])

  const ask = useCallback(
    (question: string) => {
      const q = question.trim()
      if (!q) return
      setMessages((m) => [...m, { id: nextId++, from: 'user', text: q }])
      setDraft('')
      if (loading) {
        pushAnswer({ text: 'Un attimo, leggo il cartellone…', events: [], total: 0, day: new Date() })
        return
      }
      if (error) {
        pushAnswer({ text: 'Cartellone non caricato: ricarica la pagina.', events: [], total: 0, day: new Date() })
        return
      }
      pushAnswer(answerQuery(events, q))
    },
    [events, loading, error, pushAnswer],
  )

  /* Niente tastiera automatica sul telefono: coprirebbe proprio le risposte. */
  useEffect(() => {
    if (open && window.matchMedia('(pointer: fine)').matches) {
      inputRef.current?.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    const el = scrollRef.current
    if (el && messages.length) el.scrollTop = el.scrollHeight
  }, [messages, typing])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const shareToday = useCallback(async () => {
    const text = todayShareText(events)
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Cosa c’è oggi in penisola sorrentina', text })
        return
      }
      throw new Error('no share')
    } catch {
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      } catch { /* il testo resta nel pannello */ }
    }
  }, [events])

  const goToday = useCallback(() => {
    setOpen(false)
    if (pathname !== '/') navigate('/')
    window.setTimeout(() => {
      document.getElementById('oggi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, pathname === '/' ? 0 : 350)
  }, [navigate, pathname])

  if (pathname.startsWith('/admin')) return null

  const onHome = pathname === '/' || pathname.startsWith('/evento')

  return (
    <div className="no-print">
      {/* Fascia riservata mobile sopra la bottom-nav (solo home, dove c'è
          anche il pulsante Filtri): Banditore e Filtri vivono qui dentro,
          il cartellone scorre sotto la fascia senza testi mezzi coperti. */}
      {onHome && (
        <div
          aria-hidden
          className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 h-14 border-t-2 border-ink bg-paper-hi/95 shadow-[0_-10px_24px_-18px_rgba(27,35,64,0.55)] backdrop-blur md:hidden"
        />
      )}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={false}
          aria-label={`Apri il Banditore: cosa c’è oggi${count != null ? `, ${count} appuntamenti` : ''}`}
          className="stamp-btn fixed bottom-[calc(4.875rem+env(safe-area-inset-bottom))] left-3 md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex h-11 items-center justify-center gap-2 rounded-full bg-vermiglio px-3.5 text-white"
        >
          <Megaphone size={20} aria-hidden />
          <span className="text-[0.88rem] font-extrabold">Oggi</span>
          {count != null && (
            <span
              className="flex h-5 min-w-5 items-center justify-center rounded-full bg-limone px-1 text-[0.68rem] font-black text-ink"
              aria-hidden
            >
              {count}
            </span>
          )}
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Il Banditore: cosa c’è oggi"
          className="fixed right-2 bottom-[calc(8.25rem+env(safe-area-inset-bottom))] left-2 md:bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-50 flex max-h-[min(68dvh,36rem)] flex-col overflow-hidden rounded-xl border-2 border-maiolica/50 bg-paper-hi shadow-[0_20px_44px_-18px_rgba(38,25,15,0.55)] sm:right-auto sm:left-4 sm:w-[24rem]"
        >
          <header className="flex shrink-0 items-center gap-2.5 bg-maiolica-deep px-3 py-2 text-white">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vermiglio" aria-hidden>
              <Megaphone size={16} />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <h2 className="font-display text-[1.02rem] font-black">Il Banditore di YammIT!</h2>
              <p className="truncate text-[0.74rem] text-white/85">
                {loading
                  ? 'Leggo il cartellone…'
                  : error
                    ? 'Cartellone non caricato'
                    : `Oggi ${count ?? 0}${live.length ? ` · ${live.length} in corso` : ''}${next ? ` · prossimo ${eventTimeLabel(next) ?? ''}` : ''}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void shareToday()}
              aria-label={copied ? 'Oggi copiato' : 'Manda oggi a qualcuno'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            >
              {copied ? <Check size={17} aria-hidden /> : <Share2 size={17} aria-hidden />}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Chiudi il Banditore"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            >
              <X size={18} aria-hidden />
            </button>
          </header>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2.5" aria-live="polite">
            <div className="grid grid-cols-3 gap-1.5" aria-label="Scelte rapide">
              <QuickAction label="Ora" value={live.length} hint="in corso" onClick={() => ask('In corso ora')} />
              <QuickAction label="Stasera" value={tonight.length} hint="dalle 18" onClick={() => ask('Stasera')} />
              <QuickAction label="Domani" value={tomorrow.length} hint="appuntamenti" onClick={() => ask('Domani')} />
            </div>

            {!messages.length && !loading && !error && (
              <div className="mt-3">
                <div className="mb-1.5 flex items-baseline justify-between gap-2 px-0.5">
                  <h3 className="text-[0.78rem] font-black tracking-wide text-ink-soft uppercase">
                    {today.length ? (live.length ? 'In corso e prossimi' : 'I prossimi di oggi') : 'Domani, per iniziare'}
                  </h3>
                  <button type="button" onClick={goToday} className="shrink-0 text-[0.8rem] font-extrabold text-vermiglio underline underline-offset-2">
                    Tutto oggi
                  </button>
                </div>
                {picks.length ? (
                  <ul className="space-y-1.5">
                    {picks.map((e) => (
                      <BotEventRow key={e.id} event={e} day={picksDay} />
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-md border border-ink/15 bg-paper px-3 py-2.5 text-[0.9rem] text-ink-soft">
                    Oggi e domani non ho niente in cartellone. Prova «Weekend».
                  </p>
                )}
              </div>
            )}

            {messages.map((m) =>
              m.from === 'user' ? (
                <p key={m.id} className="mt-3 mb-2 ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-maiolica px-3 py-1.5 text-[0.9rem] font-semibold text-white">
                  {m.text}
                </p>
              ) : (
                <div key={m.id} className="mb-3 max-w-full">
                  <p className="w-fit rounded-2xl rounded-bl-sm border border-ink/15 bg-paper px-3 py-2 text-[0.9rem] leading-snug text-ink">
                    {m.text}
                  </p>
                  {!!m.events?.length && (
                    <ul className="mt-1.5 space-y-1.5">
                      {(expanded.has(m.id) ? m.events : m.events.slice(0, PAGE)).map((e) => (
                        <BotEventRow key={e.id} event={e} day={m.day ?? new Date()} />
                      ))}
                    </ul>
                  )}
                  {m.events && m.events.length > PAGE && (
                    <button
                      type="button"
                      aria-expanded={expanded.has(m.id)}
                      onClick={() =>
                        setExpanded((prev) => {
                          const nextSet = new Set(prev)
                          if (nextSet.has(m.id)) nextSet.delete(m.id)
                          else nextSet.add(m.id)
                          return nextSet
                        })
                      }
                      className="mt-1.5 flex min-h-10 items-center gap-1 rounded-md border-2 border-vermiglio/60 bg-paper-hi px-2.5 py-1.5 text-[0.84rem] font-extrabold text-vermiglio hover:bg-vermiglio hover:text-white"
                    >
                      {expanded.has(m.id) ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />}
                      {expanded.has(m.id) ? 'Mostra meno' : `Altri ${m.events.length - PAGE}`}
                    </button>
                  )}
                </div>
              ),
            )}
            {typing && (
              <p className="mt-2 w-fit rounded-2xl rounded-bl-sm border border-ink/15 bg-paper px-3 py-2 text-[0.88rem] text-ink-soft">
                <span className="animate-pulse">Sfoglio il cartellone…</span>
              </p>
            )}
          </div>

          <div className="shrink-0 border-t border-ink/15 bg-paper px-2.5 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
            <div className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-2" aria-label="Categorie rapide">
              <button type="button" onClick={() => ask('Weekend')} className="tile-chip shrink-0 border-2 border-ink/35 bg-paper-hi px-2.5 py-1.5 text-[0.8rem] font-bold text-ink hover:border-vermiglio hover:text-vermiglio">
                Weekend
              </button>
              {CATEGORIES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => ask(chip)}
                  className="tile-chip shrink-0 border-2 border-ink/35 bg-paper-hi px-2.5 py-1.5 text-[0.8rem] font-bold text-ink hover:border-vermiglio hover:text-vermiglio"
                >
                  {chip}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                ask(draft)
              }}
            >
              <label htmlFor="banditore-domanda" className="sr-only">Chiedi al Banditore</label>
              <input
                id="banditore-domanda"
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Paese, festa, categoria…"
                autoComplete="off"
                enterKeyHint="send"
                className="min-h-11 min-w-0 flex-1 rounded-md border-2 border-ink/30 bg-paper-hi px-3 text-base text-ink placeholder:text-ink-faint sm:text-[0.95rem]"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Invia la domanda"
                className="stamp-btn flex h-11 w-11 shrink-0 items-center justify-center bg-vermiglio text-white disabled:opacity-40"
              >
                <Send size={17} aria-hidden />
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  )
}

function QuickAction({ label, value, hint, onClick }: { label: string; value: number; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-14 rounded-lg border-2 border-ink/20 bg-paper px-2 py-1.5 text-left hover:border-vermiglio/70 active:bg-paper-2"
      aria-label={`${label}: ${value} ${hint}`}
    >
      <span className="flex items-baseline justify-between gap-1">
        <span className="text-[0.82rem] font-black text-ink">{label}</span>
        <span className="font-display text-[1.15rem] leading-none font-black text-vermiglio">{value}</span>
      </span>
      <span className="block truncate text-[0.7rem] font-semibold text-ink-faint">{hint}</span>
    </button>
  )
}

function BotEventRow({ event, day }: { event: CalendarEvent; day: Date }) {
  const now = new Date()
  const live = isOngoing(event, now)
  const startedBefore = startOfDay(eventStart(event)).getTime() < startOfDay(day).getTime()
  const time = live ? 'ora' : event.allDay || startedBefore ? 'tutto il giorno' : eventTimeLabel(event) ?? 'orario da confermare'
  const relevant = startOfDay(eventStart(event)).getTime() > startOfDay(day).getTime()
    ? startOfDay(eventStart(event))
    : startOfDay(day)
  const datePrefix = relevant.getTime() === startOfDay(now).getTime()
    ? ''
    : `${relevant.toLocaleDateString(currentLocale(), { weekday: 'short', day: 'numeric', month: 'short' })} · `
  const cat = categorize(event.title, event.description)
  return (
    <li>
      <a
        href={eventCanonicalUrl(event)}
        className="flex min-h-12 items-center gap-2 rounded-lg border border-ink/15 bg-paper-hi px-2.5 py-1.5 hover:border-vermiglio/60 active:bg-paper"
      >
        <span className="w-1 self-stretch shrink-0 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
        <span className={`w-[3.4rem] shrink-0 text-[0.78rem] leading-tight font-black ${live ? 'text-foglia' : 'text-vermiglio'}`}>
          {live && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-foglia align-middle" aria-hidden />}
          {time}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[0.9rem] leading-tight font-bold text-ink">{localizedTitle(event)}</span>
          <span className="block truncate text-[0.76rem] text-ink-soft">
            {datePrefix}{localizedLocation(event) || cat.label}
          </span>
        </span>
      </a>
    </li>
  )
}
