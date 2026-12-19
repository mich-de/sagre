/* Dati da GitHub, codice da Vercel.
 *
 * I CSV e le locandine vivono nel repo: ogni push aggiorna GitHub Pages
 * senza limiti, mentre Vercel (piano gratuito) blocca dopo 100 deploy al
 * giorno. Quindi sul dominio Vercel — e nell'app Android, che lo carica —
 * gli eventi si leggono a runtime dal mirror GitHub Pages, sempre fresco;
 * la copia locale resta come riserva se GitHub non risponde. Sul mirror
 * stesso e in locale si legge la copia locale, senza giri cross-origin.
 * Vercel si redeploya solo per il codice (vedi scripts/vercel-ignore.sh),
 * più un deploy raggruppato periodico per pagine SEO/anteprime. */

export const GITHUB_SITE = 'https://mich-de.github.io/sagre/'

/** Indirizzo pubblico del feed calendario: brandizzato, ma servito in
 *  rewrite da GitHub Pages (vedi web/vercel.json), così resta aggiornato
 *  a ogni push dati senza deploy Vercel. I vecchi abbonati all'indirizzo
 *  GitHub continuano a funzionare: quel file resta generato e pubblicato. */
export const ICS_FEED_URL = 'https://yammit.app/data/eventi.ics'

export function readsGithubData(hostname: string = window.location.hostname): boolean {
  return hostname !== 'mich-de.github.io' && hostname !== 'localhost' && hostname !== '127.0.0.1'
}

/** Ordine di lettura di events.json: GitHub prima (fresco), locale riserva. */
export function eventsJsonUrls(
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string[] {
  const local = `${baseUrl}data/events.json`
  return readsGithubData(hostname) ? [`${GITHUB_SITE}data/events.json`, local] : [local]
}

/** Feed ICS da sottoscrivere: indirizzo yammit.app, contenuto GitHub sempre aggiornato. */
export function icsFeedUrl(
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
  origin: string = window.location.origin,
): string {
  return readsGithubData(hostname)
    ? ICS_FEED_URL
    : new URL(`${baseUrl}data/eventi.ics`, origin).toString()
}

const POSTER_PATH = /^(?:https:\/\/mich-de\.github\.io\/sagre\/|\/sagre\/|\/)?(posters\/[^?#]+)(\?[^#]*)?/

/** Locandina del repo (`posters/…`, anche vecchio `.svg`) sull'origine che
 *  la ha aggiornata: GitHub Pages fuori dal mirror, locale sul mirror.
 *  URL esterni (Firestore dataUrl, siti ufficiali) passano intatti. */
export function posterUrl(
  url: string,
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string {
  const m = url.match(POSTER_PATH)
  if (!m) return url
  const path = m[1].replace(/\.svg$/, '.webp')
  const base = readsGithubData(hostname) ? GITHUB_SITE : baseUrl
  return `${base}${path}${m[2] ?? ''}`
}

/** events.json valido: lista non vuota di eventi con id/titolo/inizio. */
export function isValidEvents(data: unknown): boolean {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every(
      (e) =>
        e !== null &&
        typeof e === 'object' &&
        typeof (e as { id?: unknown }).id === 'string' &&
        typeof (e as { title?: unknown }).title === 'string' &&
        typeof (e as { start?: unknown }).start === 'string',
    )
  )
}

/** Traduzioni contenuti per lingua+mese: il sito scarica solo la lingua
 *  selezionata e i mesi degli eventi in corso/futuri. GitHub prima. */
export function translationUrls(
  lang: string,
  month: string,
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string[] {
  const path = `data/i18n/${lang}/${month}.json`
  const local = `${baseUrl}${path}`
  return readsGithubData(hostname) ? [`${GITHUB_SITE}${path}`, local] : [local]
}

/** Changelog novità sito/app, stessa logica dati da GitHub. */
export function changelogUrl(
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string[] {
  const local = `${baseUrl}data/changelog.json`
  return readsGithubData(hostname) ? [`${GITHUB_SITE}data/changelog.json`, local] : [local]
}

/** Elenco fonti e raggruppamenti editabile dall'admin, stessa logica dati da GitHub. */
export function fontiJsonUrls(
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string[] {
  const local = `${baseUrl}data/fonti.json`
  return readsGithubData(hostname) ? [`${GITHUB_SITE}data/fonti.json`, local] : [local]
}

const RAW_GITHUB = 'https://raw.githubusercontent.com/mich-de/sagre/main/'

/** Link donazioni "Offrimi un caffè" (Revolut, PayPal, Buy Me a Coffee). */
export function donateJsonUrls(
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string[] {
  const local = `${baseUrl}data/donate.json`
  return readsGithubData(hostname)
    ? [`${RAW_GITHUB}web/data/donate.json`, `${GITHUB_SITE}data/donate.json`, local]
    : [local, `${RAW_GITHUB}web/data/donate.json`]
}

/** Manifest dell'ultima versione dell'app Android utente (YammIT!). */
export function userAppLatestUrls(
  baseUrl: string = import.meta.env.BASE_URL,
  hostname: string = window.location.hostname,
): string[] {
  const local = `${baseUrl}app/yammit/latest.json`
  return readsGithubData(hostname)
    ? [`${RAW_GITHUB}web/public/app/yammit/latest.json`, `${GITHUB_SITE}app/yammit/latest.json`, local]
    : [local, `${RAW_GITHUB}web/public/app/yammit/latest.json`]
}
