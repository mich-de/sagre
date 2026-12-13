import { collection, doc, getDocs, increment, limit, orderBy, query, setDoc } from 'firebase/firestore'
import { db } from './firebase'

/* Contatori anonimi, senza cookie e senza dati personali:
   un documento al giorno con visite, pagine viste e provenienza
   (dominio referrer o utm_source). Nessun IP, nessun identificativo. */

const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function sourceKey(): string {
  const utm = new URLSearchParams(window.location.search).get('utm_source')
    || new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('utm_source')
  if (utm) return utm.toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40) || 'diretto'
  if (!document.referrer) return 'diretto'
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '')
    if (host === window.location.hostname) return 'diretto'
    return host.slice(0, 60)
  } catch {
    return 'diretto'
  }
}

let tracked = ''

export function trackPageView(path: string) {
  if (path.startsWith('/admin')) return
  const key = `${dayKey()}:${path}`
  if (tracked === key) return
  tracked = key
  const isNewVisit = !sessionStorage.getItem('sagre-visit')
  sessionStorage.setItem('sagre-visit', '1')
  const src = sourceKey()
  setDoc(
    doc(db, 'analytics_daily', dayKey()),
    {
      views: increment(1),
      visits: increment(isNewVisit ? 1 : 0),
      sources: { [src]: increment(isNewVisit ? 1 : 0) },
      pages: { [path.replace(/[^a-z0-9/-]/gi, '').slice(0, 40) || '/']: increment(1) },
    },
    { merge: true },
  ).catch(() => { /* regole non ancora pubblicate o offline: il sito non si rompe */ })
}

export interface DayStats {
  day: string
  views: number
  visits: number
  sources: Record<string, number>
  pages: Record<string, number>
}

export async function loadStats(days = 30): Promise<DayStats[]> {
  const q = query(collection(db, 'analytics_daily'), orderBy('__name__', 'desc'), limit(days))
  const snap = await getDocs(q)
  return snap.docs.map((d) => {
    const v = d.data() as Partial<DayStats>
    return {
      day: d.id,
      views: v.views ?? 0,
      visits: v.visits ?? 0,
      sources: v.sources ?? {},
      pages: v.pages ?? {},
    }
  })
}
