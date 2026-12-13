import { useEffect, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { loadStats, type DayStats } from '../../lib/analytics'

function top(map: Record<string, number>, n = 8) {
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, n)
}

export function StatsPanel() {
  const [days, setDays] = useState<DayStats[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    loadStats(30).then(setDays).catch(() => setError(true))
  }, [])

  const views = days?.reduce((s, d) => s + d.views, 0) ?? 0
  const visits = days?.reduce((s, d) => s + d.visits, 0) ?? 0
  const sources: Record<string, number> = {}
  const pages: Record<string, number> = {}
  for (const d of days ?? []) {
    for (const [k, v] of Object.entries(d.sources)) sources[k] = (sources[k] ?? 0) + v
    for (const [k, v] of Object.entries(d.pages)) pages[k] = (pages[k] ?? 0) + v
  }
  const maxDay = Math.max(1, ...(days ?? []).map((d) => d.views))

  return (
    <section className="ink-box mb-5 p-4">
      <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-ink">
        <BarChart3 size={18} /> Statistiche visite
      </h2>
      <p className="mt-1 text-xs text-ink-soft">
        Contatori anonimi senza cookie: visite, pagine viste e provenienza (Instagram, Google, diretto…).
      </p>
      {error ? (
        <p className="mt-3 text-sm text-ink">
          Statistiche non ancora attive: vanno pubblicate le nuove regole Firestore
          (Firebase Console → Firestore → Regole, incolla <code>firestore.rules</code> del repo).
        </p>
      ) : !days ? (
        <p className="mt-3 animate-pulse text-sm text-ink-soft">Caricamento…</p>
      ) : days.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">Nessuna visita registrata finora: i contatori partono da oggi.</p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="border border-ink/10 bg-paper-hi p-3">
              <dt className="eyebrow">Visite (30 gg)</dt>
              <dd className="font-display text-2xl font-extrabold text-ink">{visits}</dd>
            </div>
            <div className="border border-ink/10 bg-paper-hi p-3">
              <dt className="eyebrow">Pagine viste</dt>
              <dd className="font-display text-2xl font-extrabold text-ink">{views}</dd>
            </div>
            <div className="border border-ink/10 bg-paper-hi p-3">
              <dt className="eyebrow">Oggi</dt>
              <dd className="font-display text-2xl font-extrabold text-ink">{days[0]?.visits ?? 0} visite</dd>
            </div>
            <div className="border border-ink/10 bg-paper-hi p-3">
              <dt className="eyebrow">Giorni registrati</dt>
              <dd className="font-display text-2xl font-extrabold text-ink">{days.length}</dd>
            </div>
          </dl>

          <div className="mt-4 flex h-24 items-end gap-1" aria-label="Pagine viste per giorno">
            {[...days].reverse().map((d) => (
              <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div
                  className="w-full bg-vermiglio/80"
                  style={{ height: `${Math.max(4, (d.views / maxDay) * 72)}px` }}
                  title={`${d.day}: ${d.visits} visite, ${d.views} pagine`}
                />
                <span className="text-[0.55rem] text-ink-faint">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="eyebrow mb-2">Da dove arrivano</h3>
              <ul className="space-y-1 text-sm text-ink">
                {top(sources).map(([k, v]) => (
                  <li key={k} className="flex justify-between border-b border-ink/5 pb-1">
                    <span>{k}</span><strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="eyebrow mb-2">Pagine più viste</h3>
              <ul className="space-y-1 text-sm text-ink">
                {top(pages).map(([k, v]) => (
                  <li key={k} className="flex justify-between border-b border-ink/5 pb-1">
                    <span>{k}</span><strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
