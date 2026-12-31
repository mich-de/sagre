export interface EventCategory {
  key: string
  label: string
  color: string
}

/* Colori da tavolozza di stampa: tutti abbastanza scuri da reggere il
   testo chiaro sopra. L'ultima è la categoria di riserva. */
export const CATEGORIES: EventCategory[] = [
  { key: 'tombolata', label: 'Tombole e tombolate', color: '#7A1F5C' },
  { key: 'presepe-vivente', label: 'Presepe vivente', color: '#6B4423' },
  { key: 'concerti', label: 'Concerti', color: '#3E3A8C' },
  { key: 'musei-gratis', label: 'Musei gratis', color: '#315C4D' },
  { key: 'brunch-natalizi', label: 'Brunch natalizi', color: '#8A5A12' },
  { key: 'cenoni-capodanno', label: 'Cenoni di Capodanno', color: '#7A4A12' },
  { key: 'sagra', label: 'Sagre ed eventi culinari', color: '#B83A1E' },
  { key: 'musica', label: 'Musica', color: '#6D2E46' },
  { key: 'mercato', label: 'Mercato', color: '#A96A08' },
  { key: 'natale', label: 'Natale', color: '#1D5C6E' },
  { key: 'sport', label: 'Sport', color: '#55702C' },
  { key: 'spettacolo', label: 'Spettacolo', color: '#9C3D54' },
  { key: 'evento', label: 'Evento', color: '#2E5A88' },
]

const BY_KEY = new Map(CATEGORIES.map((c) => [c.key, c]))
const DEFAULT_CATEGORY = BY_KEY.get('evento') as EventCategory

/* Ordine = priorità di riconoscimento. titleOnly: la regola guarda solo
   il titolo, così una sagra che in descrizione cita un concerto non
   cambia sezione. */
const RULES: Array<{ match: RegExp; key: string; titleOnly?: boolean }> = [
  { match: /musei gratis|domenica al museo/i, key: 'musei-gratis', titleOnly: true },
  /* Il titolo esplicito vince sulla descrizione: «Babbo Natale a
     colazione» è un brunch natalizio, anche se il programma generale
     citato in descrizione parla di una tombolata. */
  { match: /\bbrunch\b|\bbranch\b|christmas breakfast|babbo natale a colazione/i, key: 'brunch-natalizi', titleOnly: true },
  /* Ogni tombola o tombolata esplicita nel titolo (scostumata, d'artista,
     napoletana, solidale, alcolica, tombolone, in piazza) e qualsiasi
     tombola/tombolata scostumata anche in descrizione (pure con parole in mezzo). */
  { match: /\btombol(?:a|ata|ate|e|on[ei]|in[aeio]|acci[ae])\b|\bscostumat[aeio]\b/i, key: 'tombolata', titleOnly: true },
  { match: /tombol(?:a|ata|ate|e|on[ei]|in[aeio])(?:\s+\S+){0,4}\s+scostumat/i, key: 'tombolata' },
  /* Subito dopo: un presepe vivente è anche Natale e spettacolo, ma
     Michele lo vuole in una sezione sua. */
  { match: /presep(?:e|i)\s+viventi?|['’]o\s+presepio/i, key: 'presepe-vivente' },
  /* I concerti veri (nel titolo) hanno una sezione loro, chiesta da
     Michele; DJ set e musica generica restano in Musica. */
  {
    match:
      /concert[oi]|live music|musica dal vivo|\bcoro\b|corale|gospel|orchestra|\bjazz\b|christmas carols|recital/i,
    key: 'concerti',
    titleOnly: true,
  },
  /* Sagre ed eventi culinari (filtro chiesto da Michele): nel titolo
     zeppolate, sapori, street food, cenoni, feste di prodotti.
     Es. la zeppolata solidale dell'Excelsior Vittoria sta qui, non in
     Natale. Solo titolo, così una festa patronale che in descrizione
     cita le zeppole resta nella sua sezione. */
  {
    match:
      /sagra|zeppolata|street[ -]?food|degustazion|sapori|\bgusto\b|gastronom|culinar|cenone|pranzo di natale|pizza a vico|festa (?:del|della|dell['’])\s*(?:olio|torrone|castagna|pesce|vino|birra|formaggio|provolone|limone|arancia|fico|noce|castagne|funghi|tartufo|salsiccia|porchetta|pane|pizza)/i,
    key: 'sagra',
    titleOnly: true,
  },
  { match: /sagra gastronomica|festa gastronomica|evento culinario/i, key: 'sagra' },
  { match: /musica|live|dj set|band/i, key: 'musica' },
  { match: /mercat|fiera|expo|artigian/i, key: 'mercato' },
  { match: /natale|presepe|babbo natale|avvento/i, key: 'natale' },
  { match: /sport|torneo|corsa|maratona|gara/i, key: 'sport' },
  { match: /teatro|spettacolo|danza|cinema/i, key: 'spettacolo' },
]

export function categoryByKey(key?: string | null): EventCategory | null {
  return (key && BY_KEY.get(key)) || null
}

/** L'euristica sul titolo sbaglia spesso sui nomi di fantasia: se
 *  l'organizzatore ha scelto a mano una categoria, quella vince. */
export function categorize(title: string, description: string, override?: string | null): EventCategory {
  const forced = categoryByKey(override)
  if (forced) return forced
  /* Cenoni di Capodanno: sezione sua (Michele). Titolo esplicito
     (cenone/veglione) oppure Capodanno/San Silvestro con cena o
     cenone in descrizione; concerti e feste in piazza restano fuori.
     Il brunch del 1° gennaio resta brunch: ha la precedenza. */
  if (!/\bbrunch\b|babbo natale a colazione/i.test(title)) {
    if (
      /cenone|gran veglione|veglione di (?:capodanno|san silvestro)/i.test(title) ||
      (/(?:capodanno|san silvestro)/i.test(title) && /cenone|\bcena\b/i.test(description))
    )
      return BY_KEY.get('cenoni-capodanno') as EventCategory
  }
  const haystack = `${title} ${description}`
  for (const rule of RULES) {
    if (rule.match.test(rule.titleOnly ? title : haystack)) return BY_KEY.get(rule.key) as EventCategory
  }
  return DEFAULT_CATEGORY
}
