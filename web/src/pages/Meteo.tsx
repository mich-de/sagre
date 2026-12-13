import { Droplets, RefreshCw, Umbrella, Wind } from 'lucide-react'
import { useNowWeather } from '../hooks/useNowWeather'
import { SkyIcon } from '../components/SkyIcon'
import { GUSTY_KMH, skyOf, windFrom, type NowWeather } from '../lib/weather'

/** Il bollettino del tempo, in una sezione sua: paese per paese, con tutti
 *  i numeri scritti in chiaro. In home stava in una striscia scorrevole e
 *  non si leggeva; qui è una tabella da giornale di paese, una riga per
 *  posto, senza schede da template. */
export function Meteo() {
  const { state, spots, reload } = useNowWeather()
  const measured = spots[0]?.time.slice(11, 16)

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Prima di uscire di casa</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-[2.6rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.8rem]">
            Che tempo fa <span className="italic text-vermiglio">in penisola</span>
          </h1>
          <button
            onClick={reload}
            className="stamp-btn tap inline-flex items-center gap-2 bg-ink px-4 py-2.5 text-[0.85rem] font-bold text-paper-hi"
          >
            <RefreshCw size={13} />
            Aggiorna
          </button>
        </div>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
          Il tempo di adesso, paese per paese: gradi veri e percepiti, vento, umidità e
          pioggia. Perché una sagra in piazza con l’acqua è un’altra cosa.
        </p>
        {measured && (
          <p className="hand mt-3 text-[1.35rem] leading-tight text-ottanio">
            rilevato alle {measured} · si aggiorna da sé ogni dieci minuti
          </p>
        )}
      </section>

      {state === 'loading' ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse bg-paper-2" />
          ))}
        </div>
      ) : state === 'none' || spots.length === 0 ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">
          Il servizio meteo non risponde in questo momento. Riprova tra poco con il pulsante
          Aggiorna.
        </p>
      ) : (
        <ul className="border-t-2 border-ink">
          {spots.map((spot) => (
            <SpotRow key={spot.place} spot={spot} />
          ))}
        </ul>
      )}

      <p className="mt-5 text-[0.8rem] leading-relaxed text-ink-faint">
        Dati Open-Meteo. Quando due paesi vicini ricadono nella stessa misura, la riga lo
        dice: nessun nome sparisce e nessun numero è inventato.
      </p>
    </main>
  )
}

function SpotRow({ spot }: { spot: NowWeather }) {
  const sky = skyOf(spot.code)
  const wind = windFrom(spot.windFrom)
  const raining = spot.rain > 0
  const gusty = spot.gust >= GUSTY_KMH

  return (
    <li className="border-b border-ink/15 py-5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="font-display text-[1.6rem] leading-tight font-black text-ink sm:text-3xl">
            {spot.place}
          </h2>
          {spot.also.length > 0 && (
            <p className="mt-0.5 text-[0.88rem] text-ink-soft">
              stessa misura per {spot.also.join(' e ')}
            </p>
          )}
          <p className="mt-1.5 flex items-center gap-2 text-[0.95rem] font-semibold text-ink-soft">
            <SkyIcon
              code={spot.code}
              size={20}
              className={raining ? 'text-vermiglio' : 'text-ottanio'}
            />
            {sky.label}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <span className="font-display text-[3.2rem] leading-none font-black text-ink tabular-nums sm:text-[3.8rem]">
            {spot.temp}°
          </span>
          <span className="mt-1 block text-[0.85rem] font-semibold text-ink-soft">
            percepiti {spot.feels}°
          </span>
        </div>
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-[0.92rem] text-ink-soft">
        <span className="inline-flex items-baseline gap-1.5">
          <Wind size={14} className="translate-y-0.5 text-ottanio" aria-hidden />
          <dt className="font-bold text-ink">Vento</dt>
          <dd>
            {wind.name} {spot.wind} km/h
            {spot.gust > spot.wind ? `, raffiche ${spot.gust}` : ''}
            {gusty ? ' — occhio ai gazebo' : ''}
          </dd>
        </span>
        <span className="inline-flex items-baseline gap-1.5">
          <Droplets size={14} className="translate-y-0.5 text-ottanio" aria-hidden />
          <dt className="font-bold text-ink">Umidità</dt>
          <dd>{spot.humidity}%</dd>
        </span>
        <span className="inline-flex items-baseline gap-1.5">
          <Umbrella
            size={14}
            className={`translate-y-0.5 ${raining ? 'text-vermiglio' : 'text-ottanio'}`}
            aria-hidden
          />
          <dt className="font-bold text-ink">Pioggia</dt>
          <dd className={raining ? 'font-bold text-vermiglio' : undefined}>
            {raining ? `${spot.rain} mm nell’ultimo quarto d’ora` : 'niente, per ora'}
          </dd>
        </span>
      </dl>
    </li>
  )
}
