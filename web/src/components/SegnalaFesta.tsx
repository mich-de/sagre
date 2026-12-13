import { Link } from 'react-router-dom'
import { ArrowRight, Megaphone } from 'lucide-react'

/** Invito a chi organizza: la festa si affigge mandando la locandina a chi
 *  tiene il cartellone. Nessun recapito scritto qui: nel sito non ce n'è uno
 *  pubblicato, e inventarlo manderebbe la gente a bussare alla porta sbagliata.
 *  Il dettaglio di cosa serve sta nella pagina Cos'è. */
export function SegnalaFesta() {
  return (
    <section className="no-print mt-12 border-y-2 border-ink py-7">
      <div className="grid items-start gap-5 sm:grid-cols-[1fr_auto] sm:gap-8">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Megaphone size={13} />
            Per chi organizza
          </p>
          <h2 className="mt-2 font-display text-[1.9rem] leading-[1.05] font-black text-ink sm:text-4xl">
            Segnala una <span className="italic text-vermiglio">festa</span>
          </h2>
          <p className="mt-3 max-w-xl text-[0.95rem] leading-relaxed text-ink-soft">
            Organizzi una sagra, una festa patronale o un mercatino qui intorno? Falla affiggere
            sul cartellone: basta mandare la locandina a chi lo tiene, con date, piazza e paese
            scritti per esteso. Se c’è un programma sera per sera, manda anche quello — è la cosa
            che la gente guarda per decidere quale sera venire.
          </p>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-ink-soft">
            Non organizzi niente, ma hai visto una locandina appesa in giro o una storia
            Instagram di una festa che qui manca? Segnala anche quella: tante serate belle
            restano tra pochi solo perché nessuno le ha raccontate in tempo.
          </p>
          <p className="hand mt-3 text-[1.3rem] leading-tight text-ottanio">
            la locandina vera, mi raccomando — niente foto di repertorio
          </p>
        </div>
        <Link
          to="/cosa-e"
          className="stamp-btn tap tap-grow inline-flex shrink-0 items-center gap-2 bg-ink px-5 py-3 text-[0.9rem] font-bold text-paper-hi"
        >
          Cosa serve per affiggerla
          <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  )
}
