import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Megaphone, Send, Share2, Square, Volume2, X } from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { answerQuery, greeting, todayCount, todayShareText, type BotAnswer } from '../lib/oggiBot'
import { eventStart, isOngoing, startOfDay } from '../lib/dates'
import { categorize } from '../lib/categorize'
import { eventCanonicalUrl } from '../lib/eventUrl'
import type { CalendarEvent } from '../lib/googleCalendar'

/* ---------------------------------------------------------------------------
 * Il Banditore: il bot del cartellone. Pulsante fisso in basso a sinistra
 * con quanti appuntamenti restano oggi; al tocco si apre una chat che
 * racconta la giornata (fasce, in corso, prossimo a partire, paesi) e
 * risponde a domande libere — stasera, domani, weekend, categorie, paesi,
 * gratis — sempre dai dati veri del calendario, mai inventando.
 * ------------------------------------------------------------------------- */

interface Message {
  id: number
  from: 'bot' | 'user'
  text: string
  events?: CalendarEvent[]
  total?: number
  day?: Date
}

const PAGE = 8

const CHIPS = ['Cosa c’è oggi?', 'Stasera', 'In corso ora', 'Domani', 'Weekend', 'Tombolate', 'Presepi viventi', 'Concerti', 'Sagre', 'Gratis']

let nextId = 1

export function OggiBot() {
  const { pathname } = useLocation()
  const { events, loading, error } = useCalendarEvents()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const greeted = useRef(false)

  const count = useMemo(() => (loading ? null : todayCount(events)), [events, loading])

  const pushAnswer = useCallback((answer: BotAnswer) => {
    setTyping(true)
    window.setTimeout(() => {
      setTyping(false)
      setMessages((m) => [...m, { id: nextId++, from: 'bot', text: answer.text, events: answer.events, total: answer.total, day: answer.day }])
    }, 320)
  }, [])

  const ask = useCallback(
    (question: string) => {
      const q = question.trim()
      if (!q) return
      setMessages((m) => [...m, { id: nextId++, from: 'user', text: q }])
      setDraft('')
      if (loading) {
        pushAnswer({ text: 'Un attimo, sto leggendo il cartellone…', events: [], total: 0, day: new Date() })
        return
      }
      if (error) {
        pushAnswer({ text: 'Il cartellone non si è caricato: ricarica la pagina e riprovo subito.', events: [], total: 0, day: new Date() })
        return
      }
      pushAnswer(answerQuery(events, q))
    },
    [events, loading, error, pushAnswer],
  )

  /* All'apertura il banditore si presenta da solo con il riassunto di oggi. */
  useEffect(() => {
    if (!open || greeted.current || loading) return
    greeted.current = true
    pushAnswer(error
      ? { text: 'Il cartellone non si è caricato: ricarica la pagina e ti racconto la giornata.', events: [], total: 0, day: new Date() }
      : greeting(events))
  }, [open, loading, error, events, pushAnswer])

  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, typing, open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  /* Voce: legge l'ultimo messaggio del banditore, in italiano. */
  const speak = useCallback(() => {
    if (!('speechSynthesis' in window)) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const last = [...messages].reverse().find((m) => m.from === 'bot')
    if (!last) return
    const utter = new SpeechSynthesisUtterance(last.text)
    utter.lang = 'it-IT'
    utter.rate = 1.02
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utter)
    setSpeaking(true)
  }, [messages, speaking])

  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel() }, [])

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
      } catch { /* niente da fare: il testo resta in chat */ }
    }
  }, [events])

  if (pathname.startsWith('/admin')) return null

  return (
    <div className="no-print">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Chiedi al Banditore cosa c’è oggi${count != null ? `: ${count} appuntamenti` : ''}`}
          className="stamp-btn fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 flex min-h-12 items-center gap-2 bg-vermiglio px-4 py-3 text-[0.9rem] font-extrabold text-white"
        >
          <Megaphone size={18} aria-hidden />
          <span>Cosa c’è oggi?</span>
          {count != null && (
            <span className="rounded-full bg-white px-2 py-0.5 font-display text-[0.85rem] font-black text-vermiglio" aria-hidden>
              {count}
            </span>
          )}
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Il Banditore: cosa c’è oggi in calendario"
          className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-50 flex max-h-[min(78dvh,42rem)] flex-col overflow-hidden rounded-md border-2 border-maiolica/50 bg-paper-hi shadow-[0_24px_50px_-20px_rgba(38,25,15,0.55)] sm:right-auto sm:left-4 sm:w-[26rem]"
        >
          <div className="tile-strip shrink-0" aria-hidden />
          <header className="flex items-center gap-3 bg-maiolica-deep px-4 py-3 text-white">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-vermiglio" aria-hidden>
              <Megaphone size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg leading-tight font-black">Il Banditore</h2>
              <p className="truncate text-[0.8rem] text-white/85">
                {count != null ? `${count} appuntamenti restano oggi` : 'Leggo il cartellone…'}
              </p>
            </div>
            <button type="button" onClick={speak} aria-label={speaking ? 'Ferma la voce' : 'Leggi ad alta voce'} className="tap flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
              {speaking ? <Square size={17} aria-hidden /> : <Volume2 size={18} aria-hidden />}
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Chiudi il Banditore" className="tap flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
              <X size={19} aria-hidden />
            </button>
          </header>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-live="polite">
            {messages.map((m) =>
              m.from === 'user' ? (
                <p key={m.id} className="mb-3 ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-maiolica px-3.5 py-2 text-[0.92rem] font-semibold text-white">
                  {m.text}
                </p>
              ) : (
                <div key={m.id} className="mb-4 max-w-[94%]">
                  <p className="w-fit rounded-2xl rounded-bl-sm border border-ink/15 bg-paper px-3.5 py-2.5 text-[0.94rem] leading-relaxed text-ink">
                    {m.text}
                  </p>
                  {!!m.events?.length && (
                    <ul className="mt-2 space-y-1.5">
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
                          const next = new Set(prev)
                          if (next.has(m.id)) next.delete(m.id)
                          else next.add(m.id)
                          return next
                        })
                      }
                      className="tap mt-2 flex min-h-11 items-center gap-1.5 rounded-md border-2 border-vermiglio/60 bg-paper-hi px-3 py-2 text-[0.88rem] font-extrabold text-vermiglio hover:bg-vermiglio hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermiglio"
                    >
                      {expanded.has(m.id) ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                      {expanded.has(m.id)
                        ? 'Mostra meno'
                        : `E altri ${m.events.length - PAGE} nel cartellone — mostrali tutti`}
                    </button>
                  )}
                </div>
              ),
            )}
            {typing && (
              <p className="w-fit rounded-2xl rounded-bl-sm border border-ink/15 bg-paper px-3.5 py-2.5 text-[0.9rem] text-ink-soft" aria-label="Il Banditore sta scrivendo">
                <span className="animate-pulse">Il Banditore sfoglia il cartellone…</span>
              </p>
            )}
          </div>

          <div className="shrink-0 border-t border-ink/15 bg-paper px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2" aria-label="Domande rapide">
              {CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => ask(chip)}
                  className="tap tile-chip shrink-0 border-2 border-ink/40 bg-paper-hi px-3 py-1.5 text-[0.82rem] font-bold text-ink hover:border-vermiglio hover:text-vermiglio"
                >
                  {chip}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void shareToday()}
                className="tap tile-chip flex shrink-0 items-center gap-1.5 border-2 border-vermiglio bg-vermiglio px-3 py-1.5 text-[0.82rem] font-extrabold text-white"
              >
                {copied ? <Check size={14} aria-hidden /> : <Share2 size={14} aria-hidden />}
                {copied ? 'Copiato' : 'Manda oggi a qualcuno'}
              </button>
            </div>
            <form
              className="flex items-center gap-2"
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
                placeholder="Es. stasera a Sorrento? presepi domani?"
                autoComplete="off"
                enterKeyHint="send"
                className="min-h-11 min-w-0 flex-1 rounded-md border-2 border-ink/30 bg-paper-hi px-3 text-[0.95rem] text-ink placeholder:text-ink-faint"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Invia la domanda"
                className="stamp-btn flex h-11 w-11 shrink-0 items-center justify-center bg-vermiglio text-white disabled:opacity-40"
              >
                <Send size={18} aria-hidden />
              </button>
            </form>
            <p className="mt-1.5 text-[0.72rem] text-ink-faint">
              Rispondo solo dal calendario del sito: se non c’è scritto, non me lo invento.
            </p>
          </div>
        </section>
      )}
    </div>
  )
}

function BotEventRow({ event, day }: { event: CalendarEvent; day: Date }) {
  const now = new Date()
  const live = isOngoing(event, now)
  const startedBefore = startOfDay(eventStart(event)).getTime() < startOfDay(day).getTime()
  const time = event.allDay || startedBefore
    ? 'tutto il giorno'
    : eventStart(event).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  /* Weekend e prossimi giorni: la data è quella vera dell'evento, non
     quella del primo giorno della finestra. */
  const relevant = startOfDay(eventStart(event)).getTime() > startOfDay(day).getTime()
    ? startOfDay(eventStart(event))
    : startOfDay(day)
  const datePrefix = relevant.getTime() === startOfDay(now).getTime()
    ? ''
    : `${relevant.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })} · `
  const cat = categorize(event.title, event.description)
  return (
    <li>
      <a
        href={eventCanonicalUrl(event)}
        className="flex items-stretch gap-2.5 rounded-md border border-ink/15 bg-paper-hi px-3 py-2 hover:border-vermiglio/60"
      >
        <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.92rem] font-bold text-ink">{event.title}</span>
          <span className="block truncate text-[0.8rem] text-ink-soft">
            {datePrefix}{time}{live ? ' · in corso ora' : ''}{event.location ? ` · ${event.location}` : ''}
          </span>
        </span>
        <span className="shrink-0 self-center text-[0.72rem] font-extrabold tracking-wide uppercase" style={{ color: cat.color }}>
          {cat.label}
        </span>
      </a>
    </li>
  )
}
