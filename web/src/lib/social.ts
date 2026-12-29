/* Profili e contatti ricavati dalla descrizione del calendario.
 *
 * Le descrizioni sono scritte a mano (o da Vera per Michele) e i riferimenti
 * social ci finiscono dentro in forme diverse: la riga «Fonte: Instagram
 * @handle https://…», un URL incollato, un dominio nudo («masanielloartcafe.it»),
 * un telefono per le prenotazioni. Qui li si raccoglie in un elenco pulito da
 * mostrare nella scheda, e la riga Fonte grezza sparisce dal testo: sul
 * cartellone un profilo si guarda in faccia, non si legge in mezzo al menù. */

export type ContactKind = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'whatsapp' | 'web' | 'phone' | 'email'

export interface EventContact {
  kind: ContactKind
  /** Nome del canale: «Instagram», «Sito web», «Telefono». */
  label: string
  /** Quel che si legge sul pulsante: «@govicoequense.it», il dominio, il numero. */
  detail: string
  href: string
  /** Secondo indirizzo dello stesso profilo: il post da cui viene la locandina. */
  extraHref?: string
  extraLabel?: string
  /** Citato nella riga Fonte: va mostrato per primo e come fonte. */
  isSource?: boolean
}

const URL_RE = /https?:\/\/[^\s<>"')]+/gi
/* Dominio nudo, senza schema: «cooperativatasso.com». Il TLD è in elenco
   chiuso apposta, altrimenti «ore 20.30» e i prezzi diventano siti web. */
const BARE_DOMAIN_RE =
  /(?<![@\w])((?:[a-z0-9-]+\.)+(?:it|com|net|org|eu|info|travel|restaurant|bar|cafe|club|events?|site|online))\b(?:\/[^\s<>"')]+)?/gi
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
/* Telefoni italiani: +39 seguito da mobile o fisso, oppure mobile/fisso nudo
   con le spaziature solite. Niente sequenze corte: date e prezzi non telefonano. */
const PHONE_RE =
  /(?:\+39[\s.-]?)?(?:3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}|0\d{2,3}[\s.-]?\d{6,7})\b/g

function cleanUrl(raw: string): string {
  return raw.replace(/[.,;:!?]+$/, '')
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '')
  } catch {
    return url
  }
}

function kindOfUrl(url: string): ContactKind {
  const host = hostOf(url)
  if (/(^|\.)instagram\.com$/i.test(host)) return 'instagram'
  if (/(^|\.)(facebook\.com|fb\.me|fb\.com)$/i.test(host)) return 'facebook'
  if (/(^|\.)tiktok\.com$/i.test(host)) return 'tiktok'
  if (/(^|\.)(youtube\.com|youtu\.be)$/i.test(host)) return 'youtube'
  if (/(^|\.)(whatsapp\.com|wa\.me)$/i.test(host)) return 'whatsapp'
  return 'web'
}

const KIND_LABEL: Record<ContactKind, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
  web: 'Sito web',
  phone: 'Telefono',
  email: 'Email',
}

/** Il primo @handle Instagram della descrizione, per la riga di cartellone. */
export function instagramHandle(description: string): string | null {
  if (!description) return null
  /* Prima la riga Fonte, che è dove l'handle è dichiarato; poi un
     «Instagram @handle» nel testo. Un @ qualsiasi potrebbe essere un artista
     citato, e sulla card deve andare il profilo dell'evento. */
  const fonte = description
    .split(/\r?\n/)
    .filter((line) => /\bFonte\s*:/i.test(line))
    .join(' ')
  if (/instagram/i.test(fonte)) {
    const fromFonte = fonte.match(/@([A-Za-z0-9._]{2,30})/)?.[1]?.replace(/\.+$/, '')
    if (fromFonte) return fromFonte
    const profile = fonte.match(/instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[\s,;)]|$)/i)?.[1]
    if (profile && !/^(?:p|reel|reels|tv|explore|stories)$/i.test(profile)) return profile.replace(/\.+$/, '')
  }
  const named = description.match(/instagram[^@\n]{0,24}@([A-Za-z0-9._]{2,30})/i)?.[1]?.replace(/\.+$/, '')
  return named ?? null
}

export function extractContacts(description: string): {
  contacts: EventContact[]
  /** Citazione testuale della fonte quando non c'è un link diretto. */
  sourceText: string | null
  /** La descrizione senza la riga Fonte e senza le righe di solo URL. */
  text: string
} {
  const contacts: EventContact[] = []
  const seen = new Set<string>()
  const add = (contact: EventContact) => {
    const key = `${contact.kind}:${contact.detail.toLowerCase()}`
    if (seen.has(key)) {
      const existing = contacts.find((c) => `${c.kind}:${c.detail.toLowerCase()}` === key)
      if (existing && contact.isSource && !existing.isSource) {
        existing.isSource = true
        if (!existing.label.startsWith('Fonte')) existing.label = `Fonte · ${existing.label}`
      }
      return
    }
    seen.add(key)
    contacts.push(contact)
  }

  const source = description ?? ''
  const sourceLines = source.split('\n').filter((line) => /\bFonte\s*:/i.test(line))
  const sourceBlob = sourceLines.join('\n')
  const sourceTextRaw = sourceLines
    .map((line) => line.replace(/^.*?\bFonte\s*:\s*/i, '').trim())
    .filter(Boolean)
    .join(' · ')
  const inSource = (value: string) => sourceBlob.toLowerCase().includes(value.toLowerCase())

  /* 1. Il profilo Instagram dichiarato: handle + eventuale post. */
  const handle = instagramHandle(source)
  const urls = (source.match(URL_RE) ?? []).map(cleanUrl)
  const igPost = urls.find((u) => kindOfUrl(u) === 'instagram' && /\/(p|reel|tv)\//i.test(u))
  if (handle) {
    add({
      kind: 'instagram',
      label: 'Instagram',
      detail: `@${handle}`,
      href: `https://www.instagram.com/${handle}/`,
      ...(igPost ? { extraHref: igPost, extraLabel: 'Apri il post originale' } : {}),
      isSource: inSource(`@${handle}`) || (!!igPost && inSource(igPost)),
    })
  }

  /* 2. Gli URL nel testo, social o siti che siano. Il post Instagram già
        agganciato al profilo non si ripete come voce a sé. */
  for (const url of urls) {
    if (url === igPost && handle) continue
    const kind = kindOfUrl(url)
    if (kind === 'instagram') {
      const profile = url.match(/instagram\.com\/([A-Za-z0-9._]+)\/?(?:\?.*)?$/i)?.[1]
      if (profile && !/^(p|reel|tv|explore|stories)$/i.test(profile)) {
        add({ kind, label: inSource(url) ? 'Fonte · Instagram' : 'Instagram', detail: `@${profile}`, href: `https://www.instagram.com/${profile}/`, isSource: inSource(url) })
        continue
      }
      add({ kind, label: inSource(url) ? 'Fonte · Instagram' : 'Instagram', detail: 'Apri il post originale', href: url, isSource: inSource(url) })
      continue
    }
    if (kind === 'tiktok') {
      const profile = url.match(/tiktok\.com\/@([A-Za-z0-9._]+)/i)?.[1]
      add({
        kind,
        label: inSource(url) ? 'Fonte · TikTok' : 'TikTok',
        detail: profile ? `@${profile}` : 'Apri il video originale',
        href: url,
        isSource: inSource(url),
      })
      continue
    }
    const page = url.match(/\/(?:@|channel\/|c\/|user\/)?([A-Za-z0-9._-]+)\/?(?:\?.*)?$/)?.[1]
    add({
      kind,
      label: inSource(url) ? `Fonte · ${KIND_LABEL[kind]}` : KIND_LABEL[kind],
      isSource: inSource(url),
      detail:
        kind === 'whatsapp'
          ? /\/channel\//i.test(url)
            ? 'Canale WhatsApp'
            : 'WhatsApp'
          : kind === 'web'
          ? hostOf(url)
          : page && !/^(watch|shorts|videos|profile\.php)$/i.test(page)
            ? `@${page.replace(/^@/, '')}`
            : KIND_LABEL[kind],
      href: url,
    })
  }

  /* 3. Handle social citati senza URL («su Instagram @…» è già al punto 1;
        qui restano Facebook/TikTok dichiarati a parole). */
  for (const match of source.matchAll(/\b(facebook|tiktok)\b[^@\n]{0,24}@([A-Za-z0-9._]{2,30})/gi)) {
    const kind = match[1].toLowerCase() as ContactKind
    const name = match[2]
    add({
      kind,
      label: inSource(`@${name}`) ? `Fonte · ${KIND_LABEL[kind]}` : KIND_LABEL[kind],
      isSource: inSource(`@${name}`),
      detail: `@${name}`,
      href:
        kind === 'facebook'
          ? `https://www.facebook.com/${name}`
          : `https://www.tiktok.com/@${name}`,
    })
  }

  /* 4. Email e telefoni: le prenotazioni passano da lì. */
  for (const email of source.match(EMAIL_RE) ?? []) {
    add({ kind: 'email', label: 'Email', detail: email, href: `mailto:${email}` })
  }
  for (const rawPhone of source.match(PHONE_RE) ?? []) {
    const digits = rawPhone.replace(/\D/g, '')
    /* Un fisso senza prefisso internazionale ha 9-11 cifre, un mobile 10:
       fuori da lì è qualcos'altro travestito da numero. */
    const national = digits.startsWith('39') && digits.length > 11 ? digits.slice(2) : digits
    if (national.length < 9 || national.length > 11) continue
    const shown = rawPhone.trim().replace(/\s+/g, ' ')
    add({
      kind: 'phone',
      label: 'Telefono',
      detail: shown.startsWith('+') ? shown : `+39 ${shown}`,
      href: `tel:+39${national}`,
    })
  }

  /* 5. Domini nudi («Info: masanielloartcafe.it»), se non già visti come URL.
        Le email sono già uscite: il loro dominio non è un sito da visitare. */
  const withoutEmails = source.replace(EMAIL_RE, ' ')
  for (const match of withoutEmails.matchAll(BARE_DOMAIN_RE)) {
    const domain = match[0].replace(/[.,;:!?]+$/, '')
    if (urls.some((u) => u.toLowerCase().includes(domain.toLowerCase()))) continue
    const kind = kindOfUrl(`https://${domain}`)
    /* «facebook.com/proloco.pimonte»: sul pulsante va il nome della pagina,
       non il marchio ripetuto due volte. */
    const page = domain.match(/\/(@?[A-Za-z0-9._-]+)\/?$/)?.[1]
    add({
      kind,
      label: inSource(domain) ? `Fonte · ${KIND_LABEL[kind]}` : KIND_LABEL[kind],
      isSource: inSource(domain),
      detail:
        kind === 'web'
          ? domain.replace(/^www\./i, '')
          : page
            ? page.startsWith('@')
              ? page
              : `@${page}`
            : KIND_LABEL[kind],
      href: `https://${domain}`,
    })
  }

  /* Ordine da cartellone: prima i social dell'evento, poi il sito, poi i
     contatti diretti per prenotare. */
  const order: ContactKind[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'whatsapp', 'web', 'phone', 'email']
  contacts.sort((a, b) => Number(b.isSource ?? false) - Number(a.isSource ?? false) || order.indexOf(a.kind) - order.indexOf(b.kind))

  /* Il testo mostrato: via la riga Fonte (ora è nella sezione profili) e le
     righe fatte di un solo URL. Il resto resta com'era, menù e prezzi inclusi. */
  const text = source
    .split('\n')
    .filter((line) => !/^\s*Fonte\s*:/i.test(line))
    .filter((line) => !/^\s*https?:\/\/\S+\s*$/.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  const hasClickableSource = contacts.some((c) => c.isSource)
  return { contacts, text, sourceText: hasClickableSource ? null : sourceTextRaw || null }
}
