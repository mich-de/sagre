import { useId, useMemo, useState } from 'react'
import { currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import { Link } from 'react-router-dom'
import {
  AtSign,
  Building2,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  Camera,
  Globe2,
  Hotel,
  Play,
  Landmark,
  Music2,
  MapPin,
  Newspaper,
  Search,
  Sparkles,
  Users,
  X,
  ThumbsUp,
} from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import type { CalendarEvent } from '../lib/googleCalendar'
import { eventEndExclusive, eventStart, eventTimeLabel } from '../lib/dates'
import { normalizePlace, placeOf } from '../lib/places'
import { extractContacts, type ContactKind } from '../lib/social'
import { useSearchStats } from '../lib/searchStats'
import { eventSlug } from '../lib/eventUrl'
import { resolvePoster } from '../lib/postersPure'

type SourceKind = Exclude<ContactKind, 'phone' | 'email'>
type CategoryKey =
  | 'comuni'
  | 'comunita'
  | 'hotel-locali'
  | 'organizzatori'
  | 'portali'
  | 'siti'
  | 'profili'

/* Un canale è una singola fonte (sito, Instagram, Facebook…); la scheda
   in pagina è la location/entità, con TUTTI i suoi canali insieme:
   Excelsior Vittoria non deve comparire una volta per excelsiorvittoria.com
   e una per @excelsiorvittoria, ma in una sola scheda con entrambi. */
interface SourceChannel {
  kind: SourceKind
  label: string
  detail: string
  href: string
  postHref?: string
}

interface RawSource extends SourceChannel {
  key: string
  category: CategoryKey
  events: CalendarEvent[]
  upcoming: CalendarEvent[]
  towns: string[]
  searchText: string
}

interface SourceProfile {
  key: string
  name: string
  category: CategoryKey
  channels: SourceChannel[]
  events: CalendarEvent[]
  upcoming: CalendarEvent[]
  towns: string[]
  searchText: string
  eventQuery: string
}

const CATEGORIES: Array<{
  key: CategoryKey
  label: string
  description: string
  icon: React.ReactNode
}> = [
  {
    key: 'comuni',
    label: 'Comuni ed enti',
    description: 'Programmi ufficiali, cartelloni comunali e uffici turistici.',
    icon: <Landmark size={17} />,
  },
  {
    key: 'comunita',
    label: 'Pro loco, forum e parrocchie',
    description: 'Chi organizza le feste di paese, frazione per frazione.',
    icon: <Users size={17} />,
  },
  {
    key: 'hotel-locali',
    label: 'Hotel, ristoranti e locali',
    description: 'Brunch, cenoni, tombolata e serate annunciate dai locali.',
    icon: <Hotel size={17} />,
  },
  {
    key: 'organizzatori',
    label: 'Organizzatori, artisti e feste',
    description: 'Profili dedicati a presepi, sagre, festival e spettacoli.',
    icon: <Sparkles size={17} />,
  },
  {
    key: 'portali',
    label: 'Portali e giornali locali',
    description: 'Le testate e le guide da cui arrivano programmi e locandine.',
    icon: <Newspaper size={17} />,
  },
  {
    key: 'siti',
    label: 'Siti ufficiali',
    description: 'Pagine web di eventi, strutture e prenotazioni.',
    icon: <Globe2 size={17} />,
  },
  {
    key: 'profili',
    label: 'Altri profili social',
    description: 'Altri account collegati alle schede del cartellone.',
    icon: <AtSign size={17} />,
  },
]

const PLATFORMS: Array<{ key: 'all' | SourceKind; label: string }> = [
  { key: 'all', label: 'Tutte' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'web', label: 'Siti web' },
]

function categoryOf(kind: SourceKind, detail: string, href: string): CategoryKey {
  const text = normalizePlace(`${detail} ${href}`).replace(/[^a-z0-9]+/g, ' ')
  if (/(comune|citta di|govico|vicotourism|sindaco|municipio)/.test(text)) return 'comuni'
  if (/(proloco|pro loco|forum|parrocchia|chiesa|giovanissimi|associazione|fondazione|oratorio)/.test(text)) {
    return 'comunita'
  }
  if (
    /(hotel|ristorante|restaurant|bar|cafe|club|lido|taverna|miza|zaza|syrenuse|ibisco|korme|graal|grace|officina|masaniello|favorita|vittoria|congressi|cesare|augusto|excelsior)/.test(
      text
    )
  ) {
    return 'hotel-locali'
  }
  if (
    /(aboutsorrento|holidaycoast|positanonews|eventiincampania|missione viaggio|magazine|gazzetta|viaggiando|napoliateatro|ecampania|iltaccodibacco|amalficoast|costadiamalfi|bestentertainment|informazione|sorrentoweb|terronian)/.test(
      text
    )
  ) {
    return 'portali'
  }
  if (
    /(presepe|tombol|festival|pizza|marcialonga|villaggio|spaccapaese|firehilton|xmas|vibes|officina2|ravello|divinojazz)/.test(
      text
    )
  ) {
    return 'organizzatori'
  }
  return kind === 'web' ? 'siti' : 'profili'
}

function platformIcon(kind: SourceKind) {
  if (kind === 'instagram') return <Camera size={16} />
  if (kind === 'facebook') return <ThumbsUp size={16} />
  if (kind === 'youtube') return <Play size={16} />
  if (kind === 'tiktok') return <Music2 size={16} />
  return <Globe2 size={16} />
}


/* --- Raggruppamento per location -------------------------------------
   Due canali sono della stessa location se condividono un'identità:
   handle Instagram = dominio senza TLD (@excelsiorvittoria =
   excelsiorvittoria.com), handle = nome in chiaro (Pro Loco Meta =
   prolocometa.com), oppure un alias noto qui sotto per i casi in cui
   sito e social si chiamano in modo diverso. */
const ENTITY_ALIASES: Array<{
  tokens: string[]
  name: string
  category?: CategoryKey
  town?: string
  query: string
}> = [
  { tokens: ['excelsiorvittoria', 'exvitt'], name: 'Grand Hotel Excelsior Vittoria', category: 'hotel-locali', town: 'Sorrento', query: 'excelsiorvittoria' },
  { tokens: ['grandhotellafavorita', 'hotellafavorita'], name: 'Grand Hotel La Favorita', category: 'hotel-locali', town: 'Sorrento', query: 'grandhotellafavorita' },
  { tokens: ['hotelcesareaugusto', 'cesareaugusto'], name: 'Hotel Cesare Augusto', category: 'hotel-locali', town: 'Sorrento', query: 'hotelcesareaugusto' },
  { tokens: ['hoteldeicongressi', 'hotelcongressi'], name: 'Hotel dei Congressi', category: 'hotel-locali', query: 'hotel_dei_congressi_' },
  { tokens: ['comunesorrento'], name: 'Comune di Sorrento', category: 'comuni', town: 'Sorrento', query: 'comunesorrento' },
  { tokens: ['comunesantagnello'], name: "Comune di Sant'Agnello", category: 'comuni', town: "Sant'Agnello", query: 'comune.santagnello.official' },
  { tokens: ['comunedimeta', 'comunemeta'], name: 'Comune di Meta', category: 'comuni', town: 'Meta', query: 'comunedimeta' },
  { tokens: ['comunepositano'], name: 'Comune di Positano', category: 'comuni', town: 'Positano', query: 'comunepositanoofficial' },
  { tokens: ['cittapianodisorrento', 'cittadipianodisorrento', 'comunepianodisorrento'], name: 'Comune di Piano di Sorrento', category: 'comuni', town: 'Piano di Sorrento', query: 'citta.di.pianodisorrento' },
  { tokens: ['comunepompei'], name: 'Comune di Pompei', category: 'comuni', town: 'Pompei', query: 'comunepompeiofficial' },
  { tokens: ['prositsorrento', 'prositsorrentoit'], name: 'Prosit Sorrento', category: 'hotel-locali', town: 'Sorrento', query: 'prosit_sorrento' },
  { tokens: ['francescopollio'], name: 'Francesco Pollio', category: 'organizzatori', town: 'Sorrento', query: 'francesco.pollio.5' },
  { tokens: ['salernocultura', 'salernoculturacomunesalerno', 'culturacomunesalerno'], name: 'Salerno Cultura — Comune di Salerno', category: 'comuni', town: 'Salerno', query: 'salernocultura_comunesalerno' },
  { tokens: ['comunevicoequense'], name: 'Comune di Vico Equense', category: 'comuni', town: 'Vico Equense', query: 'comunevicoequense.it' },
]

const GENERIC_TOKENS = new Set([
  'comune', 'sorrento', 'positano', 'instagram', 'facebook', 'youtube',
  'tiktok', 'official', 'ufficiale', 'italia', 'campania', 'napoli',
])

function identitySlug(text: string): string {
  return normalizePlace(text)
    .replace(/^@/, '')
    .replace(/\.(com|it|org|net|eu|info|travel|site|online)$/i, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/official|ufficiale/g, '')
}

function identityTokens(source: RawSource): Set<string> {
  const tokens = new Set<string>()
  const add = (raw: string) => {
    const slug = identitySlug(raw)
    if (slug.length >= 6 && !GENERIC_TOKENS.has(slug)) tokens.add(slug)
  }
  add(source.detail)
  try {
    const url = new URL(source.href)
    const labels = url.hostname.replace(/^www\./i, '').split('.')
    const meaningful = labels.filter(
      (l) => !['com', 'it', 'org', 'net', 'eu', 'info', 'na', 'napoli', 'gov'].includes(l.toLowerCase())
    )
    add(meaningful.join(''))
    if (meaningful[0]) add(meaningful[0])
    const segment = url.pathname.split('/').filter(Boolean)[0]
    if (segment && !/^(p|reel|tv|watch|shorts|videos|explore|stories|profile\.php)$/i.test(segment)) {
      add(segment.replace(/^@/, ''))
    }
  } catch {
    /* href non valido: resta il token dal detail */
  }
  for (const alias of ENTITY_ALIASES) {
    if (alias.tokens.some((t) => tokens.has(t))) tokens.add(`alias:${alias.tokens[0]}`)
  }
  return tokens
}

const CATEGORY_PRIORITY: Record<CategoryKey, number> = {
  comuni: 0, comunita: 1, 'hotel-locali': 2, portali: 3,
  organizzatori: 4, siti: 5, profili: 6,
}
const CHANNEL_ORDER: Record<SourceKind, number> = {
  web: 0, instagram: 1, facebook: 2, tiktok: 3, youtube: 4,
}

function groupSources(rawSources: RawSource[]): SourceProfile[] {
  const parent = rawSources.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const byToken = new Map<string, number>()
  rawSources.forEach((source, i) => {
    for (const token of identityTokens(source)) {
      const other = byToken.get(token)
      if (other === undefined) byToken.set(token, i)
      else parent[find(i)] = find(other)
    }
  })

  const groups = new Map<number, RawSource[]>()
  rawSources.forEach((source, i) => {
    const root = find(i)
    groups.set(root, [...(groups.get(root) ?? []), source])
  })

  return [...groups.values()]
    .map((members) => {
      const tokens = new Set(members.flatMap((m) => [...identityTokens(m)]))
      const alias = ENTITY_ALIASES.find((a) => a.tokens.some((t) => tokens.has(t)))
      const channels: SourceChannel[] = []
      for (const m of [...members].sort((a, b) => CHANNEL_ORDER[a.kind] - CHANNEL_ORDER[b.kind])) {
        const dup = channels.find(
          (c) => c.kind === m.kind && identitySlug(c.detail) === identitySlug(m.detail)
        )
        if (dup) {
          if (!dup.postHref && m.postHref) dup.postHref = m.postHref
        } else {
          channels.push({
            kind: m.kind,
            label: m.label.replace(/^Fonte · /, ''),
            detail: m.detail,
            href: m.href,
            postHref: m.postHref,
          })
        }
      }
      const eventsById = new Map<string, CalendarEvent>()
      const upcomingIds = new Set<string>()
      for (const m of members) {
        for (const e of m.events) eventsById.set(e.id, e)
        for (const e of m.upcoming) upcomingIds.add(e.id)
      }
      const events = [...eventsById.values()].sort(
        (a, b) => eventStart(a).getTime() - eventStart(b).getTime()
      )
      /* Nome della scheda: alias noto, altrimenti il detail più leggibile
         (nome in chiaro > dominio > @handle). */
      const nameScore = (d: string) => (d.startsWith('@') ? 2 : /\./.test(d) && !/\s/.test(d) ? 1 : 0)
      const name =
        alias?.name ??
        [...members].sort((a, b) => nameScore(a.detail) - nameScore(b.detail) || b.detail.length - a.detail.length)[0].detail
      const category =
        alias?.category ??
        [...members].sort((a, b) => CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category])[0].category
      const towns = [
        ...new Set([...(alias?.town ? [alias.town] : []), ...members.flatMap((m) => m.towns)]),
      ].sort((a, b) => a.localeCompare(b, 'it'))
      return {
        key: members.map((m) => m.key).sort().join('|'),
        name,
        category,
        channels,
        events,
        upcoming: events.filter((e) => upcomingIds.has(e.id)),
        towns,
        searchText: normalizePlace(
          [name, ...members.map((m) => m.searchText), ...channels.map((c) => `${c.label} ${c.detail} ${c.href}`)].join(' ')
        ),
        eventQuery: alias?.query ?? channels[0].detail.replace(/^@/, ''),
      }
    })
    .sort(
      (a, b) =>
        b.upcoming.length - a.upcoming.length ||
        b.events.length - a.events.length ||
        a.name.localeCompare(b.name, 'it')
    )
}

export function Fonti() {
  const { events, loading, error } = useCalendarEvents()
  const [query, setQuery] = useState('')
  useSearchStats('fonti', query)
  const [category, setCategory] = useState<'all' | CategoryKey>('all')
  const [platform, setPlatform] = useState<'all' | SourceKind>('all')

  const sources = useMemo<SourceProfile[]>(() => {
    const now = new Date()
    const byKey = new Map<string, RawSource>()

    for (const event of events) {
      const contacts = extractContacts(event.description).contacts
      /* Nelle schede possono esserci più profili (comune + pro loco,
         organizzatore + locale): raccoglili tutti, non solo la prima Fonte.
         Il lookbehind esclude le email, dove prima della @ c'è un nome. */
      for (const match of event.description.matchAll(/(?<![A-Za-z0-9._%+-])@([A-Za-z0-9._]{2,30})/g)) {
        const handle = match[1].replace(/\.+$/, '')
        if (!contacts.some((c) => c.detail.toLowerCase() === `@${handle.toLowerCase()}`)) {
          contacts.push({
            kind: 'instagram',
            label: 'Instagram',
            detail: `@${handle}`,
            href: `https://www.instagram.com/${handle}/`,
          })
        }
      }
      for (const contact of contacts) {
        if (contact.kind === 'phone' || contact.kind === 'email') continue
        const kind = contact.kind as SourceKind
        const detail = contact.detail.trim()
        if (!detail || detail === 'il post' || detail === 'il video' || detail.length > 36 || /permalink|pfbid/i.test(detail)) continue
        if (/mich-de\.github\.io|eventi-penisola|google\.com\/maps|goo\.gl/i.test(contact.href)) continue

        const key = `${kind}:${normalizePlace(detail)}`
        let source = byKey.get(key)
        if (!source) {
          source = {
            key,
            kind,
            label: contact.label,
            detail,
            href: contact.href,
            postHref: contact.extraHref,
            category: categoryOf(kind, detail, contact.href),
            events: [],
            upcoming: [],
            towns: [],
            searchText: '',
          }
          byKey.set(key, source)
        }
        if (!source.events.some((e) => e.id === event.id)) source.events.push(event)
        if (!source.postHref && contact.extraHref) source.postHref = contact.extraHref
        /* Per i siti si preferisce l'indirizzo più corto: la home o la pagina
           programma, non il singolo articolo trovato per primo. */
        if (kind === 'web' && contact.href.length < source.href.length) source.href = contact.href
      }
    }

    /* Tutte le Pro Loco di penisola sorrentina e dintorni con profilo
       ufficiale verificato (14/12/2026): presenti anche se non hanno
       ancora una festa collegata nel cartellone. Se il profilo è già
       arrivato da una scheda evento, si arricchisce senza doppioni. */
    const PRO_LOCO: Array<[string, string, string]> = [
      // [nome, handle Instagram, paese]
      ['Pro Loco Sorrento', 'prolocosorrentoofficial', 'Sorrento'],
      ["Pro Loco Sant'Agnello", 'prolocosantagnello', "Sant'Agnello"],
      ['Pro Loco Piano di Sorrento', 'prolocopianodisorrento', 'Piano di Sorrento'],
      ['Pro Loco Terra delle Sirene · Meta', 'prolocometaofficial', 'Meta'],
      ['Pro Loco Vico Equense', 'official_pro_loco_vico', 'Vico Equense'],
      ['Pro Loco Massa Lubrense', 'prolocomassalubrense', 'Massa Lubrense'],
      ['Pro Loco Due Golfi · Sant’Agata', 'proloco2golfi', 'Sant’Agata sui Due Golfi'],
      ['Pro Loco Agerola', 'prolocoagerola', 'Agerola'],
      ['Pro Loco Castellammare di Stabia', 'proloco_castellammaredistabia', 'Castellammare di Stabia'],
      ['Pro Loco Pompei', 'prolocopompei', 'Pompei'],
      ['Pro Loco Gragnano', 'proloco_gragnano', 'Gragnano'],
      ['Pro Loco Pimonte', 'proloco_pimonte', 'Pimonte'],
      ['Pro Loco Lettere', 'prolocolettere', 'Lettere'],
      ['Pro Loco Casola di Napoli', 'proloco_casoladinapoli', 'Casola di Napoli'],
      ['Pro Loco Furore', 'prolocofurore2026', 'Furore'],
      ['Pro Loco Minori', 'prolocominori', 'Minori'],
      ['Pro Loco Cetara', 'prolococetara', 'Cetara'],
      ['Pro Loco Tramonti', 'prolocotramonti', 'Tramonti'],
      ['Pro Loco Vietri sul Mare', 'prolocovietrisulmare', 'Vietri sul Mare'],
    ]
    for (const [name, handle, town] of PRO_LOCO) {
      const existing = [...byKey.values()].find(
        (s) => normalizePlace(s.detail).replace(/[^a-z0-9]/g, '') === handle.replace(/[^a-z0-9]/g, '')
      )
      if (existing) {
        existing.detail = name
        existing.category = 'comunita'
        if (!existing.towns.includes(town)) existing.towns.push(town)
        existing.searchText += ` ${normalizePlace(`${name} @${handle} ${town} pro loco`)}`
      } else {
        byKey.set(`instagram:${handle}`, {
          key: `instagram:${handle}`, kind: 'instagram', label: 'Instagram · Pro Loco',
          detail: name, href: `https://www.instagram.com/${handle}/`,
          category: 'comunita', events: [], upcoming: [], towns: [town],
          searchText: normalizePlace(`${name} @${handle} ${town} pro loco`),
        })
      }
    }


    /* Locali della penisola sorrentina (e Capri) con Instagram ufficiale
       verificato via account-search il 14/12/2026: bar, pub, club,
       ristoranti, lidi e beach club da seguire per serate ed eventi,
       presenti anche senza una festa collegata. Deduplica per handle. */
    const LOCALI: Array<[string, string, string, string]> = [
      ["Music on the Rocks", 'musicontherocksofficial', "Positano", 'club discoteca grotta Cosmic Love DJ house serate'],
      ["Prosit Sorrento", 'prosit_sorrento', "Sorrento", 'prosciutteria wine bar ristorante musica dal vivo Corso Italia'],
      ["Bar Ercolano", 'bar_ercolano', "Sorrento", 'bar pasticceria bistrot cocktail Piazza Tasso'],
      ["Fauno Bar", 'fauno.bar', "Sorrento", 'bar'],
      ["Fauno Notte Club", 'faunoclubsorrento', "Sorrento", 'club'],
      ["English Inn", 'englishinnsorrento', "Sorrento", 'pub'],
      ["Banana Split", 'bananasplitsorrento', "Sorrento", 'bar serale'],
      ["SHUB Sorrento", 'shubsorrento', "Sorrento", 'cocktail bar'],
      ["Nino's", 'ninos_sorrento', "Sorrento", 'ristorante cocktail bar'],
      ["Bellavista Cocktail Bar", 'bellavistacocktailbar', "Sorrento", 'cocktail bar'],
      ["Truffle Bar Lenzi", 'lenzi_trufflebar_sorrento', "Sorrento", 'cocktail bar bistrot'],
      ["Old Taverna Sorrentina", 'old_taverna_sorrentina_', "Sorrento", 'ristorante'],
      ["Zazà Sorrento", 'zaza_sorrento', "Sorrento", 'ristorante bar'],
      ["Bar Syrenuse", 'barsyrenuse', "Sorrento", 'bar'],
      ["Bollicine Wine Bar", 'bollicine_wine_bar', "Sorrento", 'wine bar'],
      ["L'Accademia Bar à Vin", 'laccademia.sorrento', "Sorrento", 'wine bar cucina'],
      ["Skyline Rooftop Bar", 'skylinesorrento', "Sorrento", 'rooftop bar'],
      ["Lounge Bar Tasso", 'loungebar_tasso', "Sorrento", 'lounge bar'],
      ["Shot Bar Sorrento", 'shot_bar_sorrento', "Sorrento", 'bar'],
      ["Join Bar", 'join_bar_sorrento', "Sorrento", 'bar'],
      ["Piccadilly Pub", 'piccadillypubsorrento', "Sorrento", 'pub'],
      ["Marameo Beach Club", 'marameobeachclub', "Sorrento", 'lido beach club'],
      ["Leonelli's Beach", 'leonellisbeach', "Sorrento", 'lido beach club'],
      ["La Marinella", 'la_marinella', "Sorrento", 'beach restaurant'],
      ["Inn Bufalito", 'innbufalito.sorrentorestaurant', "Sorrento", 'mozzarella bar ristorante'],
      ["Kontatto", 'kontattosorrento', "Sorrento", 'ristorante'],
      ["Ristorante Vela Bianca", 'ristorantevelabianca', "Sorrento", 'ristorante'],
      ["Zest Restaurant", 'zestsorrento', "Sorrento", 'ristorante'],
      ["Hortus Sorrento", 'hortus.sorrento', "Sorrento", 'ristorante'],
      ["'O Parrucchiano", 'parrucchianosorrento', "Sorrento", 'ristorante'],
      ["Mo'Mo' Kitchen", 'momo.kitchen.sorrento', "Sorrento", 'ristorante bar'],
      ["L'Antica Trattoria", 'lanticatrattoria1930', "Sorrento", 'ristorante'],
      ["Pizzeria Aurora", 'pizzeriaaurorasorrento', "Sorrento", 'pizzeria'],
      ["Nazaré", 'nazare_restaurant', "Sant'Agnello", 'ristorante'],
      ["Oasi Bar", 'oasi_bar_santagnello_', "Sant'Agnello", 'bar eventi musica'],
      ["Bar Jolly", 'barjollysantagnello', "Sant'Agnello", 'bar'],
      ["Blossoms Pub", 'blossoms.pub', "Piano di Sorrento", 'pub serate'],
      ["White Bar Piano", 'whitebar_piano', "Piano di Sorrento", 'coffee cocktail bar'],
      ["MyBar", 'mybarpiano', "Piano di Sorrento", 'bar'],
      ["Bar Tramonto Rosso", 'bar_tramonto_rosso', "Piano di Sorrento", 'bar aperitivi cocktail'],
      ["Anima e Pizza", 'animaepizza__', "Piano di Sorrento", 'pizzeria'],
      ["Antico Bagno Nettuno", 'anticobagnonettuno', "Piano di Sorrento", 'lido lounge bar eventi'],
      ["Ristorante Fracatell'", 'ristorante_fracatell', "Piano di Sorrento", 'ristorante bar aperitivi'],
      ["Capasanta", 'capasantarestaurant', "Piano di Sorrento", 'osteria di mare'],
      ["Crew Bar Meta", 'crew_bar_meta', "Meta", 'bar club cocktail'],
      ["Terrazza I Gradoni", 'terrazzaigradonimeta', "Meta", 'sunset bar brunch aperitivi'],
      ["Bar Lauro", 'barlaurometa', "Meta", 'bar'],
      ["Golden Beach Meta", 'golden_beach_meta', "Meta", 'beach club lounge eventi'],
      ["Kyma Beach", 'kymabeachmeta', "Meta", 'beach restaurant lounge'],
      ["Lido Marinella", 'lido_marinella_meta', "Meta", 'lido terrazza'],
      ["Ristorante Marinella", 'ristorante_marinella_meta', "Meta", 'ristorante'],
      ["Lido Metamare", 'lido.metamare', "Meta", 'lido bar ristorante'],
      ["Alimuri Resort", 'alimuriresort', "Meta", 'hotel beach club ristorante'],
      ["Annarè", 'annare_meta_di_sorrento', "Meta", 'ristorante'],
      ["Ristorante Giosuè a Mare", 'ristorantegiosueamare', "Meta", 'ristorante cocktail eventi'],
      ["Cherry Light Pub", 'cherry_light_pub_vico_equense_', "Vico Equense", 'lounge pub'],
      ["Zerilli", 'zerilli.vicoequense', "Vico Equense", 'caffetteria cocktail'],
      ["Terrazza Alfonso", 'terrazzaalfonso', "Vico Equense", 'ristorante cocktail bar'],
      ["Tito's", 'titos_ristorante', "Vico Equense", 'ristorante'],
      ["Mimà", 'mima_restaurant', "Vico Equense", 'ristorante rooftop'],
      ["Pizza a Metro da Gigino", 'pizzametrodagiginovicoequense', "Vico Equense", 'pizzeria'],
      ["La Tradizione", 'latradizione_di_vico_equense', "Vico Equense", 'ristorante enoteca'],
      ["Antica Osteria Nonna Rosa", 'anticaosteria_peppeguida', "Vico Equense", 'osteria'],
      ["Camillo Oste Verace", 'camillotorreferano', "Vico Equense", 'osteria'],
      ["Don Giulio Pool & Events", 'dongiulio_pool_n_events', "Vico Equense", 'pool cocktail eventi'],
      ["Scrajo Mare", 'scrajomare', "Vico Equense", 'beach club'],
      ["Acquacheta", 'acquachetarestaurant_', "Vico Equense", 'ristorante di mare'],
      ["Le Axidie", 'leaxidie_resort', "Vico Equense", 'hotel beach pool eventi'],
      ["Capo La Gala", 'capolagala_official', "Vico Equense", 'hotel ristorante'],
      ["Laqua Countryside", 'laqua.countryside', "Ticciano, Vico Equense", 'hotel ristorante'],
      ["La Torre del Saracino", 'torredelsaracino', "Seiano, Vico Equense", 'ristorante'],
      ["Ristorante degli Amici", 'ristorantedegliamici_', "Seiano, Vico Equense", 'ristorante pizzeria'],
      ["Capri Blu Seiano Marina", 'capri.blu.seiano.marina', "Seiano, Vico Equense", 'ristorante pizzeria'],
      ["i Baretti Seiano", 'i_baretti_seiano', "Seiano, Vico Equense", 'cocktail food'],
      ["Antico Bagno di Seiano", 'anticobagnodiseiano', "Seiano, Vico Equense", 'lido beach bar'],
      ["Sapori", 'sapori_seiano', "Seiano, Vico Equense", 'pizzeria'],
      ["Ma che Bontà", 'machebontaseiano', "Seiano, Vico Equense", 'pizzeria ristorante'],
      ["Cuore di Pizza", 'cuoredipizza_', "Moiano, Vico Equense", 'ristorante pizzeria'],
      ["Bar Massa", 'bar_massa1955', "Moiano, Vico Equense", 'bar'],
      ["Bar Terzo Tempo", 'barterzotempo_moiano', "Moiano, Vico Equense", 'bar feste eventi'],
      ["Bar La Pergola", 'la_pergola_moiano', "Moiano, Vico Equense", 'bar aperitivi musica'],
      ["Agriturismo Nonno Luigino", 'nonno_luigino', "Massaquano, Vico Equense", 'agriturismo ristorante'],
      ["Il Casale del Mirto", 'casaledelmirto', "Vico Equense", 'ristorante agriturismo'],
      ["Ristorante La Falanghina", 'ristorante_la_falanghina_bonea', "Bonea, Vico Equense", 'ristorante'],
      ["Bar Sport", 'barsport_massalubrense', "Massa Lubrense", 'bar'],
      ["Don Alfonso 1890", 'donalfonso1890', "Sant'Agata sui Due Golfi", 'ristorante hotel eventi'],
      ["Fattoria Terranova", 'fattoriaterranova', "Sant'Agata sui Due Golfi", 'agriturismo'],
      ["White Bar Sant'Agata", 'whitebar_santagata', "Sant'Agata sui Due Golfi", 'bar'],
      ["Relais Blu", 'relaisblu', "Termini, Massa Lubrense", 'hotel ristorante eventi'],
      ["Quattro Passi", 'quattropassi_massalubrense', "Nerano, Massa Lubrense", 'ristorante'],
      ["Lo Scoglio", 'ristoranteloscoglio', "Nerano, Massa Lubrense", 'ristorante lido'],
      ["Ristorante Maria Grazia", 'ristorantemariagrazia', "Nerano, Massa Lubrense", 'ristorante'],
      ["La Perla Nerano", 'la_perla_nerano', "Nerano, Massa Lubrense", 'lido ristorante'],
      ["Ristorante Baia Nerano", 'ristorante_baia_nerano', "Nerano, Massa Lubrense", 'ristorante'],
      ["Musdea Beach & Yacht Bar", 'musdeayachtbar', "Nerano, Massa Lubrense", 'beach bar'],
      ["Mary's Da Luigi", 'marys_da_luigi_nerano', "Nerano, Massa Lubrense", 'ristorante lido'],
      ["Villa Russo", 'villarusso_nerano', "Nerano, Massa Lubrense", 'location eventi'],
      ["La Conca del Sogno", 'concadelsogno', "Marina del Cantone, Massa Lubrense", 'beach club ristorante'],
      ["Taverna del Capitano", 'tavernadelcapitano', "Marina del Cantone, Massa Lubrense", 'ristorante'],
      ["Number Two Club Capri", 'numbertwoclubcapri', "Capri", 'club discoteca'],
      ["Capri Rooftop", 'caprirooftop', "Capri", 'rooftop bar'],
      ["Aumm Aumm Capri", 'aummaumm.capri', "Capri", 'ristorante serate'],
      ["La Fontelina", 'lafontelinacapri', "Capri", 'lido ristorante'],
      ["La Canzone del Mare", 'lacanzonedelmare', "Capri", 'beach club ristorante'],
      ["Bagni Tiberio Capri", 'bagnitiberiocapri', "Capri", 'lido ristorante'],
      ["Lo Smeraldo", 'losmeraldocapri', "Capri", 'beach club ristorante'],
      ["Lo Scoglio delle Sirene", 'loscogliodellesirenecapri', "Capri", 'ristorante lido'],
      ["Da Luigi ai Faraglioni", 'da_luigi_ai_faraglioni', "Capri", 'lido ristorante'],
      ["Cantina Villa Verde", 'cantina_villaverde_capri', "Capri", 'wine bar'],
      ["Il Riccio", 'ilricciocapri', "Anacapri", 'beach club ristorante'],
      ["Bar Grotta Azzurra", 'bargrottazzurra', "Anacapri", 'bar'],
      ["La Lanterna Verde", 'lanternaverde_anacapri', "Anacapri", 'ristorante'],
    ]
    for (const [name, handle, town, kindLabel] of LOCALI) {
      const existing = [...byKey.values()].find(
        (s) => normalizePlace(s.detail).replace(/[^a-z0-9]/g, '') === handle.replace(/[^a-z0-9]/g, '')
      )
      if (existing) {
        existing.detail = name
        existing.category = 'hotel-locali'
        if (!existing.towns.includes(town)) existing.towns.push(town)
        existing.searchText += ` ${normalizePlace(`${name} @${handle} ${town} locale ${kindLabel}`)}`
      } else {
        byKey.set(`instagram:${handle}`, {
          key: `instagram:${handle}`, kind: 'instagram', label: 'Instagram · Locale',
          detail: name, href: `https://www.instagram.com/${handle}/`,
          category: 'hotel-locali', events: [], upcoming: [], towns: [town],
          searchText: normalizePlace(`${name} @${handle} ${town} locale ${kindLabel}`),
        })
      }
    }

    /* Artisti/organizzatori segnalati: categoria organizzatori, non locali.
       Gli eventi collegati si agganciano anche per nome in titolo/descrizione
       (le locandine li annunciano senza sempre taggare il profilo). */
    const ARTISTI: Array<[string, string, string, string]> = [
      ['Francesco Pollio', 'francesco.pollio.5', 'Sorrento', 'piano bar live show musica dal vivo prosit'],
    ]
    for (const [name, handle, town, kindLabel] of ARTISTI) {
      const linked = events.filter((e) =>
        normalizePlace(`${e.title} ${e.description}`).includes(normalizePlace(name))
      )
      const existing = [...byKey.values()].find(
        (src) => normalizePlace(src.detail).replace(/[^a-z0-9]/g, '') === handle.replace(/[^a-z0-9]/g, '')
      )
      if (existing) {
        existing.detail = name
        existing.category = 'organizzatori'
        if (!existing.towns.includes(town)) existing.towns.push(town)
        for (const e of linked) if (!existing.events.some((x) => x.id === e.id)) existing.events.push(e)
        existing.searchText += ` ${normalizePlace(`${name} @${handle} ${town} artista ${kindLabel}`)}`
      } else {
        byKey.set(`instagram:${handle}`, {
          key: `instagram:${handle}`, kind: 'instagram', label: 'Instagram · Artista',
          detail: name, href: `https://www.instagram.com/${handle}/`,
          category: 'organizzatori', events: linked, upcoming: [], towns: [town],
          searchText: normalizePlace(`${name} @${handle} ${town} artista ${kindLabel}`),
        })
      }
    }
    if (!byKey.has('instagram:salernocultura_comunesalerno')) {
      byKey.set('instagram:salernocultura_comunesalerno', {
        key: 'instagram:salernocultura_comunesalerno', kind: 'instagram', label: 'Instagram',
        detail: 'Salerno Cultura — Comune di Salerno',
        href: 'https://www.instagram.com/salernocultura_comunesalerno/',
        category: 'comuni', events: [], upcoming: [], towns: ['Salerno'],
        searchText: 'comune salerno cultura eventi teatro musica luci artista salernocultura_comunesalerno',
      })
    }
    if (!byKey.has('web:cultura.comune.salerno.it')) {
      byKey.set('web:cultura.comune.salerno.it', {
        key: 'web:cultura.comune.salerno.it', kind: 'web', label: 'Sito web', detail: 'cultura.comune.salerno.it',
        href: 'https://cultura.comune.salerno.it/', category: 'comuni', events: [], upcoming: [],
        towns: ['Salerno'], searchText: 'comune salerno cultura eventi teatro musica luci artista',
      })
    }
    if (!byKey.has('web:villaggiomusicale.com/francesco-pollio')) {
      byKey.set('web:villaggiomusicale.com/francesco-pollio', {
        key: 'web:villaggiomusicale.com/francesco-pollio', kind: 'web', label: 'Scheda artista',
        detail: 'villaggiomusicale.com/francesco-pollio',
        href: 'https://www.villaggiomusicale.com/servizio/francesco-pollio',
        category: 'organizzatori', events: [], upcoming: [], towns: ['Sorrento'],
        searchText: 'francesco pollio piano bar live show sorrento',
      })
    }

    if (!byKey.has('web:musicontherocks.it')) {
      byKey.set('web:musicontherocks.it', {
        key: 'web:musicontherocks.it', kind: 'web', label: 'Sito web', detail: 'musicontherocks.it',
        href: 'https://www.musicontherocks.it/', category: 'hotel-locali', events: [], upcoming: [],
        towns: ['Positano'], searchText: 'music on the rocks positano club discoteca grotta cosmic love',
      })
    }
    if (!byKey.has('web:prositsorrento.it')) {
      byKey.set('web:prositsorrento.it', {
        key: 'web:prositsorrento.it', kind: 'web', label: 'Sito web', detail: 'prositsorrento.it',
        href: 'https://www.prositsorrento.it/', category: 'hotel-locali', events: [], upcoming: [],
        towns: ['Sorrento'], searchText: 'prosit sorrento prosciutteria wine bar corso italia',
      })
    }
    if (![...byKey.values()].some((s) => /sorrentoweb/i.test(s.detail))) {
      byKey.set('web:sorrentoweb.com', {
        key: 'web:sorrentoweb.com', kind: 'web', label: 'Sito web', detail: 'sorrentoweb.com',
        href: 'https://www.sorrentoweb.com/', category: 'portali', events: [], upcoming: [], towns: [], searchText: '',
      })
    }

    for (const source of byKey.values()) {
      source.events.sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime())
      source.upcoming = source.events.filter((e) => eventEndExclusive(e) > now)
      source.towns = [
        ...new Set([
          ...source.towns,
          ...source.events.map((e) => placeOf(e.location)).filter((t): t is string => !!t),
        ]),
      ].sort((a, b) => a.localeCompare(b, 'it'))
      source.searchText = normalizePlace(
        [
          source.searchText,
          source.detail,
          source.label,
          source.href,
          source.towns.join(' '),
          source.events.map((e) => `${e.title} ${e.location}`).join(' '),
        ].join(' ')
      )
    }

    return groupSources([...byKey.values()])
  }, [events])

  const filtered = useMemo(() => {
    const q = normalizePlace(query)
    return sources.filter(
      (source) =>
        (category === 'all' || source.category === category) &&
        (platform === 'all' || source.channels.some((c) => c.kind === platform)) &&
        (!q || source.searchText.includes(q))
    )
  }, [sources, query, category, platform])

  const socialCount = sources.reduce((n, s) => n + s.channels.filter((c) => c.kind !== 'web').length, 0)
  const webCount = sources.reduce((n, s) => n + s.channels.filter((c) => c.kind === 'web').length, 0)
  const coveredEvents = new Set(sources.flatMap((s) => s.events.map((e) => e.id))).size

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Da dove arrivano le feste</p>
        <h1 className="mt-2 font-display text-[2.6rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.8rem]">
          Fonti e <span className="italic text-vermiglio">profili social</span>
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft">
          Una scheda per ogni location, con sito web e profili social insieme:
          comuni, pro loco, parrocchie, hotel, locali, organizzatori e portali
          locali. Cerca per nome, paese, frazione o festa e tocca una fonte per vedere gli eventi già postati sul sito.
        </p>

        {!loading && !error && (
          <dl className="mt-6 grid max-w-2xl grid-cols-3 border-y-2 border-ink py-4 text-center sm:text-left">
            <div>
              <dt className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">Location e fonti</dt>
              <dd className="font-display text-3xl font-black text-vermiglio">{sources.length}</dd>
            </div>
            <div>
              <dt className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">Social / siti</dt>
              <dd className="font-display text-3xl font-black text-vermiglio">{socialCount} / {webCount}</dd>
            </div>
            <div>
              <dt className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">Schede collegate</dt>
              <dd className="font-display text-3xl font-black text-vermiglio">{coveredEvents}</dd>
            </div>
          </dl>
        )}

        <div className="relative mt-6 max-w-2xl">
          <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca profilo, paese o festa… es. Casarlano"
            aria-label="Cerca fonti e profili social"
            className="w-full rounded-[4px] border border-ink/30 bg-paper-hi py-2.5 pr-10 pl-9 text-base text-ink outline-none transition placeholder:text-ink-faint focus:border-ottanio focus:ring-2 focus:ring-limone/60 sm:py-2 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Cancella ricerca"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1.5 text-ink-faint hover:text-ink"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Filtra per tipo di fonte">
          <FilterChip active={category === 'all'} onClick={() => setCategory('all')}>
            Tutte le fonti
          </FilterChip>
          {CATEGORIES.map((c) => {
            const n = sources.filter((s) => s.category === c.key).length
            if (!n) return null
            return (
              <FilterChip key={c.key} active={category === c.key} onClick={() => setCategory(c.key)}>
                {c.label} · {n}
              </FilterChip>
            )
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-2" aria-label="Filtra per piattaforma">
          {PLATFORMS.map((p) => {
            const n = p.key === 'all' ? sources.length : sources.filter((s) => s.channels.some((c) => c.kind === p.key)).length
            if (!n) return null
            return (
              <FilterChip key={p.key} active={platform === p.key} onClick={() => setPlatform(p.key)}>
                {p.label} · {n}
              </FilterChip>
            )
          })}
        </div>

        {!loading && !error && (
          <p className="mt-3 text-sm text-ink-soft" role="status">
            {filtered.length === 1 ? '1 scheda trovata' : `${filtered.length} schede trovate`}
          </p>
        )}
      </section>

      {loading ? (
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse bg-paper-2" />
          ))}
        </div>
      ) : error ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">{error}</p>
      ) : filtered.length === 0 ? (
        <p className="border-t-2 border-ink py-6 text-[0.95rem] text-ink-soft">
          Nessuna fonte per questa ricerca.{' '}
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setCategory('all')
              setPlatform('all')
            }}
            className="font-bold text-vermiglio underline underline-offset-4"
          >
            Mostra tutte
          </button>
        </p>
      ) : (
        CATEGORIES.map((c) => {
          const group = filtered.filter((s) => s.category === c.key)
          if (!group.length) return null
          return (
            <section key={c.key} className="mt-10">
              <div className="flex items-start gap-3 border-t-2 border-ink pt-5">
                <span className="mt-1 text-vermiglio">{c.icon}</span>
                <div>
                  <h2 className="font-display text-2xl leading-tight font-black text-ink sm:text-3xl">
                    {c.label} <span className="text-vermiglio">· {group.length}</span>
                  </h2>
                  <p className="mt-1 text-sm text-ink-soft">{c.description}</p>
                </div>
              </div>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {group.map((source) => (
                  <SourceCard key={source.key} source={source} />
                ))}
              </ul>
            </section>
          )
        })
      )}
    </main>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-[0.8rem] font-bold transition ${
        active
          ? 'border-vermiglio bg-vermiglio text-paper-hi'
          : 'border-ink/25 bg-paper-hi text-ink-soft hover:border-vermiglio hover:text-vermiglio'
      }`}
    >
      {children}
    </button>
  )
}

function SourceCard({ source }: { source: SourceProfile }) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const panelId = useId()
  const next = source.upcoming[0]
  const postHref = source.channels.find((c) => c.postHref)?.postHref
  const channelSummary =
    source.channels.length === 1
      ? source.channels[0].label
      : `${source.channels.length} canali · sito e social`
  const past = source.events
    .filter((e) => !source.upcoming.some((u) => u.id === e.id))
    .sort((a, b) => eventStart(b).getTime() - eventStart(a).getTime())
  const ordered = [...source.upcoming, ...past]
  const visible = showAll ? ordered : ordered.slice(0, 12)

  return (
    <li className="flex flex-col border border-ink/20 bg-paper-hi p-4 shadow-[3px_3px_0_rgba(38,25,15,0.12)]">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ottanio text-paper-hi">
          <MapPin size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">
            {channelSummary}
          </p>
          <h3 className="font-display text-xl leading-tight font-black break-words text-ink" title={source.name}>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={panelId}
              className="text-left transition hover:text-vermiglio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ottanio"
            >
              {source.name}
            </button>
          </h3>
        </div>
        <span className="shrink-0 text-right">
          <span className="block font-display text-2xl leading-none font-black text-vermiglio">
            {source.upcoming.length}
          </span>
          <span className="mt-1 block text-[0.6rem] font-extrabold tracking-[0.1em] uppercase text-ink-faint">
            in arrivo
          </span>
        </span>
      </div>

      {/* Tutti i canali della location, uno per riga: sito e social insieme. */}
      <ul className="mt-3 divide-y divide-ink/10 border-y border-ink/10" aria-label={`Canali di ${source.name}`}>
        {source.channels.map((channel) => (
          <li key={`${channel.kind}:${channel.detail}`}>
            <a
              href={channel.href}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center gap-2.5 py-2 text-sm transition hover:text-vermiglio focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ottanio"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-2 text-ottanio">
                {platformIcon(channel.kind)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">
                  {channel.label}
                </span>
                <span className="block truncate font-bold text-ink">{channel.detail}</span>
              </span>
              <ExternalLink size={14} className="shrink-0 text-ink-faint" />
            </a>
          </li>
        ))}
      </ul>

      {source.towns.length > 0 && (
        <p className="mt-3 flex flex-wrap gap-1.5">
          {source.towns.slice(0, 5).map((town) => (
            <Link
              key={town}
              to={`/?luogo=${encodeURIComponent(town)}&vista=list`}
              className="rounded-full border border-ink/20 px-2 py-0.5 text-[0.75rem] font-bold text-ink-soft hover:border-vermiglio hover:text-vermiglio"
            >
              {town}
            </Link>
          ))}
          {source.towns.length > 5 && (
            <span className="px-1 py-0.5 text-[0.75rem] font-bold text-ink-faint">
              +{source.towns.length - 5}
            </span>
          )}
        </p>
      )}

      <p className="mt-3 text-sm leading-relaxed text-ink-soft">
        {next ? (
          <>
            Prossima scheda:{' '}
            <Link to={`/evento/${eventSlug(next)}?vista=list`} className="font-bold text-ink underline decoration-vermiglio/40 underline-offset-4 hover:text-vermiglio">
              {next.title}
            </Link>
            {' · '}
            {eventStart(next).toLocaleDateString(currentLocale(), {
              weekday: 'long', day: 'numeric', month: 'long',
            })}
          </>
        ) : source.events.length === 0 ? (
          <>Fonte del territorio da seguire: le sue feste entreranno nel cartellone appena annunciate.</>
        ) : (
          <>Nessuna festa in arrivo collegata; resta nello storico del cartellone.</>
        )}
        <span className="mt-1 block text-[0.8rem] text-ink-faint">
          {source.events.length === 0
            ? 'Nessuna scheda collegata per ora'
            : source.events.length === 1
              ? '1 scheda collegata in totale'
              : `${source.events.length} schede collegate in totale`}
        </span>
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={source.events.length === 0}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="inline-flex min-h-11 items-center gap-1.5 border border-vermiglio bg-vermiglio px-3 py-2 text-[0.8rem] font-bold text-paper-hi transition hover:bg-ink disabled:cursor-not-allowed disabled:border-ink/20 disabled:bg-paper-2 disabled:text-ink-faint"
        >
          <CalendarDays size={14} />
          {open ? 'Nascondi eventi' : `Vedi eventi sul sito${source.events.length ? ` · ${source.events.length}` : ''}`}
          <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {postHref && (
          <a
            href={postHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 px-2 py-2 text-[0.8rem] font-bold text-ottanio underline underline-offset-4"
          >
            <Building2 size={14} />
            Post locandina
          </a>
        )}
      </div>

      {open && source.events.length > 0 && (
        <div id={panelId} className="mt-4 border-t-2 border-ink pt-3">
          <p className="text-[0.7rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">
            Eventi postati sul sito · {source.upcoming.length} in arrivo
            {past.length > 0 ? ` · ${past.length} nello storico` : ''}
          </p>
          <ul className="mt-2 divide-y divide-ink/10">
            {visible.map((event) => {
              const start = eventStart(event)
              const isPast = !source.upcoming.some((u) => u.id === event.id)
              const poster = resolvePoster(event, { thumb: null, updatedAt: null })
              return (
                <li key={event.id}>
                  <Link
                    to={`/evento/${eventSlug(event)}?vista=list`}
                    className="group flex min-h-14 items-center gap-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ottanio"
                  >
                    <span className="flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden bg-paper-2 text-center">
                      {poster ? (
                        <img src={poster} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                      ) : (
                        <CalendarDays size={18} className="text-ink-faint" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.72rem] font-extrabold tracking-wide text-vermiglio uppercase">
                        {start.toLocaleDateString(currentLocale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                        {!event.allDay && ` · ${eventTimeLabel(event)}`}
                        {isPast && ' · storico'}
                      </span>
                      <span className="mt-0.5 block leading-snug font-bold text-ink group-hover:text-vermiglio">{localizedTitle(event)}</span>
                      {event.location && <span className="mt-0.5 block truncate text-[0.8rem] text-ink-soft">{localizedLocation(event)}</span>}
                    </span>
                    <span aria-hidden className="shrink-0 font-black text-vermiglio">›</span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {ordered.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-2 min-h-11 w-full border border-ink/25 px-3 py-2 text-sm font-bold text-ink transition hover:border-vermiglio hover:text-vermiglio"
            >
              {showAll ? 'Mostra meno' : `Mostra tutti i ${ordered.length} eventi`}
            </button>
          )}
        </div>
      )}
    </li>
  )
}
