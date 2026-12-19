import { donateJsonUrls, userAppLatestUrls } from './dataSource'

export interface DonateLinks {
  revolut: string
  paypal: string
  buymeacoffee: string
}

export const EMPTY_DONATE_LINKS: DonateLinks = {
  revolut: 'https://revolut.me/micdeangelis',
  paypal: '',
  buymeacoffee: '',
}

export interface UserAppRelease {
  versionName: string
  apkUrl: string
  notes: string
}

export const FALLBACK_USER_APP: UserAppRelease = {
  versionName: '1.3.0',
  apkUrl: 'https://github.com/mich-de/sagre/releases/download/app-v1.3.0/yammit-1.3.0.apk',
  notes: '',
}

function cleanHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' ? parsed.toString() : ''
  } catch {
    return ''
  }
}

let cachedDonate: DonateLinks | null = null

export async function fetchDonateLinks(): Promise<DonateLinks> {
  if (cachedDonate) return cachedDonate
  for (const url of donateJsonUrls()) {
    try {
      const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`)
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      const links: DonateLinks = {
        revolut: cleanHttpsUrl(data.revolut),
        paypal: cleanHttpsUrl(data.paypal),
        buymeacoffee: cleanHttpsUrl(data.buymeacoffee),
      }
      cachedDonate = links
      return links
    } catch {
      // Prova l'origine successiva
    }
  }
  return EMPTY_DONATE_LINKS
}

let cachedRelease: UserAppRelease | null = null

export async function fetchUserAppRelease(): Promise<UserAppRelease> {
  if (cachedRelease) return cachedRelease
  for (const url of userAppLatestUrls()) {
    try {
      const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`)
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      const apkUrl = cleanHttpsUrl(data.apkUrl)
      const versionName = typeof data.versionName === 'string' ? data.versionName.trim() : ''
      const notes = typeof data.notes === 'string' ? data.notes.trim() : ''
      if (apkUrl && versionName) {
        cachedRelease = { versionName, apkUrl, notes }
        return cachedRelease
      }
    } catch {
      // Prova l'origine successiva
    }
  }
  return FALLBACK_USER_APP
}
