import { useEffect, useState } from 'react'

interface PosterImgProps {
  src: string
  /** Seconda fonte (calendario se la prima è Firestore, o viceversa):
      se la prima immagine non si carica — 404, hotlink bloccato, rete —
      si prova questa invece di lasciare un riquadro vuoto. */
  fallback?: string | null
  alt: string
  className?: string
  loading?: 'lazy' | 'eager'
}

/** Locandina con rete di sicurezza: mai un'immagine rotta in cartellone. */
export function PosterImg({ src, fallback, alt, className, loading = 'lazy' }: PosterImgProps) {
  const [current, setCurrent] = useState(src)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setCurrent(src)
    setFailed(false)
  }, [src])

  if (failed) {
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
        if (fallback && current !== fallback) setCurrent(fallback)
        else setFailed(true)
      }}
    />
  )
}
