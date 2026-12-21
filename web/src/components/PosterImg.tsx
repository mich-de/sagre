import { useEffect, useState, type ReactNode } from 'react'
import { normalizePosterUrl } from '../lib/postersPure'

interface PosterImgProps {
  src: string
  /** Seconda fonte (calendario se la prima è Firestore, o viceversa):
      se la prima immagine non si carica — 404, hotlink bloccato, rete —
      si prova questa invece di lasciare un riquadro vuoto. */
  fallback?: string | null
  /** Contenuto sostitutivo (es. StandardPoster) se anche la riserva fallisce. */
  fallbackNode?: ReactNode
  alt: string
  className?: string
  loading?: 'lazy' | 'eager'
}

/** Locandina con rete di sicurezza: mai un'immagine rotta in cartellone. */
export function PosterImg({ src, fallback, fallbackNode, alt, className, loading = 'lazy' }: PosterImgProps) {
  const safeSrc = normalizePosterUrl(src)
  const safeFallback = normalizePosterUrl(fallback)
  const [current, setCurrent] = useState<string | null>(safeSrc ?? safeFallback)
  const [failed, setFailed] = useState(!safeSrc && !safeFallback)

  useEffect(() => {
    const next = safeSrc ?? safeFallback
    setCurrent(next)
    setFailed(!next)
  }, [safeSrc, safeFallback])

  if (failed || !current) {
    if (fallbackNode) return <>{fallbackNode}</>
    return (
      <span
        className={`flex items-center justify-center bg-paper-2 text-center text-[0.6rem] font-extrabold tracking-[0.12em] text-ink-soft uppercase ${className ?? ''}`}
        aria-hidden
      >
        Locandina
      </span>
    )
  }

  return (
    <img
      referrerPolicy="no-referrer"
      loading={loading}
      decoding="async"
      src={current}
      alt={alt}
      className={className}
      onError={() => {
        if (safeFallback && current !== safeFallback) setCurrent(safeFallback)
        else setFailed(true)
      }}
    />
  )
}
