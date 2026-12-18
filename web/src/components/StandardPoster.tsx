import { BrandMark, Wordmark } from './BrandMark'
import { placeOf } from '../lib/places'

interface StandardPosterProps {
  title: string
  dateLabel?: string | null
  location?: string | null
  compact?: boolean
  className?: string
}

function TileStrip({ thin = false }: { thin?: boolean }) {
  return (
    <span className={`flex w-full shrink-0 overflow-hidden ${thin ? 'h-[3px]' : 'h-1.5'}`} aria-hidden>
      <span className="h-full flex-1 bg-vermiglio" />
      <span className="h-full flex-1 bg-ink" />
      <span className="h-full flex-1 bg-limone" />
    </span>
  )
}

/** Locandina standard YammIT! per gli eventi senza immagine: marchio Banditore,
 *  yammit.app, titolo, data e paese — allineata alle app Android 1.2.0 / Admin 1.1.0. */
export function StandardPoster({
  title,
  dateLabel,
  location,
  compact = false,
  className = '',
}: StandardPosterProps) {
  const place = location ? placeOf(location) || location.trim() : null

  if (compact) {
    return (
      <span
        className={`flex flex-col items-center justify-between overflow-hidden bg-paper text-center select-none ${className}`}
        aria-hidden
      >
        <TileStrip thin />
        <span className="flex flex-col items-center px-1 pt-1">
          <BrandMark className="h-4 w-auto sm:h-5" />
          <span className="mt-0.5 text-[0.44rem] leading-none font-black tracking-[0.02em] text-vermiglio sm:text-[0.52rem]">
            yammit.app
          </span>
        </span>
        <span
          className="my-auto line-clamp-3 px-1 font-display text-[0.55rem] leading-[1.12] font-black text-ink [overflow-wrap:anywhere] sm:px-1.5 sm:text-[0.68rem]"
          data-no-translate
        >
          {title}
        </span>
        <TileStrip thin />
      </span>
    )
  }

  return (
    <span
      className={`flex flex-col items-center overflow-hidden bg-paper p-2.5 text-center select-none sm:p-3.5 ${className}`}
    >
      <TileStrip />
      <span className="mt-2 flex items-center justify-center gap-1.5">
        <BrandMark className="h-6 w-auto sm:h-7" />
        <Wordmark className="text-[1.05rem] leading-none font-black sm:text-[1.2rem]" />
      </span>
      <span className="mt-0.5 text-[0.6rem] leading-none font-black tracking-[0.04em] text-vermiglio sm:text-[0.66rem]">
        yammit.app
      </span>
      <span className="my-2 h-px w-full shrink-0 bg-ink/25" aria-hidden />
      <span
        className="line-clamp-4 px-1 font-display text-[0.95rem] leading-[1.14] font-black text-ink [overflow-wrap:anywhere] sm:text-[1.12rem]"
        data-no-translate
      >
        {title}
      </span>
      <span className="mt-auto flex w-full flex-col items-center pt-2 pb-1.5">
        {dateLabel && (
          <span className="hand line-clamp-2 text-[1.08rem] leading-tight font-bold text-vermiglio sm:text-[1.2rem]">
            {dateLabel}
          </span>
        )}
        {place && (
          <span
            className="mt-0.5 line-clamp-1 max-w-full text-[0.64rem] font-extrabold tracking-[0.03em] text-ink-soft uppercase sm:text-[0.7rem]"
            data-no-translate
          >
            {place}
          </span>
        )}
      </span>
      <TileStrip />
    </span>
  )
}
