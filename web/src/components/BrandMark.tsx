/** Marchio YammIT! — il Banditore: megafono rosso da manifesto con Y nel cono.
 *  Sorgente vettoriale anche in public/brand/yammit-banditore.svg. */
export function BrandMark({ className = 'h-9 w-auto' }: { className?: string }) {
  return (
    <svg viewBox="0 0 132 112" className={className} role="img" aria-label="YammIT! — il Banditore">
      <path d="M34 66h12l5 24H38z" fill="#1B2340" />
      <path d="M20 46 76 22v66L20 64z" fill="#D93A2B" />
      <rect x="11" y="44" width="11" height="22" rx="3" fill="#1B2340" />
      <path d="M36 42l13 13 13-15M49 55v14" fill="none" stroke="#FFF3DC" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M88 36q11 19 0 38M101 26q18 29 0 58" fill="none" stroke="#1B2340" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
}

/** Wordmark coerente ovunque: Yamm in inchiostro notte, IT! in rosso manifesto. */
export function Wordmark({ className = '', light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={`font-display tracking-tight ${light ? 'text-paper-hi' : 'text-ink'} ${className}`}>
      Yamm<span className={light ? 'text-limone' : 'text-vermiglio'}>IT!</span>
    </span>
  )
}
