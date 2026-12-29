/** Configurazione delle fonti (web/data/fonti.json): profili, siti e
 *  raggruppamenti. La legge la pagina Fonti; la modifica l'admin CSV.
 *  Se il file manca o non risponde, la pagina resta viva con gli eventi. */
import { fontiJsonUrls } from './dataSource'

export type FontiCategory =
  | 'comuni'
  | 'comunita'
  | 'hotel-locali'
  | 'organizzatori'
  | 'portali'
  | 'siti'
  | 'profili'

export type FontiPlatform = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'whatsapp' | 'web'

export const FONTI_CATEGORIES: FontiCategory[] = [
  'comuni',
  'comunita',
  'hotel-locali',
  'organizzatori',
  'portali',
  'siti',
  'profili',
]

export const FONTI_CATEGORY_LABELS: Record<FontiCategory, string> = {
  comuni: 'Comuni ed enti',
  comunita: 'Pro loco, forum e parrocchie',
  'hotel-locali': 'Hotel, ristoranti e locali',
  organizzatori: 'Organizzatori, artisti e feste',
  portali: 'Portali e giornali locali',
  siti: 'Siti ufficiali',
  profili: 'Altri profili social',
}

export const FONTI_PLATFORMS: FontiPlatform[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'whatsapp', 'web']

export interface FontiSourceConfig {
  id: string
  name: string
  detail?: string
  category: FontiCategory
  platform: FontiPlatform
  handle?: string
  url?: string
  town?: string
  keywords?: string
  label?: string
  linkByName?: boolean
  /** Scheda Fonti esplicita: canali con lo stesso gruppo restano insieme
   *  e non si fondono con altre schede per dominio/token comuni. */
  group?: string
}

export interface FontiAliasConfig {
  tokens: string[]
  name: string
  category?: FontiCategory
  town?: string
  query?: string
}

export interface FontiConfig {
  version: number
  sources: FontiSourceConfig[]
  aliases: FontiAliasConfig[]
}

export const EMPTY_FONTI_CONFIG: FontiConfig = { version: 1, sources: [], aliases: [] }

function isFontiConfig(value: unknown): value is FontiConfig {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<FontiConfig>
  return Array.isArray(v.sources) && Array.isArray(v.aliases)
}

export function parseFontiConfig(text: string): FontiConfig | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (!isFontiConfig(parsed)) return null
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      sources: parsed.sources.filter((s) => s && typeof s === 'object' && FONTI_PLATFORMS.includes(s.platform)),
      aliases: parsed.aliases.filter((a) => a && typeof a === 'object' && Array.isArray(a.tokens)),
    }
  } catch {
    return null
  }
}

/** Prova gli indirizzi in ordine (GitHub prima, copia locale dopo). */
export async function loadFontiConfig(): Promise<FontiConfig> {
  for (const url of fontiJsonUrls()) {
    try {
      const res = await fetch(url, { cache: 'no-cache' })
      if (!res.ok) continue
      const config = parseFontiConfig(await res.text())
      if (config) return config
    } catch {
      /* prova il prossimo indirizzo */
    }
  }
  return EMPTY_FONTI_CONFIG
}

export function platformProfileUrl(platform: FontiPlatform, handle: string): string {
  const clean = handle.replace(/^@+/, '')
  switch (platform) {
    case 'facebook':
      return `https://www.facebook.com/${clean}/`
    case 'tiktok':
      return `https://www.tiktok.com/@${clean}`
    case 'youtube':
      return `https://www.youtube.com/@${clean}`
    case 'instagram':
      return `https://www.instagram.com/${clean}/`
    case 'whatsapp':
      return `https://www.whatsapp.com/channel/${clean}`
    default:
      return clean
  }
}
