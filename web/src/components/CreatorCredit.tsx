/* Credito del creatore, discreto in fondo alla pagina: Michele, 2026-12-13,
 * «un'idea di Michele De Angelis» con rimando al suo sito. Stessa riga in
 * home e nella pagina Cos'è, così non divergono. */
export function CreatorCredit({ className = '' }: { className?: string }) {
  return (
    <p className={`text-[0.85rem] text-ink-soft ${className}`}>
      <span className="hand text-[1.15rem] text-ottanio">un’idea di</span>{' '}
      <a
        href="https://mdeangelis.me"
        target="_blank"
        rel="noreferrer"
        className="font-bold text-ink underline decoration-ottanio/50 decoration-2 underline-offset-4 transition-colors hover:text-vermiglio hover:decoration-vermiglio/60"
      >
        Michele De Angelis
      </a>{' '}
      ·{' '}
      <a
        href="https://mdeangelis.me"
        target="_blank"
        rel="noreferrer"
        className="font-semibold text-ink-soft transition-colors hover:text-vermiglio"
      >
        mdeangelis.me
      </a>
    </p>
  )
}
