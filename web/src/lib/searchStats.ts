import { useEffect } from 'react'

export type SearchArea = 'eventi' | 'paesi' | 'fonti'

function sourceLabels() {
  const params = new URLSearchParams(window.location.search)
  const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '')
  const label = (name: string) => params.get(name) || hashParams.get(name) || ''
  return {
    referrer: document.referrer || '',
    utmSource: label('utm_source'),
    utmMedium: label('utm_medium'),
    ref: label('ref') || label('src'),
  }
}

/** Registra solo la parola cercata, in forma aggregata e una volta per
 *  sessione: niente identificativi, niente collegamento alla visita. */
export function useSearchStats(area: SearchArea, query: string) {
  useEffect(() => {
    const term = query.trim().replace(/\s+/g, ' ').toLowerCase()
    if (term.length < 3 || term.length > 60) return
    if (window.location.hostname.endsWith('github.io')) return
    const timer = window.setTimeout(() => {
      try {
        const key = `sagre-search-${area}-${term}`
        if (sessionStorage.getItem(key)) return
        sessionStorage.setItem(key, '1')
      } catch {
        return
      }
      fetch('/api/stats', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'search', area, term, ...sourceLabels() }),
      }).catch(() => {})
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [area, query])
}
