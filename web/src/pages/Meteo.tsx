import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Droplets,
  ExternalLink,
  MapPin,
  RefreshCw,
  Thermometer,
  Umbrella,
  Wind,
} from 'lucide-react'
import { useNowWeather } from '../hooks/useNowWeather'
import { useLanguage } from '../hooks/useLanguage'
import { SkyIcon } from '../components/SkyIcon'
import { GUSTY_KMH, skyOf, windFrom, type NowWeather } from '../lib/weather'

/* La mappa satellitare usa Leaflet: caricata in un chunk separato così il
   bundle principale resta leggero. */
const WeatherSatelliteMap = lazy(() =>
  import('../components/WeatherSatelliteMap').then((m) => ({ default: m.WeatherSatelliteMap }))
)

/* Avviso allerta meteo temporaneo (notizia Positanonews segnalata da
   Michele il 21/12/2026): visibile solo nella finestra dell'allerta,
   poi sparisce da solo senza bisogno di un nuovo deploy. */
const METEO_ALERT = {
  startsAt: '2026-12-21T18:00:00+01:00',
  endsAt: '2026-12-22T18:00:00+01:00',
  sourceUrl:
    'https://www.positanonews.it/2026/12/campania-nuova-allerta-meteo-gialla-piogge-e-rischio-idrogeologico-fino-a-martedi-chiusa-la-statale-amalfitana-a-tordigliano/3870967/',
  text: {
    it: {
      badge: 'Allerta gialla',
      title: 'Allerta gialla fino a martedì 22 dicembre alle 18:00',
      body: 'Piogge anche a rovescio e rischio idrogeologico localizzato in Penisola sorrentino-amalfitana. Possibili allagamenti e ruscellamenti: prudenza in strada e vicino a corsi d’acqua.',
      roads: 'Viabilità: SS163 Amalfitana chiusa a Tordigliano fino al termine dell’allerta.',
      source: 'Fonte: Positanonews — leggi la notizia',
    },
    en: {
      badge: 'Yellow alert',
      title: 'Yellow weather alert until Tuesday 22 December at 6:00 pm',
      body: 'Rain showers and localised hydrogeological risk on the Sorrento-Amalfi Peninsula. Possible flooding and runoff: take care on the road and near watercourses.',
      roads: 'Roads: SS163 Amalfitana closed at Tordigliano until the alert ends.',
      source: 'Source: Positanonews — read the news',
    },
    es: {
      badge: 'Alerta amarilla',
      title: 'Alerta amarilla hasta el martes 22 de diciembre a las 18:00',
      body: 'Lluvias, también en forma de chubascos, y riesgo hidrogeológico localizado en la península sorrentino-amalfitana. Posibles inundaciones y escorrentías: precaución en carretera y cerca de cursos de agua.',
      roads: 'Carreteras: SS163 Amalfitana cerrada en Tordigliano hasta el fin de la alerta.',
      source: 'Fuente: Positanonews — lee la noticia',
    },
    pt: {
      badge: 'Alerta amarelo',
      title: 'Alerta amarelo até terça-feira, 22 de dezembro, às 18:00',
      body: 'Chuva, também em aguaceiros, e risco hidrogeológico localizado na península sorrentino-amalfitana. Possíveis inundações e escoamentos: prudência na estrada e perto de cursos de água.',
      roads: 'Estradas: SS163 Amalfitana encerrada em Tordigliano até ao fim do alerta.',
      source: 'Fonte: Positanonews — lê a notícia',
    },
  },
} as const

function MeteoAlert() {
  const { lang } = useLanguage()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  if (now < Date.parse(METEO_ALERT.startsAt) || now >= Date.parse(METEO_ALERT.endsAt)) return null
  const t = METEO_ALERT.text[lang]
  return (
    <div
      role="alert"
      className="mt-3 border-2 border-ink bg-limone/70 p-3.5 shadow-[3px_3px_0_rgba(27,35,64,0.2)] sm:p-4"
    >
      <p className="inline-flex items-center gap-1.5 bg-ink px-2 py-0.5 text-[0.68rem] font-black tracking-[0.08em] text-limone uppercase">
        <AlertTriangle size={12} aria-hidden />
        {t.badge}
      </p>
      <h2 className="mt-2 font-display text-xl leading-tight font-black text-ink sm:text-2xl">
        {t.title}
      </h2>
      <p className="mt-1.5 max-w-3xl text-[0.92rem] leading-snug font-semibold text-ink">
        {t.body}
      </p>
      <p className="mt-1.5 max-w-3xl text-[0.92rem] leading-snug font-extrabold text-ink">
        {t.roads}
      </p>
      <a
        href={METEO_ALERT.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="tap mt-2.5 inline-flex items-center gap-1.5 text-[0.85rem] font-extrabold text-vermiglio underline decoration-2 underline-offset-2 hover:text-ink"
      >
        {t.source}
        <ExternalLink size={13} aria-hidden />
      </a>
    </div>
  )
}

type MeteoZone = 'tutti' | 'penisola' | 'costiera' | 'dintorni'

const PENINSULA_TOWNS = new Set([
  'Sorrento',
  'Sant’Agnello',
  'Piano di Sorrento',
  'Meta',
  'Vico Equense',
  'Sant’Agata sui Due Golfi',
  'Massa Lubrense',
])

const COAST_TOWNS = new Set(['Positano', 'Praiano', 'Amalfi', 'Tramonti'])

function zoneOf(place: string): Exclude<MeteoZone, 'tutti'> {
  if (PENINSULA_TOWNS.has(place)) return 'penisola'
  if (COAST_TOWNS.has(place)) return 'costiera'
  return 'dintorni'
}

/** Il bollettino del tempo con immagini satellitari live (EUMETSAT MTG/IR),
 *  radar pioggia (RainViewer) e schede paese per paese con collegamento
 *  diretto agli eventi di ogni località. */
export function Meteo() {
  const { state, spots, reload } = useNowWeather()
  const [zone, setZone] = useState<MeteoZone>('tutti')
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null)
  const measured = spots[0]?.time.slice(11, 16)

  const summary = useMemo(() => {
    if (spots.length === 0) return null
    let minSpot = spots[0]
    let maxSpot = spots[0]
    let windSpot = spots[0]
    const rainingSpots: NowWeather[] = []
    let townTotal = 0
    for (const s of spots) {
      townTotal += 1 + s.also.length
      if (s.temp < minSpot.temp) minSpot = s
      if (s.temp > maxSpot.temp) maxSpot = s
      if (Math.max(s.wind, s.gust) > Math.max(windSpot.wind, windSpot.gust)) windSpot = s
      if (s.rain > 0) rainingSpots.push(s)
    }
    return { minSpot, maxSpot, windSpot, rainingSpots, townTotal }
  }, [spots])

  const visibleSpots = useMemo(() => {
    if (zone === 'tutti') return spots
    return spots.filter((s) => zoneOf(s.place) === zone)
  }, [spots, zone])

  const handleSelectFromMap = (place: string) => {
    setSelectedPlace(place)
    const targetZone = zoneOf(place)
    if (zone !== 'tutti' && zone !== targetZone) setZone('tutti')
    window.requestAnimationFrame(() => {
      document.getElementById(`meteo-spot-${place}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    })
  }

  return (
    <main className="page-x mx-auto max-w-7xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-4 pb-4 sm:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
          <div>
            <p className="eyebrow">Prima di uscire di casa</p>
            <h1 className="mt-1 font-display text-[2rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[2.8rem]">
              Che tempo fa <span className="italic text-vermiglio">in penisola</span>
            </h1>
            <p className="mt-1.5 max-w-2xl text-[0.9rem] leading-snug text-ink-soft">
              Satellite meteo in diretta, radar pioggia e rilevazioni paese per paese: gradi, vento e umidità prima di mettersi in strada.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {measured && (
              <span className="hand text-[1.15rem] leading-none text-ottanio">
                rilevato alle {measured}
              </span>
            )}
            <button
              type="button"
              onClick={reload}
              className="stamp-btn tap inline-flex items-center gap-2 bg-ink px-3.5 py-2 text-[0.82rem] font-bold text-paper-hi"
            >
              <RefreshCw size={13} />
              Aggiorna
            </button>
          </div>
        </div>

        <MeteoAlert />

        {/* Riepilogo immediato a colpo d'occhio */}
        {summary && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
            <div className="border-2 border-ink bg-paper-hi p-2.5 shadow-[2px_2px_0_rgba(27,35,64,0.14)]">
              <p className="inline-flex items-center gap-1 text-[0.68rem] font-black tracking-[0.08em] text-ink-soft uppercase">
                <Thermometer size={12} className="text-vermiglio" aria-hidden />
                Temperature
              </p>
              <p className="mt-1 font-display text-xl leading-none font-black tabular-nums text-ink sm:text-2xl">
                {summary.minSpot.temp}° – {summary.maxSpot.temp}°
              </p>
              <p className="mt-1 truncate text-[0.72rem] font-semibold text-ink-soft">
                Max {summary.maxSpot.place}
              </p>
            </div>

            <div
              className={`border-2 border-ink p-2.5 shadow-[2px_2px_0_rgba(27,35,64,0.14)] ${
                summary.rainingSpots.length > 0 ? 'bg-vermiglio/10' : 'bg-paper-hi'
              }`}
            >
              <p className="inline-flex items-center gap-1 text-[0.68rem] font-black tracking-[0.08em] text-ink-soft uppercase">
                <CloudRain
                  size={12}
                  className={summary.rainingSpots.length > 0 ? 'text-vermiglio' : 'text-ottanio'}
                  aria-hidden
                />
                Pioggia
              </p>
              <p
                className={`mt-1 font-display text-lg leading-tight font-black sm:text-xl ${
                  summary.rainingSpots.length > 0 ? 'text-vermiglio' : 'text-ottanio'
                }`}
              >
                {summary.rainingSpots.length > 0
                  ? `${summary.rainingSpots.length} località`
                  : 'Asciutto'}
              </p>
              <p className="mt-1 truncate text-[0.72rem] font-semibold text-ink-soft">
                {summary.rainingSpots.length > 0
                  ? summary.rainingSpots.map((s) => s.place).join(', ')
                  : 'Nessuna pioggia adesso'}
              </p>
            </div>

            <div className="border-2 border-ink bg-paper-hi p-2.5 shadow-[2px_2px_0_rgba(27,35,64,0.14)]">
              <p className="inline-flex items-center gap-1 text-[0.68rem] font-black tracking-[0.08em] text-ink-soft uppercase">
                <Wind size={12} className="text-ottanio" aria-hidden />
                Vento max
              </p>
              <p className="mt-1 font-display text-xl leading-none font-black tabular-nums text-ink sm:text-2xl">
                {Math.max(summary.windSpot.wind, summary.windSpot.gust)} km/h
              </p>
              <p className="mt-1 truncate text-[0.72rem] font-semibold text-ink-soft">
                {summary.windSpot.place} · {windFrom(summary.windSpot.windFrom).name}
              </p>
            </div>

            <div className="border-2 border-ink bg-limone/55 p-2.5 shadow-[2px_2px_0_rgba(27,35,64,0.14)]">
              <p className="inline-flex items-center gap-1 text-[0.68rem] font-black tracking-[0.08em] text-ink uppercase">
                <MapPin size={12} className="text-vermiglio" aria-hidden />
                Stazioni live
              </p>
              <p className="mt-1 font-display text-xl leading-none font-black tabular-nums text-ink sm:text-2xl">
                {summary.townTotal} paesi
              </p>
              <p className="mt-1 truncate text-[0.72rem] font-semibold text-ink-soft">
                Aggiornamento ogni 10 min
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Satellite meteo HD, Infrarosso e Radar Pioggia */}
      <div className="mb-6">
        <Suspense
          fallback={
            <div className="h-[380px] animate-pulse border-2 border-ink bg-paper-2 p-4">
              <p className="eyebrow">Caricamento immagini satellitari…</p>
            </div>
          }
        >
          <WeatherSatelliteMap
            spots={spots}
            selectedPlace={selectedPlace}
            onSelectPlace={handleSelectFromMap}
          />
        </Suspense>
      </div>

      {/* Filtro rapido per zona + griglia paese per paese */}
      <section aria-label="Bollettino paese per paese">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-ink pb-2.5">
          <h2 className="font-display text-xl leading-none font-black text-ink sm:text-2xl">
            Bollettino paese per paese
          </h2>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Filtra per zona">
            {(
              [
                ['tutti', 'Tutti'],
                ['penisola', 'Penisola Sorrentina'],
                ['costiera', 'Costiera Amalfitana'],
                ['dintorni', 'Dintorni e Isole'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setZone(key)}
                aria-pressed={zone === key}
                className={`tap shrink-0 border-2 px-2.5 py-1 text-[0.78rem] font-extrabold whitespace-nowrap transition ${
                  zone === key
                    ? 'border-ink bg-ink text-limone shadow-[2px_2px_0_#d93a2b]'
                    : 'border-ink/30 bg-paper-hi text-ink hover:border-ink hover:bg-limone/35'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {state === 'loading' ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse border-2 border-ink/15 bg-paper-2" />
            ))}
          </div>
        ) : state === 'none' || spots.length === 0 ? (
          <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">
            Il servizio meteo non risponde in questo momento. Riprova tra poco con il pulsante
            Aggiorna.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSpots.map((spot) => (
              <SpotCard
                key={spot.place}
                spot={spot}
                highlighted={selectedPlace === spot.place}
              />
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-[0.8rem] leading-relaxed text-ink-faint">
        Dati al suolo Open-Meteo (modello ad alta risoluzione), immagini satellitari EUMETSAT Meteosat MTG/MSG e radar precipitazioni RainViewer. Quando due paesi vicini ricadono nella stessa cella, la scheda indica entrambi i nomi.
      </p>
    </main>
  )
}

function SpotCard({ spot, highlighted }: { spot: NowWeather; highlighted: boolean }) {
  const sky = skyOf(spot.code)
  const wind = windFrom(spot.windFrom)
  const raining = spot.rain > 0
  const gusty = spot.gust >= GUSTY_KMH

  return (
    <li
      id={`meteo-spot-${spot.place}`}
      className={`flex flex-col border-2 bg-paper-hi p-4 transition ${
        highlighted
          ? 'border-vermiglio shadow-[4px_4px_0_#d93a2b] ring-2 ring-limone'
          : raining
            ? 'border-vermiglio/80 shadow-[3px_3px_0_rgba(217,58,43,0.25)]'
            : 'border-ink shadow-[3px_3px_0_rgba(27,35,64,0.15)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-[1.35rem] leading-tight font-black text-ink">
            {spot.place}
          </h3>
          {spot.also.length > 0 && (
            <p className="mt-0.5 text-[0.76rem] font-semibold text-ink-soft">
              anche per {spot.also.join(' e ')}
            </p>
          )}
          <p className="mt-2 inline-flex items-center gap-1.5 text-[0.88rem] font-bold text-ink">
            <SkyIcon
              code={spot.code}
              size={19}
              className={raining ? 'text-vermiglio' : 'text-ottanio'}
            />
            <span>{sky.label}</span>
          </p>
        </div>

        <div className="shrink-0 text-right">
          <span className="font-display text-[2.6rem] leading-none font-black text-ink tabular-nums">
            {spot.temp}°
          </span>
          <span className="mt-1 block text-[0.75rem] font-semibold text-ink-soft">
            percepiti {spot.feels}°
          </span>
        </div>
      </div>

      <dl className="mt-3.5 grid grid-cols-3 gap-2 border-t border-ink/15 pt-3 text-[0.78rem]">
        <div className="bg-paper px-2 py-1.5">
          <dt className="inline-flex items-center gap-1 text-[0.66rem] font-extrabold tracking-wide text-ink-faint uppercase">
            <Wind size={11} className="text-ottanio" aria-hidden />
            Vento
          </dt>
          <dd className="mt-0.5 font-bold text-ink tabular-nums">
            {spot.wind} km/h
            <span className="block text-[0.68rem] font-semibold text-ink-soft">{wind.name}</span>
          </dd>
        </div>

        <div className="bg-paper px-2 py-1.5">
          <dt className="inline-flex items-center gap-1 text-[0.66rem] font-extrabold tracking-wide text-ink-faint uppercase">
            <Droplets size={11} className="text-ottanio" aria-hidden />
            Umidità
          </dt>
          <dd className="mt-0.5 font-bold text-ink tabular-nums">
            {spot.humidity}%
            <span className="block text-[0.68rem] font-semibold text-ink-soft">
              {spot.gust > spot.wind ? `raff. ${spot.gust}` : 'stabile'}
            </span>
          </dd>
        </div>

        <div className={`px-2 py-1.5 ${raining ? 'bg-vermiglio/10' : 'bg-paper'}`}>
          <dt className="inline-flex items-center gap-1 text-[0.66rem] font-extrabold tracking-wide text-ink-faint uppercase">
            <Umbrella size={11} className={raining ? 'text-vermiglio' : 'text-ottanio'} aria-hidden />
            Pioggia
          </dt>
          <dd className={`mt-0.5 font-bold ${raining ? 'text-vermiglio' : 'text-ink'}`}>
            {raining ? `${spot.rain} mm` : 'Asciutto'}
            <span className="block text-[0.68rem] font-semibold text-ink-soft">
              {raining ? 'ultimi 15m' : 'ora'}
            </span>
          </dd>
        </div>
      </dl>

      {gusty && (
        <p className="mt-2.5 border border-vermiglio/40 bg-vermiglio/10 px-2.5 py-1 text-[0.74rem] font-extrabold text-vermiglio">
          Raffiche fino a {spot.gust} km/h — occhio a eventi all’aperto e gazebo
        </p>
      )}

      <div className="mt-auto pt-3">
        <Link
          to={`/?luogo=${encodeURIComponent(spot.place)}`}
          className="group inline-flex items-center gap-1 text-[0.78rem] font-extrabold text-vermiglio hover:text-ink hover:underline"
        >
          <span>Eventi a {spot.place}</span>
          <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </li>
  )
}
