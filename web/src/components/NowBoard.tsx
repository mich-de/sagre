import { RefreshCw, Umbrella, Wind } from 'lucide-react'
import { useNowWeather } from '../hooks/useNowWeather'
import { SkyIcon } from './SkyIcon'
import { GUSTY_KMH, skyOf, type NowWeather } from '../lib/weather'

/* Il tempo di adesso, in una riga sola che scorre: paese, cielo, gradi.
 * Prima era una griglia di dodici schede alte mezzo schermo e spingeva le
 * feste in basso; chi apre il cartellone vuole sapere se serve l'ombrello,
 * non leggere un bollettino. Vento e pioggia compaiono solo quando contano.
 * Tutta la striscia è `no-print`: su carta il tempo di adesso è falso entro
 * un'ora. */
export function NowBoard() {
  const { state, spots, reload } = useNowWeather()

  if (state === 'none') return null

  if (state === 'loading') {
    return (
      <section className="no-print mb-8" aria-hidden>
        <div className="h-11 animate-pulse border-y border-ink/20 bg-paper-2" />
      </section>
    )
  }

  const measured = spots[0]?.time.slice(11, 16)

  return (
    <section className="no-print mb-8 animate-ink-rise" aria-label="Che tempo fa adesso">
      <div className="flex items-center gap-3 border-y border-ink/25 bg-paper-hi/80 py-1.5 pr-1.5 pl-3">
        <span className="eyebrow shrink-0">
          Adesso{measured ? <span className="text-ink-faint"> · {measured}</span> : null}
        </span>
        <ul className="no-scrollbar flex min-w-0 flex-1 items-center gap-x-5 overflow-x-auto overscroll-x-contain py-1">
          {spots.map((spot) => (
            <Spot key={spot.place} spot={spot} />
          ))}
        </ul>
        <button
          onClick={reload}
          aria-label="Richiedi il tempo di adesso"
          title="Richiedi il tempo di adesso"
          className="tap group shrink-0 p-2 text-ink-soft transition hover:text-ink"
        >
          <RefreshCw size={13} className="transition-transform group-hover:rotate-180" />
        </button>
      </div>
      <p className="mt-1.5 text-[0.72rem] text-ink-faint">
        Tempo paese per paese (Open-Meteo), si aggiorna da sé ogni dieci minuti.
      </p>
    </section>
  )
}

function Spot({ spot }: { spot: NowWeather }) {
  const sky = skyOf(spot.code)
  const raining = spot.rain > 0
  const gusty = spot.gust >= GUSTY_KMH
  const names = [spot.place, ...spot.also].join(' · ')
  return (
    <li
      className="flex shrink-0 items-center gap-1.5 whitespace-nowrap"
      title={`${names}: ${sky.label}, ${spot.temp}°${Math.abs(spot.feels - spot.temp) >= 2 ? `, percepiti ${spot.feels}°` : ''}, vento ${spot.wind} km/h, raffiche ${spot.gust}, umidità ${spot.humidity}%`}
    >
      <span className="text-[0.85rem] font-bold text-ink">{spot.place}</span>
      {spot.also.length > 0 && (
        <span className="text-[0.72rem] text-ink-faint">+{spot.also.length}</span>
      )}
      <SkyIcon code={spot.code} size={16} className={raining ? 'text-vermiglio' : 'text-ottanio'} />
      <span className="font-display text-[1.05rem] leading-none font-black text-ink tabular-nums">
        {spot.temp}°
      </span>
      {raining && (
        <span className="flex items-center gap-0.5 text-[0.75rem] font-bold text-vermiglio">
          <Umbrella size={11} />
          {spot.rain} mm
        </span>
      )}
      {gusty && !raining && (
        <span className="flex items-center gap-0.5 text-[0.75rem] font-bold text-vermiglio">
          <Wind size={11} />
          raffiche {spot.gust}
        </span>
      )}
    </li>
  )
}
