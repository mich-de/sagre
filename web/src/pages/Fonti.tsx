import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AtSign,
  Building2,
  CalendarDays,
  ExternalLink,
  Camera,
  Globe2,
  Hotel,
  Play,
  Landmark,
  Music2,
  Newspaper,
  Search,
  Sparkles,
  Users,
  X,
  ThumbsUp,
} from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import type { CalendarEvent } from '../lib/googleCalendar'
import { eventEndExclusive, eventStart } from '../lib/dates'
import { normalizePlace, placeOf } from '../lib/places'
import { extractContacts, type ContactKind } from '../lib/social'

type SourceKind = Exclude<ContactKind, 'phone' | 'email'>
type CategoryKey =
  | 'comuni'
  | 'comunita'
  | 'hotel-locali'
  | 'organizzatori'
  | 'portali'
  | 'siti'
  | 'profili'

interface SourceProfile {
  key: string
  kind: SourceKind
  label: string
  detail: string
  href: string
  postHref?: string
  category: CategoryKey
  events: CalendarEvent[]
  upcoming: CalendarEvent[]
  towns: string[]
  searchText: string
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

export function Fonti() {
  const { events, loading, error } = useCalendarEvents()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | CategoryKey>('all')
  const [platform, setPlatform] = useState<'all' | SourceKind>('all')

  const sources = useMemo<SourceProfile[]>(() => {
    const now = new Date()
    const byKey = new Map<string, SourceProfile>()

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

    return [...byKey.values()].sort(
      (a, b) =>
        b.upcoming.length - a.upcoming.length ||
        b.events.length - a.events.length ||
        a.detail.localeCompare(b.detail, 'it')
    )
  }, [events])

  const filtered = useMemo(() => {
    const q = normalizePlace(query)
    return sources.filter(
      (source) =>
        (category === 'all' || source.category === category) &&
        (platform === 'all' || source.kind === platform) &&
        (!q || source.searchText.includes(q))
    )
  }, [sources, query, category, platform])

  const socialCount = sources.filter((s) => s.kind !== 'web').length
  const webCount = sources.length - socialCount
  const coveredEvents = new Set(sources.flatMap((s) => s.events.map((e) => e.id))).size

  return (
    <main className="page-x mx-auto max-w-5xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Da dove arrivano le feste</p>
        <h1 className="mt-2 font-display text-[2.6rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.8rem]">
          Fonti e <span className="italic text-vermiglio">profili social</span>
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft">
          Tutti i profili e i siti collegati alle schede del cartellone, raccolti in un
          unico elenco: comuni, pro loco, parrocchie, hotel, locali, organizzatori e
          portali locali. Cerca per nome, paese, frazione o festa.
        </p>

        {!loading && !error && (
          <dl className="mt-6 grid max-w-2xl grid-cols-3 border-y-2 border-ink py-4 text-center sm:text-left">
            <div>
              <dt className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">Fonti</dt>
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
            const n = p.key === 'all' ? sources.length : sources.filter((s) => s.kind === p.key).length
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
            {filtered.length === 1 ? '1 fonte trovata' : `${filtered.length} fonti trovate`}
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
  const next = source.upcoming[0]
  const eventQuery = source.detail.replace(/^@/, '')
  return (
    <li className="flex flex-col border border-ink/20 bg-paper-hi p-4 shadow-[3px_3px_0_rgba(38,25,15,0.12)]">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ottanio text-paper-hi">
          {platformIcon(source.kind)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.65rem] font-extrabold tracking-[0.12em] uppercase text-ink-faint">
            {source.label}
          </p>
          <h3 className="truncate font-display text-xl leading-tight font-black text-ink" title={source.detail}>
            {source.detail}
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

      <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-soft">
        {next ? (
          <>
            Prossima scheda:{' '}
            <strong className="font-bold text-ink">{next.title}</strong>
            {' · '}
            {eventStart(next).toLocaleDateString('it-IT', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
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
        <a
          href={source.href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 border border-vermiglio bg-vermiglio px-3 py-2 text-[0.8rem] font-bold text-paper-hi transition hover:bg-ink"
        >
          <ExternalLink size={14} />
          Apri {source.kind === 'web' ? 'sito' : 'profilo'}
        </a>
        <Link
          to={`/?q=${encodeURIComponent(eventQuery)}&vista=list`}
          className="inline-flex items-center gap-1.5 border border-ink/30 px-3 py-2 text-[0.8rem] font-bold text-ink transition hover:border-vermiglio hover:text-vermiglio"
        >
          <CalendarDays size={14} />
          Vedi eventi
        </Link>
        {source.postHref && (
          <a
            href={source.postHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2 py-2 text-[0.8rem] font-bold text-ottanio underline underline-offset-4"
          >
            <Building2 size={14} />
            Post locandina
          </a>
        )}
      </div>
    </li>
  )
}
