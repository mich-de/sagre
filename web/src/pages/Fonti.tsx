import { useEffect, useId, useMemo, useState } from 'react'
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
  MessageCircle,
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
import { PosterImg } from '../components/PosterImg'
import {
  loadFontiConfig,
  platformProfileUrl,
  type FontiAliasConfig,
  type FontiConfig,
} from '../lib/fontiConfig'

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
  group?: string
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
  { key: 'whatsapp', label: 'WhatsApp' },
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
  if (kind === 'whatsapp') return <MessageCircle size={16} />
  return <Globe2 size={16} />
}


/* --- Raggruppamento per location -------------------------------------
   Due canali sono della stessa location se condividono un'identità:
   handle Instagram = dominio senza TLD (@excelsiorvittoria =
   excelsiorvittoria.com), handle = nome in chiaro (Pro Loco Meta =
   prolocometa.com), oppure un alias noto (web/data/fonti.json, editabile
   dall'ufficio) per i casi in cui sito e social si chiamano in modo
   diverso. */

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

function identityTokens(source: RawSource, aliases: FontiAliasConfig[]): Set<string> {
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
  for (const alias of aliases) {
    if (alias.tokens.some((t) => tokens.has(identitySlug(t)))) tokens.add(`alias:${identitySlug(alias.tokens[0])}`)
  }
  return tokens
}

const CATEGORY_PRIORITY: Record<CategoryKey, number> = {
  comuni: 0, comunita: 1, 'hotel-locali': 2, portali: 3,
  organizzatori: 4, siti: 5, profili: 6,
}
const CHANNEL_ORDER: Record<SourceKind, number> = {
  web: 0, instagram: 1, facebook: 2, tiktok: 3, youtube: 4, whatsapp: 5,
}

function groupSources(rawSources: RawSource[], aliases: FontiAliasConfig[]): SourceProfile[] {
  const parent = rawSources.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const byToken = new Map<string, number>()
  const byGroup = new Map<string, number>()
  rawSources.forEach((source, i) => {
    if (source.group) {
      const other = byGroup.get(source.group)
      if (other === undefined) byGroup.set(source.group, i)
      else parent[find(i)] = find(other)
    }
    for (const token of identityTokens(source, aliases)) {
      const other = byToken.get(token)
      if (other === undefined) byToken.set(token, i)
      /* Un gruppo esplicito è una scheda a sé: la pagina ufficiale Luci
         d'Artista sta sul dominio Salerno Cultura, ma non deve fondere
         le due schede. I token uniscono solo fonti senza gruppo o con
         lo stesso gruppo. */
      else if ((source.group || '') === (rawSources[other].group || '')) parent[find(i)] = find(other)
    }
  })

  const groups = new Map<number, RawSource[]>()
  rawSources.forEach((source, i) => {
    const root = find(i)
    groups.set(root, [...(groups.get(root) ?? []), source])
  })

  return [...groups.values()]
    .map((members) => {
      const tokens = new Set(members.flatMap((m) => [...identityTokens(m, aliases)]))
      const alias = aliases.find((a) => a.tokens.some((t) => tokens.has(identitySlug(t))))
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
        eventQuery: alias?.query || channels[0].detail.replace(/^@/, ''),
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
  const [config, setConfig] = useState<FontiConfig | null>(null)

  useEffect(() => {
    let alive = true
    loadFontiConfig().then((loaded) => {
      if (alive) setConfig(loaded)
    })
    return () => {
      alive = false
    }
  }, [])

  const sources = useMemo<SourceProfile[]>(() => {
    if (!config) return []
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

    /* Profili, siti e raggruppamenti vengono da web/data/fonti.json
       (editabile dall'ufficio CSV e fonti). Se un profilo è già arrivato
       da una scheda evento, si arricchisce senza doppioni. */
    const aliases = config.aliases
    const validCategory = (value: string): value is CategoryKey =>
      CATEGORIES.some((c) => c.key === value)
    const platformLabel: Record<SourceKind, string> = {
      instagram: 'Instagram',
      facebook: 'Facebook',
      tiktok: 'TikTok',
      youtube: 'YouTube',
      whatsapp: 'WhatsApp',
      web: 'Sito web',
    }

    for (const cs of config.sources) {
      if (!cs || !cs.name) continue
      const name = cs.name.trim()
      const platform: SourceKind = cs.platform
      const category: CategoryKey = validCategory(cs.category) ? cs.category : 'profili'
      const town = (cs.town || '').trim()
      const keywords = (cs.keywords || '').trim()
      const label = (cs.label || '').trim() || platformLabel[platform]
      const words = normalizePlace(`${name} ${town} ${keywords} ${label}`)

      if (platform === 'web' || platform === 'whatsapp') {
        const url = (cs.url || '').trim()
        const detail = (cs.detail || '').trim() || name
        let existing = [...byKey.values()].find(
          (s) =>
            s.kind === platform &&
            ((url && s.href === url) ||
              normalizePlace(s.detail) === normalizePlace(detail) ||
              normalizePlace(s.detail) === normalizePlace(name))
        )
        if (!existing) {
          const key = `${platform}:${normalizePlace(detail)}`
          existing = {
            key,
            kind: platform,
            label,
            detail,
            href: url,
            category,
            events: [],
            upcoming: [],
            towns: [],
            searchText: '',
          }
          byKey.set(key, existing)
        } else {
          existing.detail = detail
          existing.label = label
          existing.category = category
          if (url) existing.href = url
        }
        if (town && !existing.towns.includes(town)) existing.towns.push(town)
        if (cs.group) existing.group = cs.group
        existing.searchText += ` ${words}`
        continue
      }

      const handle = (cs.handle || '').trim().replace(/^@+/, '')
      if (!handle) continue
      const handleSlug = handle.toLowerCase().replace(/[^a-z0-9]/g, '')
      let existing = [...byKey.values()].find(
        (s) =>
          s.kind === platform &&
          (normalizePlace(s.detail).replace(/^@/, '').replace(/[^a-z0-9]/g, '') === handleSlug ||
            s.href.toLowerCase().includes(`/${handle.toLowerCase()}`))
      )
      if (existing) {
        existing.detail = name
        existing.category = category
        existing.label = label
        if (cs.url) existing.href = cs.url
        if (town && !existing.towns.includes(town)) existing.towns.push(town)
        existing.searchText += ` ${words}`
      } else {
        const key = `${platform}:${handle.toLowerCase()}`
        existing = {
          key,
          kind: platform,
          label,
          detail: name,
          href: cs.url || platformProfileUrl(platform, handle),
          category,
          events: [],
          upcoming: [],
          towns: town ? [town] : [],
          searchText: words,
        }
        byKey.set(key, existing)
      }
      if (cs.group) existing.group = cs.group
      if (cs.linkByName) {
        const needle = normalizePlace(name)
        const linked = events.filter((e) =>
          normalizePlace(`${e.title} ${e.description}`).includes(needle)
        )
        for (const e of linked) if (!existing.events.some((x) => x.id === e.id)) existing.events.push(e)
      }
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

    return groupSources([...byKey.values()], aliases)
  }, [events, config])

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
  const ready = !loading && config !== null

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

        {ready && !error && (
          <dl className="mt-6 grid max-w-2xl grid-cols-3 gap-x-2 border-y-2 border-ink py-4 text-center sm:gap-x-4 sm:text-left">
            <div>
              <dt className="text-[0.62rem] leading-tight font-extrabold tracking-[0.08em] uppercase text-ink-faint sm:text-[0.65rem] sm:tracking-[0.12em]">Location e fonti</dt>
              <dd className="mt-1 font-display text-2xl leading-none font-black tracking-tight whitespace-nowrap text-vermiglio sm:text-3xl">{sources.length}</dd>
            </div>
            <div>
              <dt className="text-[0.62rem] leading-tight font-extrabold tracking-[0.08em] uppercase text-ink-faint sm:text-[0.65rem] sm:tracking-[0.12em]">Social / siti</dt>
              <dd className="mt-1 font-display text-2xl leading-none font-black tracking-tight whitespace-nowrap text-vermiglio sm:text-3xl">{socialCount} / {webCount}</dd>
            </div>
            <div>
              <dt className="text-[0.62rem] leading-tight font-extrabold tracking-[0.08em] uppercase text-ink-faint sm:text-[0.65rem] sm:tracking-[0.12em]">Schede collegate</dt>
              <dd className="mt-1 font-display text-2xl leading-none font-black tracking-tight whitespace-nowrap text-vermiglio sm:text-3xl">{coveredEvents}</dd>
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

        <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pt-0.5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" aria-label="Filtra per tipo di fonte">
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
        <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" aria-label="Filtra per piattaforma">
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

        {ready && !error && (
          <p className="mt-3 text-sm text-ink-soft" role="status">
            {filtered.length === 1 ? '1 scheda trovata' : `${filtered.length} schede trovate`}
          </p>
        )}
      </section>

      {!ready ? (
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
      className={`shrink-0 rounded-full border px-3 py-1.5 text-[0.8rem] font-bold whitespace-nowrap transition ${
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
                        <PosterImg
                          src={poster}
                          alt=""
                          className="h-full w-full object-cover"
                          fallbackNode={<CalendarDays size={18} className="text-ink-faint" />}
                        />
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
