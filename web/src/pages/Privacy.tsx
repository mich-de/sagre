import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  AtSign,
  BarChart3,
  Cookie,
  Database,
  ExternalLink,
  FileWarning,
  Globe,
  Scale,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { CreatorCredit } from '../components/CreatorCredit'
import { SocialLinks } from '../components/SocialLinks'

const LAST_UPDATED = '21 dicembre 2026'

const SECTIONS = [
  { id: 'titolare', label: 'Titolare e contatti' },
  { id: 'cookie', label: 'Cookie e memoria locale' },
  { id: 'statistiche', label: 'Statistiche anonime' },
  { id: 'servizi', label: 'Servizi tecnici esterni' },
  { id: 'app-android', label: 'App Android' },
  { id: 'note-legali', label: 'Note legali e locandine' },
  { id: 'diritti', label: 'Diritti e rimozioni' },
] as const

/** Informativa Privacy (art. 13 GDPR), Cookie Policy (Linee guida Garante
 *  Privacy 10 giugno 2021) e Note Legali per sito web yammit.app e app Android. */
export function Privacy() {
  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main className="page-x mx-auto max-w-3xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* ------------------------------------------------------- testata -- */}
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Trasparenza · Sito web e app Android</p>

        <h1 className="mt-2 font-display text-[2.2rem] leading-[1.05] tracking-tight text-ink sm:text-[3.2rem]">
          Privacy, Cookie e <span className="text-vermiglio">Note Legali</span>
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft">
          YammIT! è un cartellone informativo locale gratuito e indipendente per la penisola
          sorrentina e dintorni. Qui spieghiamo in modo chiaro, senza burocratese, come funziona
          il sito e l’app Android rispetto ai dati di navigazione, ai cookie e alle locandine
          pubblicate.
        </p>

        <p className="mt-2 text-[0.78rem] font-bold tracking-wide text-ink-faint uppercase">
          Ultimo aggiornamento: {LAST_UPDATED}
        </p>

        {/* Sintesi immediata in 3 card */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <SummaryCard
            icon={<ShieldCheck size={17} />}
            title="Zero profilazione"
            text="Nessun account, nessuna pubblicità, nessun cookie di tracciamento o marketing di terze parti."
          />
          <SummaryCard
            icon={<Cookie size={17} />}
            title="Niente banner cookie"
            text="Usiamo solo strumenti tecnici e statistiche aggregate senza IP: per il Garante Privacy non serve consenso."
          />
          <SummaryCard
            icon={<Globe size={17} />}
            title="Font in locale"
            text="I caratteri tipografici sono ospitati direttamente su yammit.app: nessuna chiamata a Google Fonts."
          />
        </div>

        {/* Indice rapido (pulsanti JS, sicuri con HashRouter) */}
        <nav aria-label="Indice dell'informativa" className="mt-6 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => jumpTo(s.id)}
              className="tap rounded-[4px] border border-ink/25 bg-paper-hi px-3 py-1.5 text-[0.78rem] font-bold text-ink transition-colors hover:border-ink hover:bg-limone/35"
            >
              {s.label}
            </button>
          ))}
        </nav>
      </section>

      {/* ----------------------------------------- 1. Titolare e contatti -- */}
      <Block id="titolare" eyebrow="1 · Art. 13 GDPR" title="Titolare del trattamento e contatti">
        <p>
          Il Titolare del trattamento per il sito{' '}
          <strong className="font-semibold text-ink">yammit.app</strong> (e il relativo mirror{' '}
          <code className="font-mono text-[0.82em]">mich-de.github.io/sagre</code>) nonché per
          l’app Android <strong className="font-semibold text-ink">YammIT!</strong> è{' '}
          <strong className="font-semibold text-ink">Michele De Angelis</strong>, nell’ambito di
          un progetto informativo personale, gratuito e senza finalità pubblicitarie.
        </p>
        <p>
          Per qualsiasi richiesta relativa alla privacy, alla rettifica di un evento o alla
          rimozione di una locandina o di un recapito, puoi contattare il Titolare attraverso i
          canali ufficiali:
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          <a
            href="https://www.instagram.com/yammit.app/"
            target="_blank"
            rel="noreferrer"
            className="stamp-btn tap inline-flex items-center gap-2 bg-paper-hi px-4 py-2 text-[0.84rem] font-bold text-ink hover:bg-limone/30"
          >
            <AtSign size={14} className="text-vermiglio" aria-hidden />
            <span data-no-translate>Instagram @yammit.app</span>
            <ExternalLink size={12} aria-hidden />
          </a>
          <a
            href="https://mdeangelis.me"
            target="_blank"
            rel="noreferrer"
            className="stamp-btn tap inline-flex items-center gap-2 bg-paper-hi px-4 py-2 text-[0.84rem] font-bold text-ink hover:bg-limone/30"
          >
            <Globe size={14} className="text-vermiglio" aria-hidden />
            <span data-no-translate>mdeangelis.me</span>
            <ExternalLink size={12} aria-hidden />
          </a>
        </div>
      </Block>

      {/* ------------------------------------ 2. Cookie e memoria locale -- */}
      <Block
        id="cookie"
        eyebrow="2 · Cookie Policy"
        title="Cookie e archiviazione locale del browser"
      >
        <p>
          In conformità alle{' '}
          <strong className="font-semibold text-ink">
            Linee guida cookie e altri strumenti di tracciamento
          </strong>{' '}
          del Garante per la protezione dei dati personali (provvedimento n. 231 del 10 giugno
          2021), questo sito <strong className="font-semibold text-ink">non utilizza cookie di
          profilazione, pubblicitari o di tracciamento di terze parti</strong> (nessun Google
          Analytics, Meta Pixel, né reti pubblicitarie).
        </p>
        <p>
          Poiché vengono impiegati esclusivamente strumenti tecnici necessari al funzionamento del
          sito e statistiche aggregate di prima parte prive di identificativi, la normativa non
          richiede l’esposizione di un banner di consenso all’ingresso.
        </p>

        <div className="mt-3 overflow-x-auto border border-ink/25 bg-paper-hi">
          <table className="w-full min-w-[32rem] border-collapse text-left text-[0.82rem]">
            <thead>
              <tr className="border-b border-ink/20 bg-paper-2/70 text-[0.72rem] tracking-wider text-ink uppercase">
                <th className="px-3 py-2.5 font-extrabold">Strumento</th>
                <th className="px-3 py-2.5 font-extrabold">Tipo</th>
                <th className="px-3 py-2.5 font-extrabold">Finalità tecnica</th>
                <th className="px-3 py-2.5 font-extrabold">Durata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10 text-ink-soft">
              <tr>
                <td className="px-3 py-2.5 font-mono text-[0.76rem] font-semibold text-ink">
                  localStorage (lingua e vista)
                </td>
                <td className="px-3 py-2.5">Tecnico</td>
                <td className="px-3 py-2.5">
                  Ricorda la lingua scelta (IT, EN, ES, PT) e la vista preferita del calendario
                  (griglia, elenco o mappa).
                </td>
                <td className="px-3 py-2.5">Fino a cancellazione dal browser</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono text-[0.76rem] font-semibold text-ink">
                  localStorage (cache meteo e statistiche)
                </td>
                <td className="px-3 py-2.5">Tecnico</td>
                <td className="px-3 py-2.5">
                  Memorizza temporaneamente coordinate dei paesi, previsioni meteo e i dati della
                  pagina Statistiche per evitare richieste ripetute.
                </td>
                <td className="px-3 py-2.5">Cache locale</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono text-[0.76rem] font-semibold text-ink">
                  sessionStorage (sessione)
                </td>
                <td className="px-3 py-2.5">Tecnico</td>
                <td className="px-3 py-2.5">
                  Evita di ricontare più volte la stessa visita o la stessa ricerca nella medesima
                  sessione e ricorda la chiusura del banner «Installa app».
                </td>
                <td className="px-3 py-2.5">Chiusura della scheda</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono text-[0.76rem] font-semibold text-ink">
                  Cache Service Worker (PWA)
                </td>
                <td className="px-3 py-2.5">Tecnico</td>
                <td className="px-3 py-2.5">
                  Conserva i file statici dell’interfaccia per un caricamento più rapido e per
                  l’uso come web app dalla schermata Home.
                </td>
                <td className="px-3 py-2.5">Aggiornata a ogni nuova versione</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-mono text-[0.76rem] font-semibold text-ink">
                  yammit_admin
                </td>
                <td className="px-3 py-2.5">Cookie tecnico</td>
                <td className="px-3 py-2.5">
                  Cookie <code className="font-mono text-[0.75rem]">HttpOnly; SameSite=Strict</code>{' '}
                  impostato <strong>solo</strong> per l’accesso del gestore all’area riservata di
                  redazione; non viene mai creato per i visitatori.
                </td>
                <td className="px-3 py-2.5">Solo area admin</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[0.84rem]">
          Puoi cancellare in qualsiasi momento cookie, dati dei siti e memoria locale dalle
          impostazioni del tuo browser (Chrome, Safari, Firefox, Edge).
        </p>
      </Block>

      {/* --------------------------------------- 3. Statistiche anonime -- */}
      <Block
        id="statistiche"
        eyebrow="3 · Analytics senza profilazione"
        title="Statistiche aggregate di prima parte"
      >
        <p className="flex items-start gap-2">
          <BarChart3 size={16} className="mt-1 shrink-0 text-vermiglio" aria-hidden />
          <span>
            Per capire se il cartellone è utile e quali paesi o feste vengono cercati di più, il
            sito utilizza un contatore interno di prima parte, i cui risultati sono pubblici nella
            pagina{' '}
            <Link
              to="/statistiche"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              Statistiche
            </Link>
            .
          </span>
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Ogni sessione registra solo: <strong className="text-ink">data (giorno)</strong>,{' '}
            <strong className="text-ink">codice Paese</strong> (ricavato al volo dall’intestazione
            di rete senza memorizzare l’IP), <strong className="text-ink">tipo di dispositivo</strong>{' '}
            (desktop, mobile o bot), <strong className="text-ink">canale di provenienza</strong>{' '}
            ricondotto a una lista chiusa (es. Google, Instagram, WhatsApp, diretto) e{' '}
            <strong className="text-ink">sezione di arrivo</strong>.
          </li>
          <li>
            Le <strong className="text-ink">parole digitate nella barra di ricerca</strong> sono
            conteggiate a parte in forma aggregata, dopo aver scartato automaticamente email,
            numeri di telefono, indirizzi web o testi lunghi, e senza alcun collegamento alla
            visita.
          </li>
          <li>
            <strong className="text-ink">Non vengono mai salvati</strong> indirizzi IP, città,
            indirizzi completi di provenienza, cronologia individuale, nomi o identificativi
            univoci. I dati non vengono incrociati con altri archivi né ceduti a terzi.
          </li>
        </ul>
        <p className="text-[0.84rem]">
          Base giuridica: legittimo interesse del Titolare al funzionamento tecnico e al
          miglioramento del servizio informativo (art. 6, par. 1, lett. f GDPR), con
          anonimizzazione immediata alla fonte.
        </p>
      </Block>

      {/* ----------------------------------- 4. Servizi tecnici esterni -- */}
      <Block
        id="servizi"
        eyebrow="4 · Dati tecnici di navigazione"
        title="Infrastruttura e servizi esterni contattati"
      >
        <p className="flex items-start gap-2">
          <Database size={16} className="mt-1 shrink-0 text-vermiglio" aria-hidden />
          <span>
            Come per qualsiasi sito web, i sistemi informatici che erogano le pagine ricevono
            tecnicamente l’indirizzo IP e i metadati della richiesta HTTP (browser, sistema
            operativo, orario) per il solo tempo necessario alla trasmissione sicura dei contenuti
            e alla protezione da abusi.
          </span>
        </p>

        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <InfoBox title="Vercel Inc. (Hosting e API)">
            Ospita il sito <code className="font-mono text-[0.78rem]">yammit.app</code>, le
            funzioni tecniche (<code className="font-mono text-[0.78rem]">/api/stats</code>,{' '}
            <code className="font-mono text-[0.78rem]">/api/weather</code>) e l’archiviazione dei
            contatori aggregati, gestendo i log tecnici di rete secondo la propria informativa.
          </InfoBox>
          <InfoBox title="GitHub Pages / GitHub Inc.">
            Fornisce i file pubblici del calendario eventi, le traduzioni e le locandine ospitate
            nel repository pubblico del progetto.
          </InfoBox>
          <InfoBox title="Font ospitati in locale">
            I caratteri <strong className="text-ink">Archivo</strong>,{' '}
            <strong className="text-ink">Archivo Black</strong> e{' '}
            <strong className="text-ink">Caveat</strong> (licenza SIL Open Font License) sono
            serviti direttamente da <code className="font-mono text-[0.78rem]">yammit.app</code>:
            nessuna connessione verso server di Google Fonts.
          </InfoBox>
          <InfoBox title="Mappe e Meteo (solo su richiesta)">
            Aprendo la vista Mappa o la pagina{' '}
            <Link
              to="/meteo"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              Meteo
            </Link>
            , il browser carica mappe di <strong className="text-ink">OpenStreetMap</strong>,
            immagini satellitari <strong className="text-ink">EUMETSAT</strong>, radar{' '}
            <strong className="text-ink">RainViewer</strong> e dati{' '}
            <strong className="text-ink">Open-Meteo</strong> (in larga parte filtrati tramite
            proxy cache su Vercel).
          </InfoBox>
        </div>

        <p className="text-[0.86rem]">
          <strong className="font-semibold text-ink">Collegamenti verso piattaforme esterne:</strong>{' '}
          i link a Instagram, community WhatsApp, siti di Comuni, Pro Loco e organizzatori, così
          come i pulsanti facoltativi «Offrimi un caffè» verso{' '}
          <strong className="text-ink">Revolut</strong> e{' '}
          <strong className="text-ink">PayPal</strong> (o Buy Me a Coffee), non caricano script né
          cookie sulle pagine di YammIT!. Solo se scegli volontariamente di cliccarli lasci questo
          sito e si applicano le informative privacy dei rispettivi gestori. YammIT! non gestisce
          né riceve dati di carte di pagamento.
        </p>
      </Block>

      {/* ---------------------------------------------- 5. App Android -- */}
      <Block
        id="app-android"
        eyebrow="5 · Applicazione mobile"
        title="App Android YammIT!"
      >
        <p className="flex items-start gap-2">
          <Smartphone size={16} className="mt-1 shrink-0 text-vermiglio" aria-hidden />
          <span>
            La stessa filosofia di trasparenza vale per l’app nativa gratuita per Android
            disponibile nella sezione{' '}
            <Link
              to="/app"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              App Android
            </Link>{' '}
            e su GitHub Releases.
          </span>
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-ink">Nessun account, nessuna pubblicità, nessun SDK di
            tracciamento:</strong> l’app non raccoglie dati personali né invia identificativi
            pubblicitari del dispositivo.
          </li>
          <li>
            <strong className="text-ink">Archiviazione solo sul dispositivo:</strong> lingua
            selezionata, eventi salvati nei Preferiti, promemoria locali e cache del cartellone
            restano salvati esclusivamente nella memoria del tuo telefono e vengono eliminati alla
            disinstallazione.
          </li>
          <li>
            <strong className="text-ink">Permessi utilizzati:</strong> accesso a Internet (per
            aggiornare eventi, locandine, meteo Open-Meteo, satellite EUMETSAT e verificare la
            disponibilità di nuove versioni APK), notifiche e allarmi locali (solo per i promemoria
            che attivi tu su un evento) e installazione pacchetti (solo quando avvii tu
            l’aggiornamento dell’app).
          </li>
        </ul>
      </Block>

      {/* ---------------------------- 6. Note legali e diritti locandine -- */}
      <Block
        id="note-legali"
        eyebrow="6 · Disclaimer e diritti d'autore"
        title="Note legali, eventi e locandine di terzi"
      >
        <div className="flex items-start gap-2.5 border-l-4 border-vermiglio bg-paper-hi p-4 text-[0.88rem]">
          <FileWarning size={18} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
          <p className="m-0">
            <strong className="font-bold text-ink">YammIT! non organizza gli eventi pubblicati</strong>{' '}
            (salvo diversa indicazione esplicita). È un aggregatore informativo locale che raccoglie
            locandine e programmi già diffusi pubblicamente da Comuni, Pro Loco, parrocchie,
            associazioni, locali o segnalati dalla community.
          </p>
        </div>

        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-ink">Attendibilità e variazioni:</strong> le informazioni
            (date, orari, luoghi, programmi, eventuali costi o prenotazioni) sono curate con
            attenzione, ma possono subire rinvii, annullamenti o modifiche dell’ultimo minuto da
            parte degli organizzatori. YammIT! non risponde di eventuali inesattezze o variazioni:
            prima di partecipare si consiglia sempre di verificare la fonte ufficiale indicata nella
            scheda dell’evento.
          </li>
          <li>
            <strong className="text-ink">Proprietà di locandine, immagini e marchi:</strong> tutte
            le locandine, le fotografie, i loghi e i marchi visualizzati appartengono ai rispettivi
            legittimi titolari e organizzatori e sono riportati a scopo puramente informativo,
            culturale e di promozione gratuita degli eventi del territorio, citando la fonte
            originale ove nota.
          </li>
          <li>
            <strong className="text-ink">Recapiti pubblici presenti nelle locandine:</strong> numeri
            di telefono, link o profili social riportati nelle schede provengono esclusivamente da
            locandine o annunci pubblici diffusi dagli organizzatori per informazioni e prenotazioni
            al pubblico.
          </li>
          <li>
            <strong className="text-ink">Rettifica o rimozione immediata:</strong> sei un
            organizzatore, un autore o una persona citata e vuoi correggere un dettaglio, sostituire
            una locandina oppure chiedere la rimozione di una scheda, di un’immagine o di un numero
            di telefono? Scrivici subito in messaggio diretto su{' '}
            <a
              href="https://www.instagram.com/yammit.app/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              Instagram @yammit.app
            </a>{' '}
            oppure tramite{' '}
            <a
              href="https://mdeangelis.me"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
            >
              mdeangelis.me
            </a>
            : provvederemo nel più breve tempo possibile.
          </li>
        </ul>
      </Block>

      {/* ----------------------------------------- 7. Diritti e reclamo -- */}
      <Block
        id="diritti"
        eyebrow="7 · Artt. 15–22 GDPR"
        title="Diritti degli interessati e segnalazioni"
      >
        <p className="flex items-start gap-2">
          <Scale size={16} className="mt-1 shrink-0 text-vermiglio" aria-hidden />
          <span>
            Se invii spontaneamente un messaggio o una segnalazione di un evento tramite Instagram
            o la community WhatsApp, i dati contenuti nel messaggio sono utilizzati esclusivamente
            per rispondere alla tua richiesta o per pubblicare/aggiornare la festa segnalata, senza
            iscrizioni a newsletter né cessione a terzi.
          </span>
        </p>
        <p>
          Nei limiti applicabili ai dati eventualmente trattati, hai diritto di chiedere al
          Titolare l’accesso, la rettifica, la cancellazione, la limitazione o l’opposizione al
          trattamento (artt. 15–22 del Regolamento UE 2016/679) contattando{' '}
          <a
            href="https://www.instagram.com/yammit.app/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
          >
            @yammit.app
          </a>{' '}
          o{' '}
          <a
            href="https://mdeangelis.me"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
          >
            mdeangelis.me
          </a>
          . Resta fermo il diritto di proporre reclamo al{' '}
          <a
            href="https://www.garanteprivacy.it/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-ink underline decoration-vermiglio decoration-2 underline-offset-2"
          >
            Garante per la protezione dei dati personali
          </a>
          .
        </p>
        <p className="text-[0.82rem] text-ink-faint">
          Questa informativa può essere aggiornata nel tempo in caso di modifiche tecniche o
          evoluzioni del progetto; la data in cima alla pagina indica sempre la versione in vigore.
        </p>
      </Block>

      {/* ------------------------------------------------------- footer -- */}
      <footer className="mt-12 border-t border-ink/15 pt-5 pb-2">
        <div className="tile-strip mb-5" aria-hidden />
        <SocialLinks className="mb-3" />
        <CreatorCredit className="mb-4" />
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.82rem] font-bold">
            <Link to="/cosa-e" className="text-ink-soft hover:text-vermiglio">
              Cos’è YammIT!
            </Link>
            <Link to="/statistiche" className="text-ink-soft hover:text-vermiglio">
              Statistiche
            </Link>
            <Link to="/app" className="text-ink-soft hover:text-vermiglio">
              App Android
            </Link>
          </div>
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

function Block({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string
  eyebrow: string
  title: string
  children: ReactNode
}) {
  return (
    <section id={id} className="mt-10 scroll-mt-24 animate-ink-rise">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-1 font-display text-2xl leading-tight font-extrabold text-ink sm:text-[1.75rem]">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[0.92rem] leading-relaxed text-ink-soft">{children}</div>
    </section>
  )
}

function SummaryCard({
  icon,
  title,
  text,
}: {
  icon: ReactNode
  title: string
  text: string
}) {
  return (
    <div className="ink-box-sm min-w-0 p-3.5">
      <p className="flex items-center gap-2 font-display text-[0.98rem] leading-tight font-extrabold text-ink">
        <span className="text-vermiglio" aria-hidden>
          {icon}
        </span>
        {title}
      </p>
      <p className="mt-1.5 text-[0.8rem] leading-relaxed text-ink-soft">{text}</p>
    </div>
  )
}

function InfoBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="ink-box-sm min-w-0 p-3.5">
      <p className="font-display text-[0.95rem] leading-snug font-extrabold text-ink">{title}</p>
      <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink-soft">{children}</p>
    </div>
  )
}
