// Anteprima, didascalia e pubblicazione del post Instagram @yammit.app.
// Il pulsante compare solo con sessione admin attiva; il modale è condiviso
// tra ufficio CSV e pagine pubbliche (aggiornamenti, locandine, scheda evento).

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, ChevronLeft, ChevronRight, ExternalLink, FileImage, Images, Pencil, RefreshCw, Send } from 'lucide-react'
import {
  adminApi,
  type InstagramPreviewResponse,
  type InstagramPublishResponse,
  type InstagramStatus,
} from '../lib/adminApi'
import type { CsvEvent } from '../lib/eventsCsv'
import { eventCanonicalUrl } from '../lib/eventUrl'
import { buildInstagramCaption, buildInstagramSeriesCaption, INSTAGRAM_CAPTION_MAX } from '../lib/instagramCaption'
import { posterUrl } from '../lib/dataSource'
import { formatEventWhenIt } from '../lib/romeTime'
import { useAdminSession } from '../hooks/useAdminSession'
import { btnGhost, btnPrimary, Field, inputCls, Modal, Notice } from './AdminUi'

interface InstagramPostButtonProps {
  event: CsvEvent
  /** 'compact' per gli elenchi pubblici, 'public' per la riga azioni della scheda. */
  variant?: 'compact' | 'public' | 'admin'
  onEditEvent?: () => void
}

/** Pulsante riservato all'admin: senza sessione valida non renderizza nulla. */
export function InstagramPostButton({ event, variant = 'compact', onEditEvent }: InstagramPostButtonProps) {
  const isAdmin = useAdminSession()
  const [open, setOpen] = useState(false)
  if (!isAdmin) return null
  const hasPoster = Boolean(event.locandina)
  const cls =
    variant === 'compact'
      ? 'tap inline-flex min-h-9 items-center justify-center gap-1.5 border border-ink/40 bg-paper-hi px-2.5 py-1.5 text-[0.66rem] font-bold tracking-[0.04em] uppercase text-ink transition hover:bg-limone/40 disabled:cursor-not-allowed disabled:opacity-50'
      : variant === 'public'
        ? 'stamp-btn col-span-2 flex items-center justify-center gap-2 bg-paper-hi px-5 py-3 text-[0.9rem] font-bold text-ink sm:col-span-1 sm:justify-start sm:py-2.5'
        : btnGhost
  const iconSize = variant === 'compact' ? 13 : 15
  return (
    <>
      <button
        type="button"
        disabled={!hasPoster}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(true)
        }}
        className={cls}
        aria-label={`Crea post Instagram su @yammit.app per ${event.titolo || 'evento'}`}
        title={
          hasPoster
            ? 'Apri anteprima e didascalia del post Instagram'
            : 'Carica prima una locandina per questo evento'
        }
      >
        <Camera size={iconSize} aria-hidden />
        Post Instagram
      </button>
      {open && (
        <InstagramPostModal
          event={event}
          onClose={() => setOpen(false)}
          onEditEvent={
            onEditEvent
              ? () => {
                  setOpen(false)
                  onEditEvent()
                }
              : undefined
          }
        />
      )}
    </>
  )
}

export function InstagramPostModal({
  event,
  onClose,
  onEditEvent,
}: {
  event: CsvEvent
  onClose: () => void
  onEditEvent?: () => void
}) {
  const [caption, setCaption] = useState(() => buildInstagramCaption(event))
  const [status, setStatus] = useState<InstagramStatus | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [preview, setPreview] = useState<InstagramPreviewResponse | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [forceRepublish, setForceRepublish] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<InstagramPublishResponse | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const posterCount = 1 + (event.locandine_extra || '').split('|').filter(Boolean).length
  const [mode, setMode] = useState<'card' | 'carousel' | 'story'>(posterCount > 1 ? 'carousel' : 'card')
  const [posterOrder, setPosterOrder] = useState<number[]>(() => Array.from({ length: posterCount }, (_, i) => i))
  const [slide, setSlide] = useState(0)
  const captionEdited = useRef(false)
  const touchX = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    adminApi<InstagramStatus>('instagram-status')
      .then((next) => {
        if (!cancelled) setStatus(next)
      })
      .catch((err) => {
        if (!cancelled) {
          setStatusError(err instanceof Error ? err.message : 'Stato Instagram non disponibile.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setPreview(null)
    setPreviewError(null)
    setPreviewLoading(true)
    setImgFailed(false)
    adminApi<InstagramPreviewResponse>('instagram-preview', { id: event.id, inizio: event.inizio, mode, posterOrder })
      .then((next) => {
        if (!cancelled) {
          setPreview(next)
          setPreviewLoading(false)
          if (!captionEdited.current && next.series && next.series.length > 1) {
            setCaption(buildInstagramSeriesCaption(next.series))
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewError(err instanceof Error ? err.message : 'Anteprima non disponibile.')
          setPreviewLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [event.id, event.inizio, mode, posterOrder])

  const previewImages = preview?.images?.length ? preview.images : preview?.dataUrl ? [{ dataUrl: preview.dataUrl, width: preview.width, height: preview.height }] : []
  const safeSlide = Math.min(slide, Math.max(0, previewImages.length - 1))
  const previewSrc = previewImages[safeSlide]?.dataUrl || (previewError ? (event.locandina ? posterUrl(event.locandina) : '') : '')
  const seriesCount = preview?.series?.length || 1
  const existingPostUrl = preview?.existingPostUrl || ''
  const checkedProfile = Boolean(preview?.checkedInstagramProfile)
  const checkedPostsCount = Number(preview?.checkedPostsCount || 0)
  const hasPoster = Boolean(event.locandina)
  const configured = Boolean(status?.configured)
  const allDay = event.tutto_giorno === 'si' || (Boolean(event.inizio) && !event.inizio.includes('T'))
  const whenLabel = formatEventWhenIt(event.inizio, event.fine || '', allDay)
  const canPublish =
    hasPoster &&
    configured &&
    (mode === 'story' || !existingPostUrl || forceRepublish) &&
    (mode === 'story' || caption.trim().length > 0) &&
    caption.length <= INSTAGRAM_CAPTION_MAX &&
    !publishing &&
    !result

  function moveSlide(delta: number) {
    if (previewImages.length < 2) return
    setSlide((current) => (current + delta + previewImages.length) % previewImages.length)
    setImgFailed(false)
  }

  function movePoster(delta: number) {
    const from = safeSlide
    const to = from + delta
    if (to < 0 || to >= posterOrder.length) return
    const next = [...posterOrder]
    ;[next[from], next[to]] = [next[to], next[from]]
    setPosterOrder(next)
    setSlide(to)
    setConfirming(false)
  }

  async function publish() {
    if (!canPublish) return
    setPublishing(true)
    setError(null)
    try {
      const res = await adminApi<InstagramPublishResponse>('instagram-publish', {
        id: event.id,
        inizio: event.inizio,
        caption,
        mode,
        posterOrder,
        confirmed: true,
        ...(forceRepublish ? { forceRepublish: true } : {}),
      })
      setResult(res)
      setConfirming(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pubblicazione Instagram non riuscita.')
      setConfirming(false)
    } finally {
      setPublishing(false)
    }
  }

  return (
    <Modal title="Crea post Instagram su @yammit.app" onClose={() => !publishing && onClose()} wide>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[240px_minmax(0,1fr)]">
          <div>
            <div
              className="relative mx-auto aspect-[4/5] w-full max-w-[240px] touch-pan-y overflow-hidden border-2 border-ink bg-paper"
              onTouchStart={(e) => {
                touchX.current = e.touches[0]?.clientX ?? null
              }}
              onTouchEnd={(e) => {
                const start = touchX.current
                const end = e.changedTouches[0]?.clientX
                touchX.current = null
                if (start == null || end == null || Math.abs(end - start) < 36) return
                moveSlide(end < start ? 1 : -1)
              }}
            >
              {previewSrc && !imgFailed ? (
                <img
                  src={previewSrc}
                  alt={`Anteprima ${mode === 'carousel' ? `locandina ${safeSlide + 1} di ${previewImages.length}` : 'card'} Instagram di ${event.titolo || 'evento'}`}
                  className="h-full w-full object-contain"
                  onError={() => setImgFailed(true)}
                />
              ) : previewLoading ? (
                <span className="flex h-full flex-col items-center justify-center gap-2 text-center text-[0.72rem] font-semibold text-ink-soft">
                  <RefreshCw size={22} className="animate-spin" aria-hidden />
                  Genero anteprima…
                </span>
              ) : (
                <span className="flex h-full items-center justify-center text-ink-faint">
                  <FileImage size={30} aria-hidden />
                </span>
              )}
            </div>
            {mode === 'carousel' && previewImages.length > 1 && (
              <div className="mx-auto mt-2 flex max-w-[240px] items-center justify-between gap-2">
                <button type="button" onClick={() => moveSlide(-1)} className="tap border border-ink/40 bg-paper-hi p-1.5" aria-label="Locandina precedente">
                  <ChevronLeft size={16} aria-hidden />
                </button>
                <span className="text-[0.72rem] font-bold text-ink-soft">
                  {safeSlide + 1} di {previewImages.length} · scorri
                </span>
                <button type="button" onClick={() => moveSlide(1)} className="tap border border-ink/40 bg-paper-hi p-1.5" aria-label="Locandina successiva">
                  <ChevronRight size={16} aria-hidden />
                </button>
              </div>
            )}
            {mode === 'carousel' && posterCount > 1 && (
              <div className="mx-auto mt-2 flex max-w-[240px] justify-center gap-2">
                <button type="button" disabled={safeSlide === 0 || publishing} onClick={() => movePoster(-1)} className="tap border border-ink/40 bg-paper-hi px-2 py-1 text-[0.68rem] font-bold disabled:opacity-40">
                  ← Sposta
                </button>
                <button type="button" disabled={safeSlide >= posterCount - 1 || publishing} onClick={() => movePoster(1)} className="tap border border-ink/40 bg-paper-hi px-2 py-1 text-[0.68rem] font-bold disabled:opacity-40">
                  Sposta →
                </button>
              </div>
            )}
            <p className="mt-2 text-center text-[0.72rem] leading-snug text-ink-soft">
              {previewLoading
                ? 'Anteprima post 1080×1350…'
                : mode === 'carousel'
                  ? `Carosello con ${posterCount} card 1080×1350 in formato Banditore, con indirizzo e fonte Instagram.`
                  : 'Anteprima post 1080×1350 in formato Banditore, con indirizzo e fonte Instagram.'}
            </p>
          </div>

          <div className="min-w-0 space-y-3">
            <div>
              <p className="eyebrow">Evento</p>
              <p className="mt-1 font-display text-xl leading-tight font-black text-ink">
                {event.titolo || '(senza titolo)'}
              </p>
              <p className="mt-1 text-[0.8rem] font-semibold text-ink-soft">
                {whenLabel}
                {event.luogo ? ` · ${event.luogo}` : ''}
              </p>
              <p className="mt-1 break-all text-[0.74rem] text-ink-faint">
                {eventCanonicalUrl({ id: event.id, title: event.titolo, location: event.luogo })}
              </p>
              <div className="mt-2">
                {onEditEvent ? (
                  <button type="button" onClick={onEditEvent} className={btnGhost}>
                    <Pencil size={13} aria-hidden />
                    Modifica titolo e tutto il post
                  </button>
                ) : (
                  <Link
                    to={`/admin/csv?evento=${encodeURIComponent(event.id)}`}
                    onClick={onClose}
                    className={btnGhost}
                  >
                    <Pencil size={13} aria-hidden />
                    Modifica titolo e tutto il post
                  </Link>
                )}
              </div>
            </div>
            {true && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Formato post Instagram">
                {posterCount > 1 && <button
                  type="button"
                  disabled={publishing || Boolean(result)}
                  onClick={() => {
                    setMode('carousel')
                    setSlide(0)
                    setConfirming(false)
                  }}
                  className={`tap inline-flex items-center gap-1.5 border px-3 py-2 text-[0.78rem] font-bold ${mode === 'carousel' ? 'border-ink bg-limone text-ink' : 'border-ink/40 bg-paper-hi text-ink'}`}
                >
                  <Images size={15} aria-hidden /> Carosello locandine ({posterCount})
                </button>}
                <button
                  type="button"
                  disabled={publishing || Boolean(result)}
                  onClick={() => {
                    setMode('card')
                    setSlide(0)
                    setConfirming(false)
                  }}
                  className={`tap inline-flex items-center gap-1.5 border px-3 py-2 text-[0.78rem] font-bold ${mode === 'card' ? 'border-ink bg-limone text-ink' : 'border-ink/40 bg-paper-hi text-ink'}`}
                >
                  <Camera size={15} aria-hidden /> Card singola
                </button>
                <button type="button" disabled={publishing || Boolean(result)} onClick={() => { setMode('story'); setSlide(0); setConfirming(false) }} className={`tap inline-flex items-center gap-1.5 border px-3 py-2 text-[0.78rem] font-bold ${mode === 'story' ? 'border-ink bg-limone text-ink' : 'border-ink/40 bg-paper-hi text-ink'}`}>
                  <Camera size={15} aria-hidden /> Storia 9:16
                </button>
              </div>
            )}
            {seriesCount > 1 && (
              <Notice kind="ok">
                Serie di {seriesCount} date con le stesse locandine: didascalia unica con tutto il programma.
              </Notice>
            )}
            {checkedProfile && !existingPostUrl && (
              <Notice kind="ok">
                Controllato il profilo <strong>@yammit.app</strong> ({checkedPostsCount} post): nessun doppione trovato.
              </Notice>
            )}
            {existingPostUrl && (
              <Notice kind="warn">
                <p>
                  Post già presente sul tuo Instagram <strong>@yammit.app</strong>:{' '}
                  <a href={existingPostUrl} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-2">
                    apri su Instagram
                  </a>
                  .
                </p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-[0.78rem] font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={forceRepublish}
                    disabled={publishing || Boolean(result)}
                    onChange={(e) => {
                      setForceRepublish(e.target.checked)
                      setConfirming(false)
                    }}
                    className="h-4 w-4 accent-vermiglio"
                  />
                  Pubblica comunque (ignora avviso doppione)
                </label>
              </Notice>
            )}
            <Field
              label="Didascalia"
              hint={`${caption.length}/${INSTAGRAM_CAPTION_MAX} caratteri · modificabile prima di pubblicare`}
            >
              <textarea
                rows={9}
                value={caption}
                maxLength={INSTAGRAM_CAPTION_MAX}
                disabled={publishing || Boolean(result)}
                onChange={(e) => {
                  captionEdited.current = true
                  setCaption(e.target.value)
                  if (confirming) setConfirming(false)
                }}
                className={`${inputCls} resize-y leading-relaxed`}
              />
            </Field>
          </div>
        </div>

        {!hasPoster && (
          <Notice kind="warn">
            Questo evento non ha una locandina: aggiungine una dall&apos;editor evento prima di creare il post.
          </Notice>
        )}
        {statusError && <Notice kind="error">{statusError}</Notice>}
        {previewError && (
          <Notice kind="warn">
            Anteprima in formato Banditore non disponibile: {previewError}
          </Notice>
        )}
        {preview && !preview.address && (
          <Notice kind="warn">
            Indirizzo della location mancante nella scheda: aggiungi il luogo nell&apos;editor evento per averlo nel post.
          </Notice>
        )}
        {preview && !preview.source && (
          <Notice kind="warn">
            Profilo Instagram della fonte mancante: aggiungi nella descrizione la riga{' '}
            <code className="font-semibold">Fonte: Instagram @profilo</code> per citarlo nel post.
          </Notice>
        )}
        {!status && !statusError && (
          <p className="text-[0.78rem] text-ink-soft">Controllo configurazione Instagram…</p>
        )}
        {status && !status.configured && (
          <Notice kind="warn">
            Instagram non è configurato sul server: manca {(status.missing || []).join(', ')}. Aggiungi queste variabili
            nelle Environment Variables di Vercel (solo server) e ricarica l&apos;ufficio.
          </Notice>
        )}
        {status?.configured && !result && (
          <p className="text-[0.78rem] leading-snug text-ink-soft">
            Account collegato: <strong className="text-ink">{status.account}</strong>. Il post parte solo dopo la
            conferma esplicita.
          </p>
        )}
        {result && (
          <Notice kind="ok">
            <p className="font-semibold">Post pubblicato su {result.account || '@yammit.app'}.</p>
            <p className="mt-1 text-[0.8rem] text-ink-soft">
              ID media: <code>{result.mediaId}</code>
            </p>
            {result.recordWarning && <p className="mt-1 text-[0.8rem] text-ink-soft">{result.recordWarning}</p>}
            {result.permalink && (
              <a
                href={result.permalink}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 font-bold text-vermiglio underline underline-offset-2"
              >
                Apri il post su Instagram
                <ExternalLink size={12} aria-hidden />
              </a>
            )}
          </Notice>
        )}
        {confirming && !result && (
          <Notice kind="warn">
            <p className="font-semibold">Confermi la pubblicazione su @yammit.app?</p>
            <p className="mt-1 text-[0.8rem] leading-snug text-ink-soft">
              Il post diventa subito visibile a tutti. Controlla ancora immagine e didascalia.
            </p>
          </Notice>
        )}
        {error && <Notice kind="error">{error}</Notice>}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {result ? (
            <button type="button" onClick={onClose} className={btnPrimary}>
              Chiudi
            </button>
          ) : confirming ? (
            <>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={publishing}
                className={btnGhost}
              >
                Torna all&apos;anteprima
              </button>
              <button type="button" onClick={() => void publish()} disabled={!canPublish} className={btnPrimary}>
                <Send size={15} aria-hidden />
                {publishing ? 'Pubblico…' : 'Conferma e pubblica'}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onClose} disabled={publishing} className={btnGhost}>
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setConfirming(true)
                }}
                disabled={!canPublish}
                className={btnPrimary}
              >
                <Camera size={15} aria-hidden />
                Pubblica su @yammit.app
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
