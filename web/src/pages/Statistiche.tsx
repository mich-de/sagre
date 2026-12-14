import { useEffect, useState } from 'react'
import { Bot, Compass, Globe2, Link2, Monitor, Search, Share2, ShieldCheck, Smartphone, Sparkles } from 'lucide-react'

interface Stats {
  total: number
  countries: Array<{ code: string; count: number }>
  devices: { desktop: number; mobile: number; bot: number }
  sources?: Array<{ code: string; count: number }>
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

type SourceGroup = 'motori' | 'social' | 'diretto' | 'altri' | 'ai'
const SOURCE_META: Record<string, { label: string; group: SourceGroup }> = {
  google: { label: 'Google', group: 'motori' },
  'google-news': { label: 'Google News / Discover', group: 'motori' },
  'google-maps': { label: 'Google Maps', group: 'motori' },
  bing: { label: 'Bing', group: 'motori' },
  duckduckgo: { label: 'DuckDuckGo', group: 'motori' },
  yahoo: { label: 'Yahoo', group: 'motori' },
  ecosia: { label: 'Ecosia', group: 'motori' },
  brave: { label: 'Brave Search', group: 'motori' },
  yandex: { label: 'Yandex', group: 'motori' },
  baidu: { label: 'Baidu', group: 'motori' },
  qwant: { label: 'Qwant', group: 'motori' },
  startpage: { label: 'Startpage', group: 'motori' },
  mojeek: { label: 'Mojeek', group: 'motori' },
  motore: { label: 'Motore di ricerca (non precisato)', group: 'motori' },
  instagram: { label: 'Instagram', group: 'social' },
  facebook: { label: 'Facebook / Messenger', group: 'social' },
  whatsapp: { label: 'WhatsApp', group: 'social' },
  telegram: { label: 'Telegram', group: 'social' },
  tiktok: { label: 'TikTok', group: 'social' },
  youtube: { label: 'YouTube', group: 'social' },
  x: { label: 'X (Twitter)', group: 'social' },
  linkedin: { label: 'LinkedIn', group: 'social' },
  pinterest: { label: 'Pinterest', group: 'social' },
  threads: { label: 'Threads', group: 'social' },
  reddit: { label: 'Reddit', group: 'social' },
  snapchat: { label: 'Snapchat', group: 'social' },
  discord: { label: 'Discord', group: 'social' },
  social: { label: 'Social (non precisato)', group: 'social' },
  chatgpt: { label: 'ChatGPT', group: 'ai' },
  perplexity: { label: 'Perplexity', group: 'ai' },
  gemini: { label: 'Gemini', group: 'ai' },
  copilot: { label: 'Copilot', group: 'ai' },
  claude: { label: 'Claude', group: 'ai' },
  diretto: { label: 'Diretto / app / link condiviso', group: 'diretto' },
  'altro-sito': { label: 'Altri siti web', group: 'altri' },
  email: { label: 'Email / newsletter', group: 'altri' },
  qr: { label: 'QR code', group: 'altri' },
  campagna: { label: 'Link con etichetta (campagna)', group: 'altri' },
  'non-rilevata': { label: 'Non rilevata (prima di oggi)', group: 'altri' },
}
const GROUP_META: Array<{ key: SourceGroup; label: string; detail: string }> = [
  { key: 'motori', label: 'Motori di ricerca', detail: 'Google, Bing, DuckDuckGo…' },
  { key: 'social', label: 'Social e messaggi', detail: 'Instagram, Facebook, WhatsApp…' },
  { key: 'diretto', label: 'Diretto / app', detail: 'Link digitato, preferito o app che nasconde la provenienza' },
  { key: 'ai', label: 'Assistenti AI', detail: 'ChatGPT, Perplexity, Gemini…' },
  { key: 'altri', label: 'Altro', detail: 'Altri siti, email, QR, non rilevata' },
]
function sourceMeta(code: string) {
  return SOURCE_META[code] ?? { label: code, group: 'altri' as SourceGroup }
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
  const sources = stats?.sources ?? []
  const maxSource = Math.max(1, ...sources.map((x) => x.count))
  const groupCounts = GROUP_META.map((g) => ({
    ...g,
    count: sources.filter((x) => sourceMeta(x.code).group === g.key)
      .reduce((sum, x) => sum + x.count, 0),
  }))
  const groupIcon = (key: SourceGroup) =>
    key === 'motori' ? <Search size={22} /> :
    key === 'social' ? <Share2 size={22} /> :
    key === 'diretto' ? <Compass size={22} /> :
    key === 'ai' ? <Sparkles size={22} /> : <Link2 size={22} />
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
        Nazionalità, tipo di accesso e provenienza (motore di ricerca, social,
        diretto) degli ultimi 30 giorni: niente città, niente nomi, niente
        indirizzi IP salvati e niente cookie di tracciamento.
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


          <section className="ink-box mt-6 p-5 sm:p-7" aria-labelledby="provenienza">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Motori di ricerca, social o link diretto</p>
                <h2 id="provenienza" className="mt-1 flex items-center gap-2 font-display text-3xl font-black">
                  <Share2 size={26} className="text-vermiglio" /> Da dove arrivano
                </h2>
              </div>
              <p className="font-display text-xl font-extrabold">
                {stats.total} aperture · {stats.periodDays} giorni
              </p>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {groupCounts.map((g) => (
                <article key={g.key} className="border border-ink/15 bg-paper-hi p-4">
                  <span className="text-vermiglio">{groupIcon(g.key)}</span>
                  <p className="mt-2 font-display text-3xl font-black text-ink">{g.count}</p>
                  <p className="font-bold text-ink">{g.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{g.detail}</p>
                  <p className="mt-2 text-sm font-bold text-ink">{percent(g.count, stats.total)}</p>
                </article>
              ))}
            </div>

            {sources.length === 0 ? (
              <p className="mt-5 text-ink-soft">
                La provenienza viene registrata da ora: le prime voci compaiono
                con le prossime aperture del sito.
              </p>
            ) : (
              <ul className="mt-6 space-y-4">
                {sources.map((source) => (
                  <li key={source.code}>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 truncate font-bold text-ink">
                        {sourceMeta(source.code).label}
                        <span className="ml-2 text-xs font-semibold tracking-wider text-ink-faint">
                          {GROUP_META.find((g) => g.key === sourceMeta(source.code).group)?.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm text-ink-soft">
                        <strong className="text-ink">{source.count}</strong>{' '}
                        · {percent(source.count, stats.total)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/10">
                      <div
                        className="h-full bg-vermiglio"
                        style={{ width: `${Math.max(2, (source.count / maxSource) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-5 text-sm leading-relaxed text-ink-soft">
              Nota: WhatsApp e Instagram, aperti dalle app, spesso non dicono da
              dove arriva il clic e finiscono in «Diretto / app». Per distinguerli,
              condividi il link con un’etichetta, es.{' '}
              <code className="break-all font-semibold text-ink">?utm_source=whatsapp</code>{' '}
              oppure <code className="break-all font-semibold text-ink">?utm_source=instagram</code>{' '}
              in fondo all’indirizzo del sito o della scheda evento.
            </p>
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
              subito a quattro dati aggregati — giorno, Paese, desktop/mobile/bot e
              fonte di provenienza classificata (es. Google, Instagram, diretto).
              L’indirizzo completo della pagina di provenienza non viene salvato, e
              non conserviamo IP, città, cronologia, nome o identificativi del visitatore.
              Una sessione del browser viene contata una sola volta.
            </p>
          </section>
        </>
      )}
    </main>
  )
}
