import { useEffect, useState } from 'react'
import { Bot, Globe2, Monitor, ShieldCheck, Smartphone } from 'lucide-react'

interface Stats {
  total: number
  countries: Array<{ code: string; count: number }>
  devices: { desktop: number; mobile: number; bot: number }
  days: Array<{ day: string; count: number }>
  periodDays: number
  unavailable?: boolean
}

const regionNames =
  typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['it'], { type: 'region' })
    : null

function countryName(code: string) {
  if (code === 'XX') return 'Nazionalità non rilevata'
  try {
    return regionNames?.of(code) ?? code
  } catch {
    return code
  }
}

function flag(code: string) {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return '🌐'
  return [...code]
    .map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)))
    .join('')
}

function percent(value: number, total: number) {
  if (!total) return '0%'
  return `${Math.round((value / total) * 100)}%`
}

export function Statistiche() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    try { const c = localStorage.getItem('sagre.stats'); if (c) setStats(JSON.parse(c)) } catch { /* cache assente */ }
    fetch('/api/stats')
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status))
        return (await response.json()) as Stats
      })
      .then((data) => {
        if (!alive) return
        if (data.unavailable) { setError(true); return }
        setStats(data)
        try { localStorage.setItem('sagre.stats', JSON.stringify(data)) } catch { /* archivio pieno */ }
      })
      .catch(() => {
        if (alive) setError(true)
      })
    return () => {
      alive = false
    }
  }, [])

  const maxCountry = Math.max(1, ...(stats?.countries.map((c) => c.count) ?? []))
  const deviceCards = stats
    ? [
        {
          key: 'mobile',
          label: 'Mobile',
          detail: 'Telefono e tablet',
          count: stats.devices.mobile,
          icon: <Smartphone size={24} />,
        },
        {
          key: 'desktop',
          label: 'Desktop',
          detail: 'Computer',
          count: stats.devices.desktop,
          icon: <Monitor size={24} />,
        },
        {
          key: 'bot',
          label: 'Bot',
          detail: 'Motori di ricerca e anteprime social',
          count: stats.devices.bot,
          icon: <Bot size={24} />,
        },
      ]
    : []

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="eyebrow">Da dove ci guardano</p>
      <h1 className="mt-2 font-display text-4xl leading-none font-black text-ink sm:text-6xl">
        Statistiche del cartellone
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-soft sm:text-lg">
        Solo nazionalità e tipo di accesso degli ultimi 30 giorni: niente città,
        niente nomi, niente indirizzi IP salvati e niente cookie di tracciamento.
      </p>

      {error && !stats ? (
        <section className="ink-box mt-8 p-5">
          <h2 className="font-display text-2xl font-extrabold">Contatori in attivazione</h2>
          <p className="mt-2 text-ink-soft">
            La pagina è pronta, ma il servizio delle statistiche non risponde ancora.
            Riprova tra poco: il cartellone degli eventi non ne risente.
          </p>
        </section>
      ) : !stats ? (
        <p className="mt-10 animate-pulse font-display text-xl font-bold text-ink-soft">
          Conto le aperture…
        </p>
      ) : (
        <>
          <section className="mt-8 grid gap-3 sm:grid-cols-3" aria-label="Accessi per dispositivo">
            {deviceCards.map((card) => (
              <article key={card.key} className="ink-box p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">{card.label}</p>
                    <p className="mt-2 font-display text-4xl font-black text-ink">{card.count}</p>
                    <p className="mt-1 text-sm text-ink-soft">{card.detail}</p>
                  </div>
                  <span className="text-vermiglio">{card.icon}</span>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className="h-full bg-vermiglio"
                    style={{ width: percent(card.count, stats.total) }}
                  />
                </div>
                <p className="mt-2 text-sm font-bold text-ink">
                  {percent(card.count, stats.total)} delle aperture
                </p>
              </article>
            ))}
          </section>

          <section className="ink-box mt-6 p-5 sm:p-7" aria-labelledby="nazionalita">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Solo il Paese, mai la posizione precisa</p>
                <h2 id="nazionalita" className="mt-1 flex items-center gap-2 font-display text-3xl font-black">
                  <Globe2 size={26} className="text-ottanio" /> Nazionalità
                </h2>
              </div>
              <p className="font-display text-xl font-extrabold">
                {stats.total} aperture · {stats.periodDays} giorni
              </p>
            </div>

            {stats.countries.length === 0 ? (
              <p className="mt-5 text-ink-soft">
                Ancora nessuna apertura registrata: i contatori partono da quando questa
                pagina viene pubblicata.
              </p>
            ) : (
              <ul className="mt-6 space-y-4">
                {stats.countries.map((country) => (
                  <li key={country.code}>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 truncate font-bold text-ink">
                        <span className="mr-2" aria-hidden>{flag(country.code)}</span>
                        {countryName(country.code)}
                        <span className="ml-2 text-xs font-semibold tracking-wider text-ink-faint">
                          {country.code}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm text-ink-soft">
                        <strong className="text-ink">{country.count}</strong>{' '}
                        · {percent(country.count, stats.total)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/10">
                      <div
                        className="h-full bg-ottanio"
                        style={{ width: `${Math.max(2, (country.count / maxCountry) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-6 flex gap-3 border border-ink/15 bg-paper-hi p-5 text-sm leading-relaxed text-ink-soft">
            <ShieldCheck className="mt-0.5 shrink-0 text-ottanio" size={22} />
            <p>
              <strong className="text-ink">Privacy:</strong> ogni apertura viene ridotta
              subito a tre dati aggregati — giorno, Paese e desktop/mobile/bot. Non
              conserviamo IP, città, cronologia, nome o identificativi del visitatore.
              Una sessione del browser viene contata una sola volta.
            </p>
          </section>
        </>
      )}
    </main>
  )
}
