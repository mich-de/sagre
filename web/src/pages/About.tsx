import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarArrowDown,
  CalendarCheck,
  CloudSun,
  Database,
  Images,
  LayoutGrid,
  Link2,
  List,
  ListChecks,
  Map,
  Megaphone,
  Printer,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react'
import { CATEGORIES } from '../lib/categorize'
import { subscriptionUrl, webcalUrl } from '../lib/ics'
import { SITE_PAYOFF, SITE_SPIRIT } from '../lib/site'
import { CreatorCredit } from '../components/CreatorCredit'
import { SocialLinks } from '../components/SocialLinks'
import { BrandMark, Wordmark } from '../components/BrandMark'

/** La pagina che spiega il sito: cos'è, come si usa, come far mettere la
 *  propria festa e da dove arrivano i dati.
 *
 *  Non ha bottoni suoi tranne l'abbonamento, che è un collegamento e basta:
 *  stampa e .ics vivono in fondo al cartellone, dove c'è da sapere *cosa* si
 *  sta portando via. Qui si dice che esistono e a cosa servono. */
export function About() {
  const feed = subscriptionUrl()
  const webcal = webcalUrl()

  return (
    <main className="page-x mx-auto max-w-3xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* ------------------------------------------------------ manifesto -- */}
      <section className="relative animate-ink-rise pt-8 pb-6 sm:pt-12">

        <p className="eyebrow">Lo spirito · Edizione locale</p>

        <BrandMark className="mt-2 h-16 w-auto sm:h-20" />
        <h1 className="mt-3 font-display text-[2.6rem] leading-[1.05] tracking-tight text-ink sm:text-[3.8rem]">
          Cos’è
          <br />
          <Wordmark />
        </h1>

        <p className="mt-5 max-w-xl font-display text-[1.35rem] leading-snug font-extrabold text-ink">
          {SITE_PAYOFF}
        </p>

        <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">{SITE_SPIRIT}</p>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
          Un’idea di Michele De Angelis.
        </p>

        <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
          È un foglio appeso al muro, ma che si aggiorna da solo: sagre, feste patronali,
          presepi viventi, tombolate, mercatini e concerti in piazza dei paesi qui intorno —
          quando sono, dove sono e cosa c’è da mangiare. Niente iscrizione, niente applicazione
          da installare, niente pubblicità.
        </p>

        <p className="hand mt-4 text-[1.4rem] leading-tight text-ottanio">
          non serve conoscere qualcuno del paese: basta aprire questa pagina
        </p>

        <Link
          to="/"
          className="stamp-btn tap tap-grow mt-6 inline-flex items-center gap-2 border-vermiglio bg-vermiglio px-5 py-3 text-[0.9rem] font-bold text-white"
        >
          Vai al cartellone
          <ArrowRight size={14} />
        </Link>
      </section>

      {/* ------------------------------------------------------ spirito -- */}
      <Block eyebrow="Perché esiste" title="Le feste ci sono, vanno solo fatte trovare">
        <p>
          Qui intorno si fa festa tutto l’anno, ma spesso lo sa solo chi abita in quel paese:
          la locandina resta attaccata al bar, l’annuncio gira in una storia che dopo un giorno
          sparisce, il resto è passaparola. Risultato: serate bellissime con poca gente, e
          ragazzi a due paesi di distanza che il lunedì dicono «ma perché non me l’hai detto?».
        </p>
        <p>
          Questo portale è un aggregatore fatto a mano: raccoglie le locandine dai social, dai
          comuni, dalle pro loco e dai locali, e le mette tutte in fila, con data, luogo,
          programma e profili di chi organizza. Così una festa piccola ha la stessa vetrina di
          una grande — e chi vuole uscire stasera non deve già sapere dove guardare.
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <Card icon={<Sparkles size={15} />} title="Non solo le grandi">
            La sagra di frazione, la tombolata al circolo, il presepe vivente in collina: se è
            bello da frequentare, qui ci sta. La pubblicità non è un requisito.
          </Card>
          <Card icon={<Users size={15} />} title="Per chi ha vent’anni">
            E per chi non li ha più. Filtri per paese e per serata, scheda da mandare in chat,
            agenda del telefono: si decide in un minuto, come si fa con tutto il resto.
          </Card>
          <Card icon={<Share2 size={15} />} title="Dai social alla piazza">
            Le storie scadono, il cartellone resta. Vedi una locandina in giro? Segnalala. Vai a
            una festa? Mandane la scheda a chi vuoi portare, e tagga chi organizza.
          </Card>
        </div>
      </Block>

      {/* ------------------------------------------------- a cosa serve -- */}
      <Block eyebrow="A cosa serve" title="Sapere cosa si fa stasera">
        <p>
          La domanda vera è quasi sempre una sola: <em>questo fine settimana dove si mangia?</em> Il
          cartellone risponde a quella. In cima trovi cosa c’è oggi, cosa c’è domani e cosa c’è da
          venerdì a domenica, senza toccare un filtro. Sotto c’è tutto il resto.
        </p>
        <p>
          Ogni appuntamento ha un colore, e il colore dice che tipo di festa è. Toccalo e vedi solo
          quelle.
        </p>
        <ul className="mt-1 flex flex-wrap gap-x-2 gap-y-2">
          {CATEGORIES.map((c) => (
            <li
              key={c.key}
              className="flex items-center gap-2 border border-ink/25 bg-paper-hi px-3 py-1.5 text-[0.82rem] font-bold text-ink-soft"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rotate-45"
                style={{ backgroundColor: c.color }}
                aria-hidden
              />
              {c.label}
            </li>
          ))}
        </ul>
      </Block>

      {/* --------------------------------------------------- come si usa -- */}
      <Block eyebrow="Come si usa" title="Tre modi di guardarlo">
        <p>
          Lo stesso elenco di feste, girato in tre modi. Il bottone per cambiare sta nella barra dei
          filtri, in alto a destra.
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <Card icon={<LayoutGrid size={15} />} title="Griglia">
            Il mese intero come un calendario da parete. Serve a vedere i buchi e i giorni pieni.
          </Card>
          <Card icon={<List size={15} />} title="Elenco">
            Una riga per festa, in ordine di data. Serve a leggere in fretta cosa arriva.
          </Card>
          <Card icon={<Map size={15} />} title="Mappa">
            Un pallino per paese, grande quanto le sue sagre. Serve a decidere quanta strada fare.
          </Card>
        </div>
        <p>
          Sopra ci puoi mettere i filtri: cerca per parola, per paese, per periodo — «questo fine
          settimana», «prossimi sette giorni», o due date scelte a mano.{' '}
          <strong className="font-semibold text-ink">
            I filtri finiscono nell’indirizzo della pagina
          </strong>
          : il collegamento che copi dalla barra del browser riapre esattamente quello che stavi
          guardando, e va bene da mandare a qualcuno.
        </p>
        <p>
          Toccando una festa si apre la sua scheda, e lì di solito c’è più di una data:
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Card icon={<Images size={15} />} title="La locandina">
            Quella vera, fotografata o scaricata dall’organizzatore, con tutte le sue pagine.
          </Card>
          <Card icon={<ListChecks size={15} />} title="Il programma">
            Cosa succede giorno per giorno, col giorno di oggi messo in evidenza.
          </Card>
          <Card icon={<CloudSun size={15} />} title="Che tempo farà">
            Le previsioni sul paese della festa, quando la festa è abbastanza vicina da saperlo.
          </Card>
          <Card icon={<Link2 size={15} />} title="I collegamenti">
            Il sito della pro loco, la pagina dell’evento, il numero per prenotare il tavolo.
          </Card>
        </div>
      </Block>

      {/* -------------------------------------------------- portalo via -- */}
      <Block eyebrow="Portalo via" title="Sul muro o nel telefono">
        <p>
          Il cartellone non serve a niente se resta qui. Tre modi per portarselo dietro, tutti in
          fondo alla pagina del calendario:
        </p>
        <div className="mt-2 space-y-3">
          <Card icon={<Printer size={15} />} title="Stampalo">
            Esce un foglio pulito, senza bottoni né colori di sfondo, fatto per essere appeso alla
            bacheca del bar. Sul foglio finisce quello che stai guardando in quel momento, filtri
            compresi: se hai scelto un paese, stampi il cartellone di quel paese.
          </Card>
          <Card icon={<CalendarArrowDown size={15} />} title="Scaricalo in agenda">
            Un file <code className="font-mono text-[0.8em]">.ics</code>, che aprono iPhone, Outlook
            e Google Calendar. È una fotografia: quello che c’era quando l’hai scaricato, e basta.
          </Card>
          <Card icon={<CalendarCheck size={15} />} title="Abbonati">
            Questo invece è vivo. L’agenda del telefono si ricollega da sola e le sagre aggiunte
            dopo compaiono senza rifare niente. Porta tutto il cartellone, non solo quello che stai
            guardando adesso.
          </Card>
        </div>
        {webcal && (
          <p className="mt-1">
            <a
              href={webcal}
              className="stamp-btn tap tap-grow inline-flex items-center gap-2 bg-ink px-4 py-2.5 text-[0.85rem] font-bold text-white"
            >
              <CalendarCheck size={14} />
              Abbonati al cartellone
            </a>
          </p>
        )}
        {feed && (
          <p className="text-[0.7rem] text-ink-faint">
            Se il bottone non fa niente — capita su qualche computer — l’indirizzo da incollare a
            mano nel tuo calendario è questo:
            <br />
            <span className="mt-1 inline-block font-mono break-all text-ink-soft">{feed}</span>
          </p>
        )}
      </Block>

      {/* ------------------------------------------------------ app -- */}
      <Block eyebrow="L’app" title="Scarica l’app Android">
        <p>
          YammIT! c’è anche come <strong className="font-semibold text-ink">app Android
          gratuita e open source</strong>, senza pubblicità e senza account. Non sta sul Play
          Store: si scarica da qui, e il codice è pubblico su GitHub.
        </p>
        <p>
          <a
            href="https://yammit.app/app/yammit-v1.2.apk"
            className="stamp-btn tap tap-grow inline-flex items-center gap-2 border-vermiglio bg-vermiglio px-5 py-3 text-[0.9rem] font-bold text-white"
          >
            📲 Scarica l’app YammIT! APK
          </a>
        </p>
        <ol className="mt-1 list-decimal space-y-2 pl-5">
          <li>Tocca il pulsante qui sopra e scarica il file <code className="font-mono text-[0.8em]">yammit-v1.2.apk</code>.</li>
          <li>Apri il file scaricato e tocca <strong className="font-semibold text-ink">Installa</strong>.</li>
          <li>
            Android potrebbe chiedere di consentire l’installazione da questa origine
            («origini sconosciute»): è normale per le app fuori dal Play Store, concedi il
            permesso solo per il browser che stai usando.
          </li>
          <li>
            Se compare un avviso di sicurezza, è l’avviso standard per le app installate fuori
            dallo store: l’app è gratuita, open source e il codice è pubblico su GitHub.
          </li>
        </ol>
        <p>
          <strong className="font-semibold text-ink">Notifiche:</strong> apri la scheda di un
          evento nell’app e tocca «Avvisami»: ti avvisa la mattina del giorno stesso (ore 9:00)
          e 30 e 15 minuti prima. Concedi il permesso notifiche quando Android lo chiede.
          L’app controlla anche GitHub Releases e ti avvisa quando esce una nuova versione.
        </p>
        <p>
          <strong className="font-semibold text-ink">Alternativa senza scaricare niente:</strong>{' '}
          apri il sito in Chrome sul telefono e tocca «Installa app» (o menu ⋮ → «Aggiungi a
          schermata Home»): ottieni la stessa icona sul telefono, e si aggiorna da sola.
        </p>
      </Block>

      {/* ------------------------------------------- la tua sagra qui -- */}
      <Block eyebrow="Per chi organizza" title="Far mettere la propria festa">
        <p>
          Il cartellone non si riempie da solo: lo scrive una persona, a mano, dall’ufficio
          manifesti. Vuol dire che la tua sagra ci finisce se qualcuno gliela dice — e che più roba
          gli arrivi insieme, meno rimpalli di messaggi ci vogliono.
        </p>
        <p>Quello che serve, tutto in un colpo:</p>
        <ul className="mt-1 space-y-2">
          <Need label="Le date">
            Il primo e l’ultimo giorno di festa. Se apre a un’ora precisa dillo, altrimenti finisce
            come «tutto il giorno».
          </Need>
          <Need label="Il luogo">
            Piazza e paese, scritti per esteso. Il paese è quello che poi accende il pallino sulla
            mappa e riempie il filtro «tutti i paesi»: scritto male, la festa non si trova.
          </Need>
          <Need label="La locandina">
            Come ce l’hai — foto o file. Se ha più pagine mandale tutte: sulla scheda si sfogliano.
          </Need>
          <Need label="Il programma, se c’è">
            Cosa succede ogni sera. È la cosa che la gente guarda per decidere <em>quale</em> sera
            venire.
          </Need>
          <Need label="Dove informarsi">
            Sito, pagina dell’evento, numero per prenotare. Finiscono in fondo alla scheda.
          </Need>
        </ul>
        <p className="flex items-start gap-2 rounded-[5px] bg-senape/15 p-4 text-[0.85rem] leading-relaxed font-semibold text-ink">
          <Megaphone size={15} className="mt-0.5 shrink-0" />
          Una festa che si ripete ogni anno va detta una volta sola: dall’ufficio manifesti si
          rifà con un tocco, date spostate e locandina compresa.
        </p>
      </Block>

      {/* --------------------------------------------------- da dove -- */}
      <Block eyebrow="Da dove arrivano i dati" title="Nessun segreto, nessun archivio nostro">
        <p className="flex items-start gap-2">
          <Database size={15} className="mt-1 shrink-0 text-ink-faint" />
          <span>
            Le date, i luoghi e i titoli stanno su un{' '}
            <strong className="font-semibold text-ink">calendario Google condiviso</strong>: il sito
            lo legge, non ne tiene una copia. Le locandine, le note e i programmi stanno su
            Firestore, uno per festa; quando una festa non ce l’ha ancora, vale la foto allegata
            all’evento sul calendario. Il meteo lo chiede a{' '}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              Open-Meteo
            </a>
            , che risponde senza chiedere chi sei. Le mattonelle della mappa sono di{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              OpenStreetMap
            </a>
            , disegnata da volontari e libera da usare.
          </span>
        </p>
        <p>
          Di te il sito non sa niente: nessun conto da aprire, nessuna traccia, nessuna pubblicità.
          L’unica cosa che resta sul tuo telefono sono le coordinate dei paesi già cercati, per non
          richiederle ogni volta.
        </p>
      </Block>

      <footer className="mt-12 border-t border-ink/10 pt-5 pb-2">
        <div className="tile-strip mb-5" aria-hidden />
        <SocialLinks className="mb-3" />
        <CreatorCredit className="mb-4" />
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <p className="eyebrow">Calendario popolare · Edizione locale</p>
          <Link
            to="/"
            className="group flex items-center gap-1.5 text-[0.85rem] font-bold text-ink-soft transition-colors hover:text-vermiglio"
          >
            Torna al cartellone
            <ArrowRight size={12} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </footer>
    </main>
  )
}

/* ------------------------------------------------------------- pezzi -- */

/** Un capitolo della pagina: occhiello, titolo, filetto e testo. Il testo va
 *  in `space-y-3`, così i paragrafi si distanziano da soli e chi scrive qui
 *  sotto non deve ricordarsi un margine ogni volta. */
function Block({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="mt-10 animate-ink-rise">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-1 font-display text-2xl leading-tight font-extrabold text-ink sm:text-3xl">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[0.92rem] leading-relaxed text-ink-soft">
        {children}
      </div>
    </section>
  )
}

/** Riquadro con l'icona: una cosa che il sito sa fare, detta in due righe. */
function Card({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="ink-box-sm min-w-0 p-3">
      <p className="flex items-center gap-2 font-display text-base leading-none font-extrabold text-ink">
        <span className="text-vermiglio">{icon}</span>
        {title}
      </p>
      <p className="mt-2 text-[0.8rem] leading-relaxed text-ink-soft">{children}</p>
    </div>
  )
}

/** Una voce dell'elenco delle cose da mandare, col nome in evidenza. */
function Need({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="rounded-r-2xl border-l-4 border-vermiglio/70 bg-paper-hi py-2 pr-3 pl-4">
      <strong className="font-display text-[0.95rem] font-extrabold text-ink">{label}</strong>
      <span className="mt-0.5 block text-[0.8rem] leading-relaxed">{children}</span>
    </li>
  )
}
