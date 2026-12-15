import { CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

/** 404 dentro l'app (HashRouter): indirizzi con cancelletto sconosciuto ed
 *  eventi con id non presente nel cartellone. La pagina 404 statica per i
 *  percorsi senza cancelletto è generata in scripts/not-found.mjs. */
export function NotFound({ kind = 'page' }: { kind?: 'page' | 'event' }) {
  const isEvent = kind === 'event'
  return (
    <main className="page-x mx-auto flex min-h-[58vh] max-w-2xl flex-col items-center justify-center py-12 text-center sm:py-20">
      <p className="eyebrow">Errore 404</p>
      <p
        aria-hidden="true"
        className="mt-3 font-display text-7xl leading-none font-black text-vermiglio [text-shadow:3px_3px_0_#1b2340] sm:text-8xl"
      >
        404
      </p>
      <h1 className="mt-4 font-display text-3xl leading-tight font-black text-ink sm:text-4xl">
        {isEvent ? 'Evento non trovato' : 'Questa pagina non è nel cartellone'}
      </h1>
      <p className="mt-3 max-w-md text-[0.98rem] leading-relaxed font-medium text-ink-soft">
        {isEvent
          ? 'Questo evento non è nel cartellone oppure il link non è corretto.'
          : 'Il link può essere vecchio o l’indirizzo sbagliato. Torna al cartellone: gli eventi di oggi e del weekend sono lì.'}
      </p>
      <div className="mt-6 flex w-full max-w-sm flex-col gap-2.5 sm:flex-row sm:justify-center">
        <Link
          to="/"
          className="stamp-btn flex min-h-12 items-center justify-center gap-2 bg-vermiglio px-5 py-3 text-[0.95rem] font-extrabold text-white"
        >
          <CalendarDays size={18} aria-hidden />
          Torna al cartellone
        </Link>
        <Link
          to="/paesi"
          className="stamp-btn flex min-h-12 items-center justify-center gap-2 bg-paper-hi px-5 py-3 text-[0.95rem] font-extrabold text-ink"
        >
          <MapPin size={18} aria-hidden />
          Cerca per paese
        </Link>
      </div>
    </main>
  )
}
