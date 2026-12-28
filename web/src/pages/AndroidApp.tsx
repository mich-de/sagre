import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Coffee,
  Download,
  Heart,
  History,
  Images,
  RefreshCw,
  Settings,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { BrandMark, Wordmark } from '../components/BrandMark'
import { BrowserApp } from '../components/BrowserApp'
import { DonateCoffeeCard } from '../components/DonateCoffeeCard'
import { useLanguage } from '../hooks/useLanguage'
import { FALLBACK_USER_APP, fetchUserAppRelease, type UserAppRelease } from '../lib/donate'
import { INSTALL_COPY } from '../lib/installCopy'

export function AndroidApp() {
  const { lang } = useLanguage()
  const copy = INSTALL_COPY[lang]
  const [release, setRelease] = useState<UserAppRelease>(FALLBACK_USER_APP)
  const [params] = useSearchParams()

  useEffect(() => {
    let alive = true
    fetchUserAppRelease().then((next) => {
      if (alive) setRelease(next)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const section = params.get('sezione')
    if (section === 'caffe' || section === 'android' || section === 'iphone') {
      window.requestAnimationFrame(() => {
        document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [params])

  const scrollToSection = (id: 'android' | 'android-guida' | 'iphone' | 'caffe') => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* ---------------------------------------------------------- hero -- */}
      <section className="animate-ink-rise pt-8 pb-7 sm:pt-12">
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-no-translate
            className="inline-flex items-center gap-1.5 border-2 border-ink bg-limone px-2.5 py-1 text-[0.7rem] font-black tracking-[0.12em] text-ink uppercase shadow-[2px_2px_0_#1b2340]"
          >
            <Smartphone size={13} strokeWidth={2.6} aria-hidden />
            {copy.badge}
          </span>
          <span
            className="border border-ink/35 bg-paper-hi px-2.5 py-1 font-mono text-[0.72rem] font-extrabold text-ink-soft"
            data-no-translate
          >
            v{release.versionName} · APK gratuito
          </span>
        </div>

        <h1 className="mt-3 font-display text-[2.4rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.6rem]">
          L’app <span className="italic text-vermiglio">Android</span> e <span className="italic text-vermiglio">iPhone</span> per chi va per sagre
        </h1>

        <p data-no-translate className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-[1.06rem]">
          {copy.heroBody}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={release.apkUrl}
            className="stamp-btn tap tap-grow inline-flex items-center gap-2.5 border-2 border-ink bg-vermiglio px-5 py-3.5 text-[0.95rem] font-black text-white shadow-[4px_4px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink hover:text-limone"
          >
            <Download size={18} strokeWidth={2.6} aria-hidden />
            <span>Scarica YammIT! per Android (.apk)</span>
          </a>
          <button
            type="button"
            onClick={() => scrollToSection('caffe')}
            className="stamp-btn tap tap-grow inline-flex items-center gap-2 border-2 border-ink bg-paper-hi px-4 py-3.5 text-[0.88rem] font-extrabold text-ink shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px hover:bg-limone"
          >
            <Coffee size={17} strokeWidth={2.4} className="text-vermiglio" aria-hidden />
            <span>Offrimi un caffè</span>
          </button>
        </div>

        {/* --------------------------- menu Android (APK) / web app browser -- */}
        <nav data-no-translate aria-label={copy.devicesTitle} className="mt-7 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => scrollToSection('android-guida')}
            className="group flex min-h-16 touch-manipulation items-center gap-3 border-2 border-ink bg-paper-hi p-3 text-left shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px hover:bg-limone focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-vermiglio text-white">
              <Smartphone size={19} strokeWidth={2.6} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-base leading-tight font-black text-ink">{copy.navAndroid}</span>
              <span className="mt-0.5 block text-[0.8rem] leading-snug font-semibold text-ink-soft">
                {copy.navAndroidSub}
              </span>
            </span>
            <ChevronRight size={18} strokeWidth={2.6} className="shrink-0 text-ink" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('iphone')}
            className="group flex min-h-16 touch-manipulation items-center gap-3 border-2 border-ink bg-paper-hi p-3 text-left shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px hover:bg-limone focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-ink text-limone">
              <Share size={19} strokeWidth={2.6} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-base leading-tight font-black text-ink">{copy.navBrowser}</span>
              <span className="mt-0.5 block text-[0.8rem] leading-snug font-semibold text-ink-soft">
                {copy.navBrowserSub}
              </span>
            </span>
            <ChevronRight size={18} strokeWidth={2.6} className="shrink-0 text-ink" aria-hidden />
          </button>
        </nav>
      </section>

      {/* --------------------- Android (APK) / web app del browser -- */}
      <section
        id="android"
        data-no-translate
        className="scroll-mt-24 border-2 border-ink bg-paper-hi p-4 shadow-[4px_4px_0_#1b2340] sm:p-6"
      >
        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          <div>
            <p className="text-[0.7rem] font-black tracking-[0.14em] text-vermiglio uppercase">
              {copy.guideEyebrow}
            </p>
            <h2 className="mt-1 font-display text-xl leading-tight font-black text-ink">
              {copy.methodsTitle}
            </h2>
            <p className="mt-2 text-[0.9rem] leading-relaxed text-ink-soft">{copy.heroSummary}</p>
            <p className="mt-2 text-[0.86rem] leading-relaxed text-ink-soft">{copy.devicesIntro}</p>
          </div>
          <div className="flex flex-col justify-between gap-3 border-t border-ink/15 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <div className="space-y-3">
              <div>
                <p className="flex items-center gap-1.5 text-[0.82rem] font-extrabold text-ink">
                  <Download size={16} className="text-foglia" aria-hidden />
                  {copy.apk.title}
                </p>
                <p className="mt-1 text-[0.84rem] leading-relaxed text-ink-soft">{copy.apk.security}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[0.82rem] font-extrabold text-ink">
                  <ShieldCheck size={16} className="text-vermiglio" aria-hidden />
                  {copy.browser.title}
                </p>
                <p className="mt-1 text-[0.84rem] leading-relaxed text-ink-soft">{copy.browser.security}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={release.apkUrl}
                className="stamp-btn tap inline-flex items-center gap-1.5 border-2 border-ink bg-vermiglio px-3 py-2 text-[0.78rem] font-extrabold text-white shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink hover:text-limone"
              >
                <Download size={15} strokeWidth={2.5} aria-hidden />
                {copy.apk.cta}
              </a>
              <button
                type="button"
                onClick={() => scrollToSection('iphone')}
                className="stamp-btn tap inline-flex items-center gap-1.5 border-2 border-ink bg-paper-hi px-3 py-2 text-[0.78rem] font-extrabold text-ink shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-limone"
              >
                {copy.navBrowser}
              </button>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 border border-ink/20 bg-paper px-3 py-3 sm:flex-row sm:items-start">
          <Bell size={17} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
          <p className="text-[0.82rem] leading-relaxed text-ink-soft">
            <strong className="text-ink">{copy.notificationsTitle}.</strong> {copy.notificationsText}
          </p>
        </div>
      </section>

      {/* ---------------------------------------------------- le schermate -- */}
      <section className="mt-11">
        <div className="mb-6 border-b-2 border-ink pb-2.5">
          <p className="eyebrow">Dentro l’app</p>
          <h2 className="mt-1 font-display text-2xl leading-tight font-black text-ink sm:text-3xl">
            Le schermate dell’app utente
          </h2>
          <p className="mt-1.5 text-[0.92rem] text-ink-soft">
            Stessa carta calda e stesso marchio del Banditore del sito, pensati per essere usati con una mano sola.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {/* Schermata 1: Cartellone Eventi */}
          <PhoneMockup
            activeTab="eventi"
            captionTitle="1. Cartellone, zone & meteo"
            captionText="4 contatori Oggi/Stasera/Domani/Weekend, tasti rapidi Penisola Sorrentina e Costiera Amalfitana e meteo live in testata."
          >
            <div className="space-y-2 p-2.5">
              <div className="flex gap-1 overflow-hidden">
                <span className="rounded-full border border-ink bg-vermiglio px-2 py-0.5 text-[0.52rem] font-black text-white">
                  Penisola Sorrentina
                </span>
                <span className="rounded-full border border-ink bg-limone px-2 py-0.5 text-[0.52rem] font-black text-ink">
                  13° Meteo
                </span>
              </div>

              <div className="rounded-[10px] border-[1.5px] border-ink bg-paper-hi p-2 shadow-[2px_2px_0_#1b2340]">
                <div className="flex items-start gap-2">
                  <div className="flex h-14 w-11 shrink-0 flex-col items-center justify-between border border-ink/30 bg-paper p-1 text-center">
                    <span className="h-[2px] w-full bg-vermiglio" />
                    <BrandMark className="h-3.5 w-auto" />
                    <span className="font-display text-[0.44rem] leading-tight font-black text-ink">Sagra</span>
                    <span className="h-[2px] w-full bg-limone" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-full bg-vermiglio px-1.5 py-0.5 text-[0.45rem] font-black text-white uppercase">
                      Oggi · 19:30
                    </span>
                    <p className="mt-1 font-display text-[0.65rem] leading-tight font-black text-ink">
                      Sagra del Ceppone e dei Sapori
                    </p>
                    <p className="mt-0.5 text-[0.52rem] font-bold text-ink-soft">Sorrento · Centro storico</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[10px] border-[1.5px] border-ink bg-paper-hi p-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-limone px-1.5 py-0.5 text-[0.45rem] font-black text-ink uppercase">
                    In corso
                  </span>
                  <Heart size={11} className="fill-vermiglio text-vermiglio" aria-hidden />
                </div>
                <p className="mt-1 font-display text-[0.63rem] leading-tight font-black text-ink">
                  Presepe Vivente nel Borgo
                </p>
                <p className="mt-0.5 text-[0.52rem] font-bold text-ink-soft">Gragnano · 18–20 dic</p>
              </div>
            </div>
          </PhoneMockup>

          {/* Schermata 2: Muro Locandine */}
          <PhoneMockup
            activeTab="locandine"
            captionTitle="2. Locandine, zoom & multi-foto"
            captionText="Ricerca, filtro Solo originali, Penisola Sorrentina, galleria scorrevole per eventi con più locandine e pinch-to-zoom."
          >
            <div className="bg-ink px-2.5 py-2 text-paper-hi">
              <span className="inline-block rounded-full bg-limone px-1.5 py-0.5 text-[0.44rem] font-black text-ink uppercase">
                Il muro del paese
              </span>
              <p className="mt-1 font-display text-[0.8rem] leading-none font-black">Le locandine</p>
            </div>
            <div className="grid grid-cols-2 gap-2 p-2.5">
              <div>
                <div className="flex aspect-[4/5] flex-col justify-between rounded-[6px] border border-ink bg-[#5A3719] p-1.5 text-white shadow-[2px_2px_0_#1b2340]">
                  <span className="self-start rounded-full bg-limone px-1.5 py-0.5 text-[0.42rem] font-black text-ink">
                    IN CORSO
                  </span>
                  <div>
                    <p className="font-display text-[0.55rem] leading-tight font-black">Presepe Vivente</p>
                    <p className="text-[0.44rem] text-limone">Agerola</p>
                  </div>
                </div>
                <p className="hand mt-1 text-[0.65rem] leading-none text-vermiglio">26–28 dic</p>
              </div>
              <div>
                <div className="flex aspect-[4/5] flex-col items-center justify-between rounded-[6px] border border-ink bg-paper p-1.5 text-center shadow-[2px_2px_0_#1b2340]">
                  <span className="flex h-[3px] w-full">
                    <span className="flex-1 bg-vermiglio" />
                    <span className="flex-1 bg-ink" />
                    <span className="flex-1 bg-limone" />
                  </span>
                  <BrandMark className="h-4 w-auto" />
                  <p className="font-display text-[0.5rem] leading-tight font-black text-ink">Tombolata in Piazza</p>
                  <span className="hand text-[0.58rem] leading-none text-vermiglio">21 dic</span>
                </div>
                <p className="hand mt-1 text-[0.65rem] leading-none text-vermiglio">21 dic · Meta</p>
              </div>
            </div>
          </PhoneMockup>

          {/* Schermata 3: Swipe night */}
          <PhoneMockup
            activeTab="eventi"
            captionTitle="3. Swipe night"
            captionText="Non sai dove andare stasera? Scorri le feste a tutto schermo: a destra le salvi nei preferiti, a sinistra passi oltre."
          >
            <div className="flex h-full flex-col justify-between bg-ink p-2.5 text-paper-hi">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-limone px-2 py-0.5 text-[0.48rem] font-black text-ink uppercase">
                  Swipe night
                </span>
                <span className="text-[0.5rem] font-bold text-paper-hi/75">Weekend</span>
              </div>

              <div className="my-1.5 flex flex-1 flex-col justify-end rounded-[12px] border-2 border-paper-hi/90 bg-gradient-to-b from-vermiglio/90 to-[#2b1d12] p-2.5">
                <span className="mb-1 self-start rounded-full bg-limone px-1.5 py-0.5 text-[0.44rem] font-black text-ink uppercase">
                  Tombolata scostumata
                </span>
                <p className="font-display text-[0.78rem] leading-tight font-black text-white">
                  Gran Tombolata &amp; Musica Popolare
                </p>
                <p className="hand mt-0.5 text-[0.72rem] text-limone">Sabato · ore 21:00 · Vico Equense</p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-0.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-paper-hi/40 bg-paper-hi/10 text-[0.65rem] font-black">
                  ✕
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-ink bg-limone text-vermiglio">
                  <Heart size={14} className="fill-vermiglio" aria-hidden />
                </span>
              </div>
            </div>
          </PhoneMockup>

          {/* Schermata 4: Meteo, Satellite & Caffè */}
          <PhoneMockup
            activeTab="preferiti"
            captionTitle="4. Meteo Satellite, Novità & caffè"
            captionText="Satellite EUMETSAT live con animazione nuvole, bollettino paese per paese, cronologia Novità completa e promemoria."
          >
            <div className="space-y-2 p-2.5">
              <div className="rounded-[10px] border-[1.5px] border-ink bg-limone p-2">
                <p className="text-[0.46rem] font-black tracking-wider text-ink uppercase">Il tuo kit festaiolo</p>
                <p className="mt-0.5 font-display text-[0.68rem] leading-tight font-black text-ink">
                  3 feste salvate · Esploratore di sagre
                </p>
              </div>

              <div className="rounded-[10px] border border-ink/40 bg-paper-hi p-2">
                <div className="flex items-center gap-1.5">
                  <Bell size={12} className="text-vermiglio" aria-hidden />
                  <p className="font-display text-[0.58rem] font-black text-ink">Promemoria attivo</p>
                </div>
                <p className="mt-0.5 text-[0.5rem] leading-snug text-ink-soft">
                  Avviso alle 9:00 del giorno stesso e 30 minuti prima dell’inizio.
                </p>
              </div>

              <div className="rounded-[10px] border-[1.5px] border-ink bg-paper-hi p-2 shadow-[2px_2px_0_#1b2340]">
                <div className="flex items-center gap-1.5">
                  <Coffee size={12} className="text-vermiglio" aria-hidden />
                  <p className="font-display text-[0.58rem] font-black text-ink">Offrimi un caffè</p>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="rounded border border-ink bg-ink px-1.5 py-0.5 text-[0.44rem] font-black text-limone">
                    Revolut
                  </span>
                  <span className="rounded border border-ink bg-vermiglio px-1.5 py-0.5 text-[0.44rem] font-black text-white">
                    PayPal
                  </span>
                  <span className="rounded border border-ink bg-limone px-1.5 py-0.5 text-[0.44rem] font-black text-ink">
                    Coffee
                  </span>
                </div>
              </div>
            </div>
          </PhoneMockup>
        </div>
      </section>

      {/* ----------------------------------------- cosa fa in più l'app -- */}
      <section className="mt-11 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <FeatureCard icon={<Bell size={16} />} title="Promemoria sagre">
          Tocca «Avvisami» su una festa: il telefono ti ricorda l’evento la mattina stessa e poco prima dell’orario di
          apertura.
        </FeatureCard>
        <FeatureCard icon={<Sparkles size={16} />} title="Nuovi eventi in zona">
          Controllo periodico silenzioso che può avvisarti quando vengono aggiunte nuove feste nei paesi che segui.
        </FeatureCard>
        <FeatureCard icon={<Heart size={16} />} title="Preferiti offline">
          Le feste col cuore restano salvate sul dispositivo, pronte da consultare anche quando in piazza prende poco.
        </FeatureCard>
        <FeatureCard icon={<RefreshCw size={16} />} title="Aggiornamenti in-app">
          Niente store da controllare: quando esce una nuova versione, compare un avviso nell’app e aggiorni in un
          tocco.
        </FeatureCard>
      </section>

      {/* -------------------------------------------- come si installa -- */}
      <section id="android-guida" className="mt-11 scroll-mt-24 border-t-2 border-ink pt-7">
        <p className="eyebrow">Guida rapida · Android</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl leading-tight font-black text-ink sm:text-3xl">
            Come installare l’APK su Android in un minuto
          </h2>
          <a
            data-no-translate
            href={release.apkUrl}
            className="stamp-btn tap inline-flex items-center gap-2 border-2 border-ink bg-vermiglio px-4 py-2.5 text-[0.86rem] font-black text-white shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink hover:text-limone"
          >
            <Download size={16} strokeWidth={2.6} aria-hidden />
            {copy.apk.cta}
          </a>
        </div>
        <ol className="mt-4 grid gap-3.5 sm:grid-cols-3">
          <li className="border-2 border-ink bg-paper-hi p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center border border-ink bg-vermiglio font-display text-sm font-black text-white">
              1
            </span>
            <p className="mt-2 font-display text-base font-black text-ink">Scarica il file APK</p>
            <p className="mt-1 text-[0.86rem] leading-relaxed text-ink-soft">
              Tocca il pulsante rosso in cima per scaricare{' '}
              <code className="font-mono text-[0.82em]" data-no-translate>
                yammit-{release.versionName}.apk
              </code>{' '}
              direttamente sul tuo telefono Android.
            </p>
          </li>
          <li className="border-2 border-ink bg-paper-hi p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center border border-ink bg-limone font-display text-sm font-black text-ink">
              2
            </span>
            <p className="mt-2 font-display text-base font-black text-ink">Consenti l’installazione</p>
            <p className="mt-1 text-[0.86rem] leading-relaxed text-ink-soft">
              Apri il file scaricato e tocca <strong className="text-ink">Installa</strong>. Se Android chiede il
              permesso per installare dal browser («origini sconosciute»), è la procedura normale per le app fuori dal
              Play Store.
            </p>
          </li>
          <li className="border-2 border-ink bg-paper-hi p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center border border-ink bg-ink font-display text-sm font-black text-limone">
              3
            </span>
            <p className="mt-2 font-display text-base font-black text-ink">Attiva le notifiche</p>
            <p className="mt-1 text-[0.86rem] leading-relaxed text-ink-soft">
              Al primo avvio scegli la lingua (IT, EN, ES, PT) e consenti le notifiche se vuoi ricevere i promemoria
              delle feste che salvi.
            </p>
          </li>
        </ol>
      </section>

      {/* ------------------------------- web app del browser e notifiche -- */}
      <BrowserApp />

      <DonateCoffeeCard id="caffe" className="mt-11 scroll-mt-24" />
    </main>
  )
}

function PhoneMockup({
  activeTab,
  captionTitle,
  captionText,
  children,
}: {
  activeTab: 'eventi' | 'locandine' | 'preferiti' | 'novita' | 'impostazioni'
  captionTitle: string
  captionText: string
  children: ReactNode
}) {
  const tabs = [
    { key: 'eventi', label: 'Eventi', icon: CalendarDays },
    { key: 'locandine', label: 'Locandine', icon: Images },
    { key: 'preferiti', label: 'Preferiti', icon: Heart },
    { key: 'novita', label: 'Novità', icon: History },
    { key: 'impostazioni', label: 'Info', icon: Settings },
  ] as const

  return (
    <figure className="m-0 flex flex-col">
      <div className="mx-auto flex w-full max-w-[15.5rem] flex-col overflow-hidden rounded-[24px] border-[3px] border-ink bg-paper shadow-[5px_5px_0_#1b2340]">
        {/* Barra di stato + testata rossa Banditore */}
        <div className="flex h-1.5 w-full">
          <span className="flex-1 bg-vermiglio" />
          <span className="flex-1 bg-ink" />
          <span className="flex-1 bg-limone" />
        </div>
        <div className="flex items-center justify-between border-b-2 border-ink bg-vermiglio px-2.5 py-1.5">
          <div className="flex items-center gap-1.5">
            <span className="flex items-center justify-center rounded-[5px] border border-ink bg-paper-hi px-1 py-0.5">
              <BrandMark className="h-3.5 w-auto" />
            </span>
            <Wordmark light className="text-[0.78rem] leading-none font-black" />
          </div>
          <span
            className="rounded border border-ink bg-paper-hi px-1.5 py-0.5 text-[0.46rem] font-black text-ink"
            data-no-translate
          >
            IT
          </span>
        </div>

        {/* Corpo schermata */}
        <div className="h-56 overflow-hidden bg-paper">{children}</div>

        {/* Bottom Navigation Bar fedele all'app Android */}
        <div className="grid grid-cols-5 border-t-2 border-ink bg-paper-hi px-1 py-1.5">
          {tabs.map(({ key, label, icon: Icon }) => {
            const on = key === activeTab
            return (
              <span key={key} className="flex flex-col items-center gap-0.5">
                <span
                  className={`flex h-4 w-7 items-center justify-center rounded-full ${
                    on ? 'bg-vermiglio text-paper-hi' : 'text-ink-soft'
                  }`}
                >
                  <Icon size={10} strokeWidth={2.5} aria-hidden />
                </span>
                <span
                  className={`text-[0.38rem] leading-none font-extrabold uppercase ${
                    on ? 'text-vermiglio' : 'text-ink-soft'
                  }`}
                >
                  {label}
                </span>
              </span>
            )
          })}
        </div>
      </div>

      <figcaption className="mt-3">
        <p className="font-display text-[0.98rem] leading-snug font-black text-ink">{captionTitle}</p>
        <p className="mt-1 text-[0.82rem] leading-relaxed text-ink-soft">{captionText}</p>
      </figcaption>
    </figure>
  )
}

function FeatureCard({
  icon,
  title,
  children,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
}) {
  return (
    <div className="border-2 border-ink/80 bg-paper-hi p-4">
      <div className="flex items-center gap-2 text-vermiglio">
        {icon}
        <h3 className="font-display text-[0.98rem] leading-tight font-black text-ink">{title}</h3>
      </div>
      <p className="mt-1.5 text-[0.84rem] leading-relaxed text-ink-soft">{children}</p>
    </div>
  )
}
