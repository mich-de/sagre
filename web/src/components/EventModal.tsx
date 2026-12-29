import { useEffect, useMemo, useRef, useState } from 'react'
import { currentLang } from '../lib/i18n'
import { localizedDescription, localizedLocation, localizedPosterText, localizedTitle, translateEventText } from '../lib/eventI18n'
import {
  X,
  MapPin,
  Navigation,
  CalendarPlus,
  ExternalLink,
  Expand,
  Scissors,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Camera,
  Users,
  PlayCircle,
  Music2,
  Globe,
  Share2,
  Check,
  ArrowLeft,
  ArrowRight,
  CalendarArrowDown,
  Phone,
  Mail,
  MessageCircle,
  Bell,
  BellRing,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react'
import type { CalendarEvent } from '../lib/googleCalendar'
import { googleCalendarAddUrl } from '../lib/googleCalendar'
import {
  resolvePoster,
  resolvePosterUrls,
  EMPTY_EXTRAS,
} from '../lib/postersPure'
import { extractContacts, type ContactKind } from '../lib/social'
import { categorize } from '../lib/categorize'
import { downloadIcs, icsFileName } from '../lib/ics'
import { eventCanonicalUrl } from '../lib/eventUrl'
import { csvEventFromCalendar } from '../lib/eventsCsv'
import { InstagramPostButton } from './InstagramPostModal'
import { WeatherStrip } from './WeatherStrip'
import { AiAutoBadge } from './AiAutoBadge'
import { OngoingBadge } from './OngoingBadge'
import { StandardPoster } from './StandardPoster'
import {
  formatDateRange,
  formatDuration,
  eventStart,
  isMultiDay,
  isOngoing,
  shortRange,
  startTime,
} from '../lib/dates'

interface EventModalProps {
  event: CalendarEvent
  onClose: () => void
  /** Sfogliare il cartellone senza chiudere e riaprire: `null` quando la
   *  scheda non fa parte di un elenco (o è la prima / l'ultima). */
  onPrev?: (() => void) | null
  onNext?: (() => void) | null
  /** "3 di 27": dice quanto manca alla fine. */
  position?: { index: number; total: number } | null
}

/* lucide non spedisce più i marchi: si usano icone generiche coerenti. */
const CONTACT_ICON: Record<ContactKind, typeof Globe> = {
  instagram: Camera,
  facebook: Users,
  youtube: PlayCircle,
  tiktok: Music2,
  whatsapp: MessageCircle,
  web: Globe,
  phone: Phone,
  email: Mail,
}

const SWIPE_MIN = 55

export function EventModal({ event, onClose, onPrev, onNext, position }: EventModalProps) {
  const [zoomed, setZoomed] = useState(false)
  const [zoomScale, setZoomScale] = useState(1)
  const [zoomPan, setZoomPan] = useState({ x: 0, y: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchDist = useRef(0)
  const dragStart = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null)
  const [index, setIndex] = useState(0)
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({})
  const [shared, setShared] = useState(false)
  const androidApp = (window as unknown as { AndroidApp?: { scheduleReminder: (id: string, title: string, loc: string, start: number, url: string) => boolean; cancelReminder: (id: string) => boolean; hasReminder: (id: string) => boolean } }).AndroidApp
  const [reminder, setReminder] = useState(() => androidApp?.hasReminder(event.id) ?? false)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const touch = useRef<{ x: number; y: number; top: number } | null>(null)
  const swiped = useRef(false)
  const zoomedRef = useRef(false)
  const zoomPushed = useRef(false)
  const category = categorize(event.title, event.description)
  const lang = currentLang()
  const displayTitle = localizedTitle(event, lang)
  const displayLocation = localizedLocation(event, lang)
  const posterText = localizedPosterText(event, lang)
  const start = eventStart(event)
  const multiDay = isMultiDay(event)
  const ongoing = isOngoing(event)

  const rawImages = useMemo(() => resolvePosterUrls(event, EMPTY_EXTRAS), [event])
  const images = useMemo(
    () => rawImages.filter((url) => !brokenUrls[url]),
    [rawImages, brokenUrls],
  )
  const safeIndex = images.length > 0 ? Math.min(index, images.length - 1) : 0

  /* Profili e contatti ricavati dalla descrizione (riga Fonte, URL, telefoni).
     La descrizione mostrata è quella ripulita: la riga Fonte grezza non si
     legge più in mezzo al testo, sta qui sotto in forma di pulsante. */
  const { contacts, text: originalDescriptionText, sourceText } = useMemo(
    () => extractContacts(event.description),
    [event.description]
  )
  const descriptionText = useMemo(() => {
    if (lang === 'it') return originalDescriptionText
    const translated = localizedDescription(event, lang)
    return extractContacts(translated).text || translateEventText(originalDescriptionText, lang)
  }, [event, lang, originalDescriptionText])
  const current = images[safeIndex] ?? null
  /* Il luogo si legge come un indirizzo sul biglietto: prima il posto,
     poi via e paese. La virgola separa quasi sempre le due cose nei dati;
     senza virgola resta il solo nome della località, senza inventare vie. */
  const locationParts = (displayLocation ?? '').split(',').map((part) => part.trim()).filter(Boolean)
  const venueName = locationParts[0] ?? ''
  const venueAddress = locationParts.slice(1).join(', ')
  const mapsSearchUrl = event.location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`
    : ''
  const mapsDirectionsUrl = event.location
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(event.location)}`
    : ''

  /* Titolo/meta della scheda aperta (anteprima e cronologia); la pagina
     statica /evento/<slug>--<id>/ porta gli stessi meta ai crawler. */
  useEffect(() => {
    const prevTitle = document.title
    const desc = `${displayTitle} — ${formatDateRange(event)}${displayLocation ? ` · ${displayLocation}` : ''}. ${(descriptionText || '').replace(/\s+/g, ' ').slice(0, 180)}`
    document.title = `${displayTitle} | YammIT!`
    const touched: [HTMLMetaElement, string | null][] = []
    const setMeta = (sel: string, val: string) => {
      const el = document.querySelector<HTMLMetaElement>(sel)
      if (el) { touched.push([el, el.getAttribute('content')]); el.setAttribute('content', val) }
    }
    setMeta('meta[name="description"]', desc)
    setMeta('meta[property="og:title"]', displayTitle)
    setMeta('meta[property="og:description"]', desc)
    setMeta('meta[property="og:url"]', eventCanonicalUrl(event))
    setMeta('meta[name="twitter:title"]', displayTitle)
    setMeta('meta[name="twitter:description"]', desc)
    const canon = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const prevCanon = canon?.getAttribute('href') ?? null
    canon?.setAttribute('href', eventCanonicalUrl(event))
    return () => {
      document.title = prevTitle
      for (const [el, v] of touched) { if (v === null) el.removeAttribute('content'); else el.setAttribute('content', v) }
      if (canon && prevCanon) canon.setAttribute('href', prevCanon)
    }
  }, [event, displayTitle, displayLocation, descriptionText])

  useEffect(() => {
    /* Passando alla sagra dopo, la pellicola riparte dalla prima foto: la
       terza dell'evento di prima qui potrebbe non esistere nemmeno. */
    setIndex(0)
    setBrokenUrls({})
    zoomedRef.current = false
    setZoomed(false)
    setZoomScale(1); setZoomPan({ x: 0, y: 0 })
    setShared(false)
    /* Sfogliando Prima/Dopo la nuova scheda riparte dall'alto, locandina
       in vista: restare a metà scorrimento sembrava la stessa festa. */
    panelRef.current?.scrollTo({ top: 0 })
  }, [event.id])

  /* Il fuoco entra nella scheda quando si apre e torna da dove veniva quando
     si chiude: senza, chi naviga da tastiera resta a tabulare la pagina
     coperta dietro il velo. */
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.focus()
    return () => previous?.focus?.()
  }, [])

  // Esc chiude prima l'ingrandimento, poi la scheda. Le frecce scorrono le foto.
  useEffect(() => {
    function step(delta: number) {
      if (images.length < 2) return
      setIndex((i) => (i + delta + images.length) % images.length)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (zoomed) closeZoom()
        else onClose()
        return
      }
      /* Tabulazione chiusa dentro la scheda, com'è d'obbligo per una
         finestra modale. */
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        const active = document.activeElement
        if (e.shiftKey && (active === first || active === panelRef.current)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && active === last) {
          e.preventDefault()
          first.focus()
        }
        return
      }
      if (zoomed) {
        if (e.key === 'ArrowRight') step(1)
        if (e.key === 'ArrowLeft') step(-1)
        return
      }
      /* Fuori dall'ingrandimento le frecce sfogliano le feste dell'elenco. */
      if (e.key === 'ArrowRight' && onNext) { e.preventDefault(); onNext() }
      if (e.key === 'ArrowLeft' && onPrev) { e.preventDefault(); onPrev() }
    }
    window.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [zoomed, onClose, images.length, onNext, onPrev])

  function step(delta: number) {
    if (images.length < 2) return
    setIndex((i) => (i + delta + images.length) % images.length)
  }

  /* Un dito solo per tutto: di lato sfoglia locandine (sulla foto) o
     feste (sul resto), verso il basso — e solo se la scheda è già in
     cima — la richiude come un cassetto. */
  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY, top: panelRef.current?.scrollTop ?? 0 }
  }

  function onTouchEnd(e: React.TouchEvent) {
    const from = touch.current
    if (!from) return
    touch.current = null
    const t = e.changedTouches[0]
    const dx = t.clientX - from.x
    const dy = t.clientY - from.y
    if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.5) {
      /* Il tocco finisce comunque in un `click`: senza questa bandierina,
         scorrere le foto aprirebbe anche l'ingrandimento. */
      swiped.current = true
      /* Sulla locandina, se ce n'è più d'una, si sfogliano le locandine;
         sul resto della scheda (e con una locandina sola) si sfogliano
         le feste dell'elenco filtrato: sinistra = prossima, destra =
         precedente, senza chiudere e riaprire. */
      const onPoster = (e.target as HTMLElement).closest('[data-poster-zone]')
      if (onPoster && images.length > 1) step(dx < 0 ? 1 : -1)
      else if (dx < 0) onNext?.()
      else onPrev?.()
      return
    }
    if (dy > 90 && from.top <= 0 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      if (zoomedRef.current) closeZoom()
      else onClose()
    }
  }

  /* Si condivide l'URL canonico /evento/<slug>/, con anteprima locandina. Sul telefono si apre il foglio di sistema —
     WhatsApp, dove finiscono davvero le sagre; altrove si copia e basta. */
  async function share() {
    const url = eventCanonicalUrl(event)
    const data = { title: `${displayTitle} | YammIT!`, text: `${displayTitle} — ${formatDateRange(event)} · via YammIT!`, url }
    try {
      if (navigator.share) {
        await navigator.share(data)
        return
      }
      await navigator.clipboard.writeText(url)
      setShared(true)
      window.setTimeout(() => setShared(false), 2200)
    } catch {
      /* Foglio chiuso a mano o appunti negati: non c'è niente da dire. */
    }
  }

  /* L'ingrandimento aggiunge una tappa nella cronologia (stesso indirizzo,
     routing hash intatto): il tasto indietro Android chiude la locandina
     ingrandita invece di uscire dalla scheda o dal sito. Chiudendo a mano
     si annulla quella tappa, così non resta un "indietro" a vuoto. */
  function openZoom() {
    if (swiped.current) {
      swiped.current = false
      return
    }
    if (!zoomPushed.current) {
      window.history.pushState({ sagreZoom: true }, '', window.location.href)
      zoomPushed.current = true
    }
    zoomedRef.current = true
    setZoomScale(1); setZoomPan({ x: 0, y: 0 })
    setZoomed(true)
  }

  function closeZoom(fromPopState = false) {
    zoomedRef.current = false
    setZoomed(false)
    if (zoomPushed.current) {
      zoomPushed.current = false
      if (!fromPopState) window.history.back()
    }
  }

  useEffect(() => {
    function onPopState() {
      if (zoomedRef.current) closeZoom(true)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function clampZoom(v: number) { return Math.min(4, Math.max(1, v)) }
  function applyZoom(v: number) {
    const next = clampZoom(v)
    setZoomScale(next)
    if (next === 1) setZoomPan({ x: 0, y: 0 })
  }
  function onZoomPointerDown(e: React.PointerEvent) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinchDist.current = Math.hypot(a.x - b.x, a.y - b.y)
    }
    dragStart.current = { x: e.clientX, y: e.clientY, panX: zoomPan.x, panY: zoomPan.y, moved: false }
  }
  function onZoomPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinchDist.current > 0) applyZoom(zoomScale * (d / pinchDist.current))
      pinchDist.current = d
      if (dragStart.current) dragStart.current.moved = true
      return
    }
    const from = dragStart.current
    if (!from) return
    const dx = e.clientX - from.x, dy = e.clientY - from.y
    if (Math.abs(dx) + Math.abs(dy) > 6) from.moved = true
    if (zoomScale > 1) setZoomPan({ x: from.panX + dx, y: from.panY + dy })
  }
  function onZoomPointerUp(e: React.PointerEvent) {
    const from = dragStart.current
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchDist.current = 0
    if (!from || pointers.current.size > 0) return
    dragStart.current = null
    if (zoomScale > 1 || !from.moved) return
    const dx = e.clientX - from.x, dy = e.clientY - from.y
    if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) closeZoom()
    else if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
  }

  return (
    <>
      <div
        className="festa-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 pt-14 backdrop-blur-sm sm:items-center sm:p-5 lg:p-8"
        onClick={onClose}
        aria-label="Tocca fuori dalla scheda per chiuderla"
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={displayTitle}
          /* `dvh` e non `vh`: con la barra degli indirizzi che va e viene,
             `vh` misura uno schermo che non c'è e il fondo resta tagliato.
             `overscroll-contain` tiene lo scorrimento dentro la scheda invece
             di trascinarsi dietro la pagina. */
          className="ink-box festa-sheet relative max-h-[calc(100dvh-3.5rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[1.4rem] rounded-b-none outline-none sm:max-h-[94dvh] sm:max-w-2xl sm:rounded-[1.4rem] lg:max-w-3xl"
          onClick={(e) => e.stopPropagation()}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {/* Barra sopra la locandina: categoria e chiusura stanno fuori
              dall'immagine, che non va coperta da badge e pulsanti. È
              `sticky`: scorrendo la scheda la X resta sempre in vista —
              prima spariva in cima e sul telefono non si usciva più. */}
          <div className="sticky top-0 z-20 flex pt-5 items-center justify-between gap-3 bg-[#2b1d12] px-4 pb-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.35)]">
            <span className="festa-lights absolute inset-x-0 top-0" aria-hidden />
            <span className="festa-burst" aria-hidden><i /><i /><i /><i /><i /></span>
            <span
              className="px-2.5 py-1 text-[0.72rem] font-extrabold tracking-[0.12em] uppercase text-white"
              style={{ backgroundColor: category.color }}
            >
              {category.label}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-vermiglio px-4 py-2 text-[0.9rem] font-extrabold text-white shadow-md transition hover:bg-paper-hi hover:text-ink"
              aria-label="Chiudi la scheda"
            >
              <X size={20} strokeWidth={2.75} />
              Chiudi
            </button>
          </div>

          {/* ------------------------------------------------- locandine -- */}
          <div data-poster-zone className="relative flex min-h-64 items-center justify-center bg-[#2b1d12]">
            {current ? (
              <button
                type="button"
                onClick={openZoom}
                className="festa-poster group relative block w-full cursor-zoom-in"
                aria-label="Ingrandisci la locandina"
              >
                {/* La locandina intera, come sul muro: niente sfocature, niente tagli. */}
                <img referrerPolicy="no-referrer"
                  src={current}
                  alt={`Locandina di ${displayTitle}`}
                  onError={() => {
                    setBrokenUrls((prev) => (prev[current] ? prev : { ...prev, [current]: true }))
                  }}
                  className="poster-pin mx-auto block max-h-[50dvh] w-auto max-w-full object-contain p-2 sm:max-h-[56dvh] sm:p-3 lg:max-h-[58dvh]"
                />
              </button>
            ) : (
              /* Senza locandina: locandina standard YammIT! con marchio Banditore. */
              <div className="flex w-full justify-center px-3 py-4 sm:py-5">
                <div className="poster-pin aspect-[4/5] w-60 max-w-full sm:w-72">
                  <StandardPoster
                    title={displayTitle}
                    dateLabel={startTime(event) ? `${shortRange(event)} · ${startTime(event)}` : shortRange(event)}
                    location={displayLocation}
                    className="h-full w-full"
                  />
                </div>
              </div>
            )}
            {images.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Locandina precedente"
                  className="absolute top-1/2 left-2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-ink/70 text-white shadow-md">
                  <ChevronLeft size={24} />
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Locandina successiva"
                  className="absolute top-1/2 right-2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-ink/70 text-white shadow-md">
                  <ChevronRight size={24} />
                </button>
              </>
            )}
          </div>

          {current && (
            <button
              type="button"
              onClick={openZoom}
              className="tap flex w-full items-center justify-center gap-1.5 bg-[#2b1d12] pb-3 text-[0.85rem] font-bold text-paper-hi"
            >
              <Expand size={13} />
              {images.length > 1 ? `Locandina ${safeIndex + 1} di ${images.length} · scorri · ingrandisci` : 'Ingrandisci la locandina'}
            </button>
          )}

          {/* Provini in fila, come una striscia di pellicola. */}
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto bg-paper p-2.5">
              {images.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Foto ${i + 1}`}
                  aria-current={i === safeIndex}
                  className={`h-14 w-11 shrink-0 overflow-hidden border-2 transition ${
                    i === safeIndex
                      ? 'border-vermiglio'
                      : 'border-ink/40 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img referrerPolicy="no-referrer" src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* --------------------------------------------------- biglietto -- */}
          <div className="festa-cascade space-y-4 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:space-y-5 sm:p-7 sm:pb-7 lg:p-8 lg:pb-8">
            <div>
              <h2 className="font-display text-[1.5rem] leading-[1.08] [overflow-wrap:anywhere] font-black text-ink sm:text-4xl">
                <span data-no-translate>{displayTitle}</span>
              </h2>
              {/* Restyling Stitch 26/12: meta «Quando» in evidenza, come
                  «Dove si va» sotto. Data+ora in grassetto, fine solo se
                  dichiarata (formatDateRange esistente). */}
              <p className="mt-3 flex items-center gap-2.5 border-2 border-ink bg-limone/35 px-3 py-2 shadow-[3px_3px_0_#1b2340]">
                <CalendarRange size={19} className="shrink-0 text-vermiglio" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[0.68rem] font-extrabold tracking-[0.14em] text-ottanio uppercase">Quando</span>
                  <span className="block font-display text-[1.08rem] leading-tight font-black text-ink sm:text-[1.25rem]">{formatDateRange(event)}</span>
                </span>
              </p>
              <AiAutoBadge autoAi={event.autoAi} detailed />

              {(multiDay || ongoing) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {ongoing && <OngoingBadge event={event} />}
                  {multiDay && (
                    <span className="stamp-label text-ink-soft">
                      <CalendarRange size={11} />
                      {formatDuration(event)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {event.location && (
              <section
                aria-label={`Luogo dell'evento: ${displayLocation}`}
                className="border-2 border-ink bg-paper-hi p-3.5 shadow-[4px_4px_0_#173f3a] sm:p-4"
              >
                <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-vermiglio text-white" aria-hidden>
                      <MapPin size={21} strokeWidth={2.4} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[0.72rem] font-extrabold tracking-[0.14em] text-ottanio uppercase">Dove si va</p>
                      <p className="mt-0.5 font-display text-[1.18rem] leading-tight font-black [overflow-wrap:anywhere] text-ink sm:text-[1.35rem]">
                        {venueName}
                      </p>
                      {venueAddress && (
                        <p className="mt-1 text-[0.92rem] leading-snug font-semibold [overflow-wrap:anywhere] text-ink-soft">
                          {venueAddress}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid shrink-0 grid-cols-2 gap-2 md:flex md:flex-col lg:flex-row">
                    <a
                      href={mapsDirectionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Indicazioni stradali per ${displayLocation}`}
                      className="flex min-h-12 items-center justify-center gap-1.5 bg-vermiglio px-3 py-2.5 text-center text-[0.9rem] leading-tight font-extrabold text-white transition-colors hover:bg-ink focus-visible:ring-4 focus-visible:ring-limone focus-visible:outline-none"
                    >
                      <Navigation size={16} aria-hidden />
                      Indicazioni
                    </a>
                    <a
                      href={mapsSearchUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Apri ${displayLocation} in Google Maps`}
                      className="flex min-h-12 items-center justify-center gap-1.5 border-2 border-ink bg-paper px-3 py-2.5 text-center text-[0.9rem] leading-tight font-extrabold text-ink transition-colors hover:bg-ink hover:text-paper-hi focus-visible:ring-4 focus-visible:ring-limone focus-visible:outline-none"
                    >
                      <ExternalLink size={16} aria-hidden />
                      Apri la mappa
                    </a>
                  </div>
                </div>
              </section>
            )}

            {/* Il tempo sta sotto il luogo perché è lì che si decide se
                andarci: una sagra in piazza con l'acqua è un'altra cosa. Sulle
                feste annullate non serve — non ci va più nessuno comunque. */}
            <WeatherStrip event={event} />

            {/* Linea di strappo del biglietto. */}
            <div className="flex items-center gap-2 py-1 text-ink-faint">
              <Scissors size={13} className="shrink-0 -scale-x-100" />
              <span className="h-px flex-1 bg-ink/10" />
            </div>

            {descriptionText && (
              <p data-no-translate className="max-w-[72ch] text-[0.95rem] leading-7 whitespace-pre-line text-ink-soft">
                {descriptionText.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
                  /^https?:\/\//.test(part) ? (
                    <a
                      key={i}
                      href={part}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-vermiglio underline decoration-vermiglio/40 underline-offset-2 hover:decoration-vermiglio"
                    >
                      {part.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                    </a>
                  ) : (
                    part
                  ),
                )}
              </p>
            )}

            {lang !== 'it' && posterText && (
              <section className="border-2 border-ink/70 bg-paper-hi p-3.5 sm:p-4" aria-label="Testo della locandina">
                <p className="eyebrow">Testo della locandina</p>
                <p className="mt-1 text-[0.82rem] font-semibold text-ink/70">
                  La locandina ufficiale resta nella sua lingua: qui trovi le informazioni essenziali tradotte.
                </p>
                <p data-no-translate className="mt-2 whitespace-pre-line text-[0.92rem] leading-6 text-ink">
                  {posterText}
                </p>
                {displayTitle !== event.title && (
                  <p className="mt-2 text-[0.82rem] font-semibold text-ink/70">
                    Titolo originale: <span data-no-translate>{event.title}</span>
                  </p>
                )}
              </section>
            )}

            {/* Profili e contatti dell'evento: il profilo social da seguire,
                il post da cui viene la locandina, il sito e il telefono per
                prenotare. Stanno subito dopo la descrizione perché è lì che
                uno decide se andarci — e da chi farsi dire il resto. */}
            {(contacts.length > 0 || sourceText) && (
              <div>
                <p className="eyebrow">Fonte e contatti</p>
                {sourceText && <p className="mt-2 text-[0.85rem] font-semibold text-ink/75">Fonte: <span data-no-translate>{translateEventText(sourceText, lang)}</span></p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {contacts.map((contact) => {
                    const Icon = CONTACT_ICON[contact.kind]
                    return (
                      <span
                        key={`${contact.kind}-${contact.href}`}
                        className={`inline-flex max-w-full items-stretch border bg-paper ${contact.isSource ? 'border-vermiglio shadow-[2px_2px_0_#d6452c]' : 'border-ink/30'}`}
                      >
                        <a
                          href={contact.href}
                          target={contact.href.startsWith('http') ? '_blank' : undefined}
                          rel="noreferrer"
                          className="flex min-w-0 items-center gap-1.5 px-3 py-2 text-[0.85rem] font-bold text-ink transition hover:bg-ink hover:text-paper-hi"
                        >
                          <Icon size={14} className="shrink-0 text-vermiglio" />
                          <span className="truncate">
                            {contact.detail === contact.label
                              ? contact.label
                              : `${contact.label} ${contact.detail}`}
                          </span>
                        </a>
                        {contact.extraHref && (
                          <a
                            href={contact.extraHref}
                            target="_blank"
                            rel="noreferrer"
                            className="flex shrink-0 items-center border-l border-ink/20 px-2.5 py-2 text-[0.8rem] font-bold text-vermiglio underline decoration-limone decoration-2 underline-offset-4 transition hover:bg-paper-2"
                          >
                            {contact.extraLabel ?? 'il post'}
                          </a>
                        )}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Sul telefono le azioni prendono tutta la riga: bersagli pieni
                invece di pastiglie da centrare col pollice. Le due minori si
                dividono una riga sola, così la scheda non diventa una scala. */}
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
              <a
                href={googleCalendarAddUrl({ ...event, title: displayTitle, description: descriptionText, location: displayLocation })}
                target="_blank"
                rel="noreferrer"
                className="stamp-btn flex items-center justify-center gap-2 border-vermiglio bg-vermiglio px-5 py-3 text-[0.9rem] font-bold text-white sm:justify-start sm:py-2.5"
              >
                <CalendarPlus size={15} />
                Segna in agenda
              </a>
              {/* `sm:contents`: sul telefono sono due mezze colonne, sul
                  monitor tornano in fila con le altre come se non ci fosse. */}
              <div className="grid grid-cols-2 gap-3 sm:contents">
                <InstagramPostButton
                  event={csvEventFromCalendar(event, resolvePoster(event, EMPTY_EXTRAS))}
                  variant="public"
                />
                {/* Chi ha l'iPhone o Outlook sul pulsante di Google non ci
                    clicca: il file lo aprono tutti, senza account. */}
                <button
                  type="button"
                  onClick={() => downloadIcs([{ ...event, title: displayTitle, description: descriptionText, location: displayLocation }], displayTitle, icsFileName(displayTitle))}
                  className="stamp-btn flex items-center justify-center gap-2 bg-paper-hi px-5 py-3 text-[0.9rem] font-bold text-ink sm:justify-start sm:py-2.5"
                >
                  <CalendarArrowDown size={15} />
                  Scarica .ics
                </button>
                <button
                  type="button"
                  onClick={share}
                  className="stamp-btn flex items-center justify-center gap-2 bg-paper-hi px-5 py-3 text-[0.9rem] font-bold text-ink sm:justify-start sm:py-2.5"
                >
                  {shared ? <Check size={15} className="text-oliva" /> : <Share2 size={15} />}
                  {shared ? 'Copiato' : 'Mandala a qualcuno'}
                </button>
              </div>
              {androidApp && start.getTime() > Date.now() && (
                <button
                  type="button"
                  onClick={() => {
                    if (reminder) { androidApp.cancelReminder(event.id); setReminder(false) }
                    else { androidApp.scheduleReminder(event.id, displayTitle, displayLocation, start.getTime(), window.location.href); setReminder(true) }
                  }}
                  className="stamp-btn flex items-center justify-center gap-2 border-vermiglio bg-paper-hi px-5 py-3 text-[0.9rem] font-bold text-vermiglio sm:justify-start sm:py-2.5"
                >
                  {reminder ? <BellRing size={15} /> : <Bell size={15} />}
                  {reminder ? 'Avvisi attivi: giorno, 30 e 15 min prima' : 'Avvisami: giorno, 30 e 15 min prima'}
                </button>
              )}
              <a
                href={event.htmlLink}
                target="_blank"
                rel="noreferrer"
                className="stamp-btn flex items-center justify-center gap-2 bg-paper-hi px-5 py-3 text-[0.9rem] font-bold text-ink sm:justify-start sm:py-2.5"
              >
                <ExternalLink size={15} />
                Su Google
              </a>
            </div>

            {/* Sfogliare il cartellone senza uscire dalla scheda: barra
                sempre in vista in fondo (prima stava a fine scheda e non
                si vedeva), più swipe laterale e frecce tastiera. */}
            {position && position.total > 1 && (
              <div className="sticky bottom-0 z-20 mt-1 flex items-stretch overflow-hidden border-2 border-ink bg-paper shadow-[0_-4px_14px_rgba(27,35,64,0.25)]">
                <button
                  type="button"
                  onClick={() => onPrev?.()}
                  disabled={!onPrev}
                  aria-label="Festa precedente dell'elenco"
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 py-3.5 text-[0.9rem] font-extrabold text-ink transition hover:bg-limone/50 active:bg-limone disabled:text-ink-faint disabled:hover:bg-transparent"
                >
                  <ArrowLeft size={14} />
                  Prima
                </button>
                <span className="flex shrink-0 items-center border-x border-ink/10 px-3 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-ink-soft">
                  {position.index + 1} di {position.total} · scorri
                </span>
                <button
                  type="button"
                  onClick={() => onNext?.()}
                  disabled={!onNext}
                  aria-label="Festa successiva dell'elenco"
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 py-3.5 text-[0.9rem] font-extrabold text-ink transition hover:bg-limone/50 active:bg-limone disabled:text-ink-faint disabled:hover:bg-transparent"
                >
                  Dopo
                  <ArrowRight size={14} />
                </button>
              </div>
            )}

            {/* Uscita anche in fondo: chi ha letto tutta la scheda non deve
                risalire in cima per chiuderla. */}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-vermiglio px-5 py-3 text-[0.95rem] font-extrabold text-white shadow-md transition hover:bg-ink"
            >
              <X size={19} strokeWidth={2.75} />
              Chiudi la scheda
            </button>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------- lightbox -- */}
      {zoomed && current && (
        <div
          className="festa-backdrop fixed inset-0 z-[60] flex touch-none items-center justify-center overscroll-contain bg-[#160f08]/97 px-3 pt-[max(4.2rem,env(safe-area-inset-top))] pb-[max(5.2rem,env(safe-area-inset-bottom))] sm:px-10"
          onClick={() => { if (zoomScale === 1) closeZoom() }}
        >
          <span className="festa-lights absolute inset-x-0 top-0" aria-hidden />
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); closeZoom() }}
            className="absolute right-4 top-[max(1.1rem,env(safe-area-inset-top))] z-20 flex min-h-12 items-center gap-1.5 rounded-full bg-vermiglio px-5 py-2.5 text-[0.95rem] font-extrabold text-white shadow-[0_10px_24px_rgba(217,58,43,.45)] transition hover:bg-paper-hi hover:text-ink active:scale-95"
            aria-label="Chiudi ingrandimento"
          >
            <X size={22} strokeWidth={2.75} /> Chiudi
          </button>
          <span className="absolute left-4 top-[max(1.35rem,env(safe-area-inset-top))] z-20 rounded-full bg-paper-hi/12 px-3 py-1.5 text-[0.8rem] font-extrabold text-paper-hi backdrop-blur">
            {Math.round(zoomScale * 100)}%
          </span>

          {images.length > 1 && zoomScale === 1 && (
            <>
              <button onClick={(e) => { e.stopPropagation(); step(-1) }} className="tap absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-paper-hi p-3 text-ink shadow-lg transition hover:bg-limone active:scale-90 sm:left-6" aria-label="Foto precedente"><ChevronLeft size={24} /></button>
              <button onClick={(e) => { e.stopPropagation(); step(1) }} className="tap absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-paper-hi p-3 text-ink shadow-lg transition hover:bg-limone active:scale-90 sm:right-6" aria-label="Foto successiva"><ChevronRight size={24} /></button>
            </>
          )}

          <figure
            className="festa-zoom flex max-h-full min-h-0 max-w-full flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={onZoomPointerDown}
            onPointerMove={onZoomPointerMove}
            onPointerUp={onZoomPointerUp}
            onPointerCancel={onZoomPointerUp}
            onDoubleClick={() => applyZoom(zoomScale > 1 ? 1 : 2.2)}
            onWheel={(e) => applyZoom(zoomScale * (e.deltaY < 0 ? 1.12 : 0.89))}
            style={{ cursor: zoomScale > 1 ? 'grab' : 'zoom-in' }}
          >
            <img referrerPolicy="no-referrer"
              src={current}
              alt={`Locandina di ${displayTitle}`}
              draggable={false}
              className="poster-pin min-h-0 max-h-[calc(100dvh-12rem)] w-auto max-w-full object-contain shadow-[0_34px_70px_-18px_rgba(0,0,0,.85)] sm:max-h-[calc(100vh-12rem)]"
              style={{ transform: `translate(${zoomPan.x}px, ${zoomPan.y}px) scale(${zoomScale})`, transition: pointers.current.size ? 'none' : 'transform 260ms cubic-bezier(.22,1,.36,1)' }}
            />
            <figcaption className="pointer-events-none max-w-[92vw] text-center text-[0.85rem] font-semibold text-paper-hi/90">
              <span className="block truncate">{displayTitle}{images.length > 1 && ` · ${safeIndex + 1} di ${images.length}`}</span>
              <span className="text-paper-hi/60">Doppio tocco o pizzica per zoomare · trascina per guardare · scorri giù per chiudere</span>
            </figcaption>
          </figure>

          <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full bg-paper-hi p-1.5 shadow-[0_14px_34px_rgba(0,0,0,.5)]" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => applyZoom(zoomScale / 1.4)} disabled={zoomScale <= 1} className="flex h-11 w-11 items-center justify-center rounded-full text-ink transition hover:bg-paper-2 active:scale-90 disabled:opacity-35" aria-label="Riduci zoom"><ZoomOut size={20} /></button>
            <button type="button" onClick={() => applyZoom(1)} className="flex h-11 items-center gap-1.5 rounded-full px-3 text-[0.82rem] font-extrabold text-ink transition hover:bg-paper-2 active:scale-95" aria-label="Zoom intero"><RotateCcw size={16} /> Intera</button>
            <button type="button" onClick={() => applyZoom(zoomScale * 1.4)} disabled={zoomScale >= 4} className="flex h-11 w-11 items-center justify-center rounded-full bg-vermiglio text-white transition hover:bg-ink active:scale-90 disabled:opacity-35" aria-label="Aumenta zoom"><ZoomIn size={20} /></button>
          </div>
        </div>
      )}
    </>
  )
}
