import type { Lang } from '../lib/i18n'

/** Bandierine disegnate in SVG: stesse forme su ogni sistema, anche dove
 *  le emoji-bandiera non vengono rese (Windows). */
export function FlagIcon({ lang, className = '' }: { lang: Lang; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 overflow-hidden rounded-[2px] border border-ink/30 bg-white align-middle ${className}`}
    >
      <svg viewBox="0 0 24 16" className="block h-full w-full" focusable="false" aria-hidden="true">
        {lang === 'it' && (
          <>
            <rect width="8" height="16" fill="#009246" />
            <rect x="8" width="8" height="16" fill="#ffffff" />
            <rect x="16" width="8" height="16" fill="#ce2b37" />
          </>
        )}
        {lang === 'en' && (
          <>
            <rect width="24" height="16" fill="#012169" />
            <path d="M0 0 24 16M24 0 0 16" stroke="#ffffff" strokeWidth="3.4" />
            <path d="M0 0 24 16M24 0 0 16" stroke="#c8102e" strokeWidth="1.5" />
            <path d="M12 0v16M0 8h24" stroke="#ffffff" strokeWidth="5.6" />
            <path d="M12 0v16M0 8h24" stroke="#c8102e" strokeWidth="3" />
          </>
        )}
        {lang === 'es' && (
          <>
            <rect width="24" height="16" fill="#aa151b" />
            <rect y="4" width="24" height="8" fill="#f1bf00" />
            <rect x="4" y="5.5" width="3.4" height="5" rx="0.7" fill="#aa151b" />
            <rect x="5.2" y="6.6" width="1.4" height="2.8" fill="#f1bf00" />
          </>
        )}
        {lang === 'pt' && (
          <>
            <rect width="9" height="16" fill="#046a38" />
            <rect x="9" width="15" height="16" fill="#da291c" />
            <circle cx="9" cy="8" r="3.2" fill="#ffe900" />
            <circle cx="9" cy="8" r="2.2" fill="#ffffff" />
            <circle cx="9" cy="8" r="1.3" fill="#002f6c" />
          </>
        )}
      </svg>
    </span>
  )
}
