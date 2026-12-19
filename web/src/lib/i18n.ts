import { TRANSLATIONS, type TranslationEntry } from './translations'
import { TRANSLATIONS_EXTRA } from './translations-extra'
import { TRANSLATIONS_PAGES } from './translations-pages'
import { TRANSLATIONS_CORRECTIONS } from './translations-corrections'

export type Lang = 'it' | 'en' | 'es' | 'pt'
export const LANGS: Lang[] = ['it', 'en', 'es', 'pt']
export const LOCALES: Record<Lang, string> = {
  it: 'it-IT',
  en: 'en-GB',
  es: 'es-ES',
  pt: 'pt-PT',
}
export const LANG_LABELS: Record<Lang, string> = {
  it: 'Italiano',
  en: 'English',
  es: 'Español',
  pt: 'Português',
}
const STORAGE_KEY = 'yammit-lang'
let activeLang: Lang = 'it'

export function isLang(value: string | null | undefined): value is Lang {
  return value === 'it' || value === 'en' || value === 'es' || value === 'pt'
}

function langFromUrl(): Lang | null {
  if (typeof window === 'undefined') return null
  const search = new URLSearchParams(window.location.search).get('lang')
  if (isLang(search)) return search
  const hashQuery = window.location.hash.split('?')[1] || ''
  const hash = new URLSearchParams(hashQuery).get('lang')
  return isLang(hash) ? hash : null
}


/* Lingua dalla regione (fuso orario del dispositivo, niente GPS): serve solo
   quando il browser non dichiara nessuna delle nostre lingue. Chi e in Italia
   vede italiano, Spagna/America Latina spagnolo, Portogallo/Brasile
   portoghese, tutti gli altri inglese (mai italiano a un francese/tedesco). */
const TZ_IT = new Set(['Europe/Rome', 'Europe/Vatican', 'Europe/San_Marino'])
const TZ_ES = new Set([
  'Europe/Madrid', 'Atlantic/Canary', 'Africa/Ceuta',
  'America/Mexico_City', 'America/Cancun', 'America/Merida', 'America/Monterrey',
  'America/Tijuana', 'America/Mazatlan', 'America/Chihuahua', 'America/Hermosillo',
  'America/Bogota', 'America/Lima', 'America/Santiago', 'America/Caracas',
  'America/La_Paz', 'America/Asuncion', 'America/Montevideo', 'America/Guayaquil',
  'America/Panama', 'America/Guatemala', 'America/Managua', 'America/Tegucigalpa',
  'America/El_Salvador', 'America/Santo_Domingo', 'America/Havana',
  'America/Puerto_Rico', 'America/Costa_Rica', 'Pacific/Galapagos',
])
const TZ_PT = new Set([
  'Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores',
  'America/Sao_Paulo', 'America/Fortaleza', 'America/Recife', 'America/Bahia',
  'America/Belem', 'America/Manaus', 'America/Cuiaba', 'America/Campo_Grande',
  'America/Porto_Velho', 'America/Boa_Vista', 'America/Rio_Branco',
  'America/Maceio', 'America/Araguaina', 'America/Santarem', 'America/Noronha',
  'Africa/Luanda', 'Africa/Maputo', 'Africa/Bissau', 'Atlantic/Cape_Verde',
  'Africa/Sao_Tome', 'Asia/Dili',
])

export function langFromTimezone(timeZone: string | undefined | null): Lang {
  if (!timeZone) return 'en'
  if (TZ_IT.has(timeZone)) return 'it'
  if (TZ_PT.has(timeZone)) return 'pt'
  if (TZ_ES.has(timeZone)) return 'es'
  if (timeZone.startsWith('America/Argentina/')) return 'es'
  return 'en'
}

export function detectLang(): Lang {
  const fromUrl = langFromUrl()
  if (fromUrl) return fromUrl
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isLang(saved)) return saved
  } catch { /* storage non disponibile */ }
  const candidates = typeof navigator !== 'undefined'
    ? [...(navigator.languages || []), navigator.language]
    : []
  for (const candidate of candidates) {
    const code = candidate?.slice(0, 2).toLowerCase()
    if (isLang(code)) return code
  }
  try {
    return langFromTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
  } catch {
    return 'en'
  }
}

export function setActiveLang(lang: Lang, persist = true) {
  activeLang = lang
  if (persist) {
    try { localStorage.setItem(STORAGE_KEY, lang) } catch { /* ignore */ }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = LOCALES[lang]
}

export function currentLang(): Lang { return activeLang }
export function currentLocale(): string { return LOCALES[activeLang] }

export function syncLangUrl(lang: Lang) {
  if (typeof window === 'undefined') return
  const hash = window.location.hash || '#/'
  const [path, query = ''] = hash.slice(1).split('?')
  const params = new URLSearchParams(query)
  params.set('lang', lang)
  const next = `#${path || '/'}?${params.toString()}`
  if (next !== hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${next}`)
}

const normalize = (value: string) => value.replace(/\s+/g, ' ').trim()
const byNormalized = new Map<string, TranslationEntry>()
for (const [italian, entry] of Object.entries({ ...TRANSLATIONS, ...TRANSLATIONS_EXTRA, ...TRANSLATIONS_PAGES, ...TRANSLATIONS_CORRECTIONS })) byNormalized.set(normalize(italian), entry)

type Pattern = { re: RegExp; make: (m: RegExpMatchArray, lang: Exclude<Lang, 'it'>) => string }
const P = (
  re: RegExp,
  en: string,
  es: string,
  pt: string,
): Pattern => ({
  re,
  // I template qui sotto usano $1/$2 (stile regex): sostituirli davvero,
  // altrimenti in pagina restano i segnaposto («From $1 to $2»).
  make: (m, lang) => ({ en, es, pt })[lang].replace(/\$(\d+)|\{(\d+)\}/g, (_, a, b) => m[Number(a ?? b)] || ''),
})

/* Frasi con numeri, date o nomi: il dizionario esatto non basta. I contenuti
   evento arrivano tradotti dai JSON per lingua/mese (lib/eventTranslations). */
const PATTERNS: Pattern[] = [
  P(/^(\d+) eventi?$/, '$1 events', '$1 eventos', '$1 eventos'),
  P(/^(\d+) appuntamenti?$/, '$1 events', '$1 eventos', '$1 eventos'),
  P(/^(\d+) di (\d+) appuntamenti$/, '$1 of $2 events', '$1 de $2 eventos', '$1 de $2 eventos'),
  P(/^(\d+) di (\d+)$/, '$1 of $2', '$1 de $2', '$1 de $2'),
  P(/^(\d+) paesi trovati$/, '$1 towns found', '$1 pueblos encontrados', '$1 localidades encontradas'),
  P(/^(\d+) eventi? scelti?$/, '$1 events selected', '$1 eventos seleccionados', '$1 eventos selecionados'),
  P(/^\+(\d+) altri$/, '+$1 more', '+$1 más', '+$1 mais'),
  P(/^Altri (\d+)$/, '$1 more', '$1 más', '$1 mais'),
  P(/^E altri (\d+) nel cartellone$/, 'And $1 more on the board', 'Y $1 más en el cartel', 'E mais $1 no cartaz'),
  P(/^Locandina di (.+)$/, 'Poster for $1', 'Cartel de $1', 'Cartaz de $1'),
  P(/^Foto di (.+)$/, 'Photo of $1', 'Foto de $1', 'Foto de $1'),
  P(/^Vai a (.+)$/, 'Go to $1', 'Ir a $1', 'Ir para $1'),
  P(/^Eventi a (.+)$/, 'Events in $1', 'Eventos en $1', 'Eventos em $1'),
  P(/^Eventi di (.+)$/, 'Events from $1', 'Eventos de $1', 'Eventos de $1'),
  P(/^Da (.+) a (.+)$/, 'From $1 to $2', 'Del $1 al $2', 'De $1 a $2'),
  P(/^dal (.+) al (.+)$/, 'from $1 to $2', 'del $1 al $2', 'de $1 a $2'),
  P(/^(\d+) giorni$/, '$1 days', '$1 días', '$1 dias'),
  P(/^(\d+) giorno$/, '$1 day', '$1 día', '$1 dia'),
  P(/^Tra (\d+) giorni$/, 'In $1 days', 'En $1 días', 'Daqui a $1 dias'),
  P(/^(\d+) minuti$/, '$1 minutes', '$1 minutos', '$1 minutos'),
  P(/^(\d+) ore$/, '$1 hours', '$1 horas', '$1 horas'),
  P(/^(\d+(?:[.,]\d+)?) km$/, '$1 km', '$1 km', '$1 km'),
  P(/^Aggiornato (.+)$/, 'Updated $1', 'Actualizado $1', 'Atualizado $1'),
  P(/^Autoaggiornato da AI · controllo (.+)$/, 'Auto-updated by AI · checked $1', 'Actualizado automáticamente por IA · comprobado $1', 'Atualizado automaticamente por IA · verificado $1'),
  P(/^Fonte: (.+)$/, 'Source: $1', 'Fuente: $1', 'Fonte: $1'),
  P(/^(.+) · tutto il giorno$/, '$1 · all day', '$1 · todo el día', '$1 · todo o dia'),
  P(/^tutto il giorno$/, 'all day', 'todo el día', 'todo o dia'),
  P(/^(\d+) schede? collegate? in totale$/, '$1 linked listings in total', '$1 fichas vinculadas en total', '$1 fichas ligadas no total'),
  P(/^(\d+) fonti$/, '$1 sources', '$1 fuentes', '$1 fontes'),
  P(/^(\d+) locandine$/, '$1 posters', '$1 carteles', '$1 cartazes'),
  P(/^(\d+) visite$/, '$1 visits', '$1 visitas', '$1 visitas'),
  P(/^(\d+)%$/, '$1%', '$1%', '$1%'),
  P(/^(\d+) appuntamenti in cartellone$/, '$1 events on the board', '$1 eventos en el tablón', '$1 eventos no cartaz'),
  P(/^(\d+) oggi$/, '$1 today', '$1 hoy', '$1 hoje'),
  P(/^Filtri · (\d+) attivi$/, 'Filters · $1 active', 'Filtros · $1 activos', 'Filtros · $1 ativos'),
  P(/^Acqua prevista (.+): conviene l’ombrello\.$/, 'Rain forecast $1: bring an umbrella.', 'Lluvia prevista $1: conviene llevar paraguas.', 'Chuva prevista $1: leve guarda-chuva.'),
  P(/^Togli “(.+)”$/, 'Remove “$1”', 'Quitar «$1»', 'Retirar «$1»'),
  P(/^Cancella “(.+)”$/, 'Delete “$1”', 'Borrar «$1»', 'Apagar «$1»'),
  P(/^(.+) · (\d+) appuntamenti?$/, '$1 · $2 events', '$1 · $2 eventos', '$1 · $2 eventos'),
  P(/^(\d+) paesi? in cartellone$/, '$1 towns on the board', '$1 pueblos en el tablón', '$1 localidades no cartaz'),
  P(/^(\d+) appuntamenti? non dic(?:e|ono) in che paese si svolg(?:e|ono)\.$/, "$1 events don't say which town they're in.", '$1 eventos no dicen en qué pueblo se celebran.', '$1 eventos não dizem em que localidade se realizam.'),
  P(/^Non trovati sulla carta: (.+)\.$/, 'Not found on the map: $1.', 'No encontrados en el mapa: $1.', 'Não encontrados no mapa: $1.'),
  P(/^Solo (.+)$/, 'Only $1', 'Solo $1', 'Apenas $1'),
  P(/^(\d+) in cartellone$/, '$1 on the board', '$1 en el tablón', '$1 no cartaz'),
  P(/^Oggi · (.+)$/, 'Today · $1', 'Hoy · $1', 'Hoje · $1'),
  P(/^Domani · (.+)$/, 'Tomorrow · $1', 'Mañana · $1', 'Amanhã · $1'),
  P(/^Stampato il (.+) · Il cartellone aggiornato è su (.+)$/, 'Printed on $1 · The up-to-date board is at $2', 'Impreso el $1 · El tablón actualizado está en $2', 'Impresso em $1 · O cartaz atualizado está em $2'),
  P(/^Caricato o aggiornato automaticamente da AI · (.+)\. Apri la scheda per controllare la fonte\.$/, 'Added or updated automatically by AI · $1. Open the page to check the source.', 'Cargado o actualizado automáticamente por IA · $1. Abre la ficha para comprobar la fuente.', 'Carregado ou atualizado automaticamente por IA · $1. Abra a ficha para verificar a fonte.'),
  P(/^controllo (.+)$/, 'checked $1', 'revisión $1', 'verificação $1'),
  P(/^Locandina (\d+) di (\d+) · scorri · ingrandisci$/, 'Poster $1 of $2 · swipe · enlarge', 'Cartel $1 de $2 · desliza · ampliar', 'Cartaz $1 de $2 · deslize · ampliar'),
  P(/^Foto (\d+)$/, 'Photo $1', 'Foto $1', 'Fotografia $1'),
  P(/^Luogo dell'evento: (.+)$/, 'Event venue: $1', 'Lugar del evento: $1', 'Local do evento: $1'),
  P(/^Indicazioni stradali per (.+)$/, 'Directions to $1', 'Cómo llegar a $1', 'Como chegar a $1'),
  P(/^Apri (.+) in Google Maps$/, 'Open $1 in Google Maps', 'Abrir $1 en Google Maps', 'Abrir $1 no Google Maps'),
  P(/^Apri il Banditore: cosa c’è oggi, (\d+) appuntamenti$/, "Open the Banditore (Town Crier): what's on today, $1 events", 'Abrir el Banditore (Pregonero): qué hay hoy, $1 eventos', 'Abrir o Banditore (Apregoeiro): o que há hoje, $1 eventos'),
  P(/^Oggi (\d+)$/, 'Today $1', 'Hoy $1', 'Hoje $1'),
  P(/^Oggi (\d+) · (\d+) in corso$/, 'Today $1 · $2 happening now', 'Hoy $1 · $2 en curso', 'Hoje $1 · $2 a decorrer'),
  P(/^Oggi (\d+) · prossimo (.+)$/, 'Today $1 · next at $2', 'Hoy $1 · próximo a las $2', 'Hoje $1 · próximo às $2'),
  P(/^Oggi (\d+) · (\d+) in corso · prossimo (.+)$/, 'Today $1 · $2 happening now · next at $3', 'Hoy $1 · $2 en curso · próximo a las $3', 'Hoje $1 · $2 a decorrer · próximo às $3'),
  P(/^Altri (\d+)$/, '$1 more', '$1 más', 'Mais $1'),
  P(/^In (\d+) paes(?:e|i): (.+)\.$/, 'In $1 towns: $2.', 'En $1 pueblos: $2.', 'Em $1 localidades: $2.'),
  P(/^Per (.+) non ho niente in cartellone\.$/, 'I have nothing in the listings for $1.', 'No tengo nada en la cartelera para $1.', 'Não tenho nada no cartaz para $1.'),
  P(/^Per (.+) ho (\d+) appuntamenti?\.$/, 'For $1 I have $2 events.', 'Para $1 tengo $2 eventos.', 'Para $1 tenho $2 eventos.'),
  P(/^(\d+) (?:è|sono) già in corso adesso\.$/, '$1 already under way now.', '$1 ya en curso ahora.', '$1 já a decorrer agora.'),
  P(/^Il prossimo a partire è alle (.+): (.+)\.$/, 'The next to start is at $1: $2.', 'El próximo en empezar es a las $1: $2.', 'O próximo a começar é às $1: $2.'),
  P(/^Oggi in cartellone non resta niente, ma domani ho (\d+) appuntamenti?\. Te li mostro qui sotto\.$/, "There's nothing left in today's listings, but tomorrow I have $1 events. I'll show them below.", 'Hoy ya no queda nada en la cartelera, pero mañana tengo $1 eventos. Te los muestro aquí abajo.', 'Hoje já não resta nada no cartaz, mas amanhã tenho $1 eventos. Mostro-os aqui em baixo.'),
  P(/^(\d+) giorni fa$/, '$1 days ago', 'hace $1 días', 'há $1 dias'),
  P(/^(\d+) schede trovate$/, '$1 cards found', '$1 fichas encontradas', '$1 fichas encontradas'),
  P(/^(\d+) canali · sito e social$/, '$1 channels · website and social', '$1 canales · web y redes', '$1 canais · sítio e redes sociais'),
  P(/^Canali di (.+)$/, "$1's channels", 'Canales de $1', 'Canais de $1'),
  P(/^Prossima scheda: (.+) · (.+)$/, 'Next listing: $1 · $2', 'Próxima ficha: $1 · $2', 'Próxima ficha: $1 · $2'),
  P(/^(\d+) schede collegate in totale$/, '$1 linked listings in total', '$1 fichas vinculadas en total', '$1 fichas ligadas no total'),
  P(/^Vedi eventi sul sito · (\d+)$/, 'See events on the site · $1', 'Ver eventos en el sitio · $1', 'Ver eventos no sítio · $1'),
  P(/^Eventi postati sul sito · (\d+) in arrivo$/, 'Events posted on the site · $1 coming up', 'Eventos publicados en el sitio · $1 próximos', 'Eventos publicados no sítio · $1 a chegar'),
  P(/^· (\d+) nello storico$/, '· $1 in the archive', '· $1 en el histórico', '· $1 no histórico'),
  P(/^Mostra tutti i (\d+) eventi$/, 'Show all $1 events', 'Mostrar los $1 eventos', 'Mostrar todos os $1 eventos'),
  P(/^Nessuna locandina “(.+)” in corso o in arrivo\.$/, 'No “$1” poster on now or coming up.', 'Ningún cartel «$1» en curso o próximo.', 'Nenhum cartaz «$1» a decorrer ou a chegar.'),
  P(/^rilevato alle (.+)$/, 'measured at $1', 'medido a las $1', 'medido às $1'),
  P(/^stessa misura per (.+)$/, 'same measurement for $1', 'misma medición para $1', 'mesma medição para $1'),
  P(/^percepiti (.+)°$/, 'feels like $1°', 'sensación de $1°', 'sensação de $1°'),
  P(/^, raffiche (.+)$/, ', gusts $1', ', rachas de $1', ', rajadas de $1'),
  P(/^(.+) mm nell’ultimo quarto d’ora$/, '$1 mm in the last quarter of an hour', '$1 mm en el último cuarto de hora', '$1 mm no último quarto de hora'),
  P(/^Nessun paese per «(.+)»\.$/, "No town for ‘$1’.", 'Ningún pueblo para «$1».', 'Nenhuma localidade para «$1».'),
  P(/^Prossima: (.+) · (.+)$/, 'Next: $1 · $2', 'Próxima: $1 · $2', 'Próxima: $1 · $2'),
  P(/^(\d+)% delle aperture$/, '$1% of openings', '$1% de las aperturas', '$1% das aberturas'),
  P(/^(\d+) aperture · (\d+) giorni$/, '$1 openings · $2 days', '$1 aperturas · $2 días', '$1 aberturas · $2 dias'),
  P(/^(\d+) ricerche · (\d+) giorni$/, '$1 searches · $2 days', '$1 búsquedas · $2 días', '$1 pesquisas · $2 dias'),
  P(/^— da (.+)$/, '— from $1', '— desde $1', '— de $1'),
  P(/^· (\d+) attivi$/, '· $1 active', '· $1 activos', '· $1 ativos'),
  P(/^(\d+) appuntamenti su (\d+)$/, '$1 of $2 events', '$1 de $2 eventos', '$1 de $2 eventos'),
  P(/^· (\d+) di (\d+)$/, '· $1 of $2', '· $1 de $2', '· $1 de $2'),
  P(/^Fonte · (Instagram|Facebook|TikTok|YouTube) (.+)$/, 'Source · $1 $2', 'Fuente · $1 $2', 'Fonte · $1 $2'),
  P(/^Sito web (.+)$/, 'Website $1', 'Sitio web $1', 'Sítio web $1'),
  P(/^Telefono (.+)$/, 'Phone $1', 'Teléfono $1', 'Telefone $1'),
  P(/^Ora: (\d+) in corso$/, 'Now: $1 on now', 'Ahora: $1 en curso', 'Agora: $1 a decorrer'),
  P(/^Stasera: (\d+) dalle 18$/, 'Tonight: $1 from 6pm', 'Esta noche: $1 desde las 18', 'Esta noite: $1 a partir das 18'),
  P(/^Domani: (\d+) appuntamenti$/, 'Tomorrow: $1 events', 'Mañana: $1 eventos', 'Amanhã: $1 eventos'),
  P(/^Feed calendario non disponibile \((\d+)\)$/, 'Calendar feed unavailable ($1)', 'Feed del calendario no disponible ($1)', 'Feed do calendário indisponível ($1)'),
  P(/^fino al (.+)$/, 'until $1', 'hasta el $1', 'até $1'),
  P(/^IN CORSO · fino al (.+)$/, 'ON NOW · until $1', 'EN CURSO · hasta el $1', 'A DECORRER · até $1'),
  P(/^(.+) · In corso$/, '$1 · On now', '$1 · En curso', '$1 · A decorrer'),
  P(/^(\d+) locandina$/, '$1 poster', '$1 cartel', '$1 cartaz'),
  P(/^· storico$/, '· archive', '· histórico', '· histórico'),
  P(/^Mostra meno$/, 'Show less', 'Mostrar menos', 'Mostrar menos'),
  P(/^Mostra tutti$/, 'Show all', 'Mostrar todos', 'Mostrar todos'),
  P(/^Mostra (\d+) eventi$/, 'Show $1 events', 'Mostrar $1 eventos', 'Mostrar $1 eventos'),
  P(/^(\d+) attivi$/, '$1 active', '$1 activos', '$1 ativos'),
]

export function translatePhrase(value: string, lang: Lang = activeLang): string {
  if (lang === 'it') return value
  const key = normalize(value)
  const entry = byNormalized.get(key)
  if (entry) return entry[lang]
  for (const pattern of PATTERNS) {
    const match = key.match(pattern.re)
    if (match) return pattern.make(match, lang)
  }
  return value
}

export const META: Record<Lang, { title: string; description: string; ogLocale: string }> = {
  it: {
    title: 'YammIT! — Sagre ed eventi in penisola sorrentina e dintorni | Sorrento, Vico Equense, Meta, Massa Lubrense',
    description: "YammIT! — Le feste belle ci sono. A volte manca solo chi le racconta. Sagre, presepi viventi, tombolata scostumata, concerti e feste di paese in penisola sorrentina e dintorni, anche quelle poco pubblicizzate: locandine ufficiali, orari, luoghi e fonti verificate, per sapere cosa c'è oggi, domani e nel weekend.",
    ogLocale: 'it_IT',
  },
  en: {
    title: 'YammIT! — Food festivals and events on the Sorrento Peninsula and beyond',
    description: 'The best local festivals are out there — sometimes they just need someone to tell their story. Sagre (food festivals), living nativity scenes, tombolata scostumata, concerts and village festivals around the Sorrento Peninsula, with official posters, times, places and verified sources.',
    ogLocale: 'en_GB',
  },
  es: {
    title: 'YammIT! — Fiestas gastronómicas y eventos en la península sorrentina y alrededores',
    description: 'Las fiestas bonitas existen: a veces solo falta quien las cuente. Sagre (fiestas gastronómicas), belenes vivientes, tombolata scostumata, conciertos y fiestas de pueblo en la península sorrentina y alrededores, con carteles oficiales, horarios, lugares y fuentes verificadas.',
    ogLocale: 'es_ES',
  },
  pt: {
    title: 'YammIT! — Festas gastronómicas e eventos na Península Sorrentina e arredores',
    description: 'As festas bonitas existem: às vezes só falta quem as conte. Sagre (festas gastronómicas), presépios vivos, tombolata scostumata, concertos e festas de aldeia na Península Sorrentina e arredores, com cartazes oficiais, horários, locais e fontes verificadas.',
    ogLocale: 'pt_PT',
  },
}

export function applyMeta(lang: Lang) {
  if (typeof document === 'undefined') return
  const meta = META[lang]
  document.documentElement.lang = LOCALES[lang]
  if (!document.title.includes('| YammIT!') || document.title.startsWith('YammIT!')) document.title = meta.title
  const set = (selector: string, content: string) => {
    document.querySelector(selector)?.setAttribute('content', content)
  }
  set('meta[name="description"]', meta.description)
  set('meta[property="og:description"]', meta.description)
  set('meta[name="twitter:description"]', meta.description)
  set('meta[property="og:title"]', meta.title)
  set('meta[name="twitter:title"]', meta.title)
  set('meta[property="og:locale"]', meta.ogLocale)
  // hreflang sulle varianti ?lang= della home; canonical resta yammit.app.
  document.querySelectorAll('link[data-yammit-hreflang]').forEach((el) => el.remove())
  for (const code of LANGS) {
    const link = document.createElement('link')
    link.rel = 'alternate'
    link.hreflang = LOCALES[code]
    link.href = `https://yammit.app/?lang=${code}`
    link.dataset.yammitHreflang = '1'
    document.head.appendChild(link)
  }
  const fallback = document.createElement('link')
  fallback.rel = 'alternate'
  fallback.hreflang = 'x-default'
  fallback.href = 'https://yammit.app/'
  fallback.dataset.yammitHreflang = '1'
  document.head.appendChild(fallback)
}
