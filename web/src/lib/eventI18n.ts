import { currentLang, type Lang } from './i18n'
import type { CalendarEvent, EventTranslation } from './googleCalendar'

type Target = Exclude<Lang, 'it'>

/* Traduzioni generate (Argos Translate locale, vedi
 * scripts/translate-events.py) arrivano in events.json da GitHub.
 * Questo fallback deterministico copre gli eventi nuovi caricati
 * dall'automazione prima che il JSON traduzioni venga rigenerato:
 * frasi ricorrenti + glossario, nomi propri intatti. */
const PHRASES: Array<[RegExp, Record<Target, string>]> = [
  [/ingresso libero/gi, { en: 'free admission', es: 'entrada gratuita', pt: 'entrada gratuita' }],
  [/ingresso gratuito/gi, { en: 'free admission', es: 'entrada gratuita', pt: 'entrada gratuita' }],
  [/ingresso a pagamento/gi, { en: 'paid admission', es: 'entrada de pago', pt: 'entrada paga' }],
  [/prenotazione obbligatoria/gi, { en: 'booking required', es: 'reserva obligatoria', pt: 'reserva obrigatória' }],
  [/prenotazioni obbligatorie/gi, { en: 'booking required', es: 'reserva obligatoria', pt: 'reserva obrigatória' }],
  [/su prenotazione/gi, { en: 'by reservation', es: 'con reserva', pt: 'com reserva' }],
  [/fino a esaurimento (?:posti|capienza)/gi, { en: 'subject to availability', es: 'hasta completar aforo', pt: 'sujeito à lotação' }],
  [/posti limitati/gi, { en: 'limited places', es: 'plazas limitadas', pt: 'lugares limitados' }],
  [/presepe vivente/gi, { en: 'living nativity scene', es: 'belén viviente', pt: 'presépio vivo' }],
  [/presepi viventi/gi, { en: 'living nativity scenes', es: 'belenes vivientes', pt: 'presépios vivos' }],
  [/tombolata scostumata/gi, { en: 'cheeky bingo night', es: 'bingo atrevido', pt: 'tômbola atrevida' }],
  [/tombola scostumata/gi, { en: 'cheeky bingo', es: 'bingo atrevido', pt: 'tômbola atrevida' }],
  [/cenone di capodanno/gi, { en: "New Year's Eve dinner", es: 'cena de Nochevieja', pt: 'jantar de Passagem de Ano' }],
  [/capodanno/gi, { en: "New Year's Eve", es: 'Nochevieja', pt: 'Passagem de Ano' }],
  [/mercatini di natale/gi, { en: 'Christmas markets', es: 'mercados navideños', pt: 'mercados de Natal' }],
  [/mercatino di natale/gi, { en: 'Christmas market', es: 'mercado navideño', pt: 'mercado de Natal' }],
  [/albero di natale/gi, { en: 'Christmas tree', es: 'árbol de Navidad', pt: 'árvore de Natal' }],
  [/babbo natale/gi, { en: 'Father Christmas', es: 'Papá Noel', pt: 'Pai Natal' }],
  [/musica dal vivo/gi, { en: 'live music', es: 'música en vivo', pt: 'música ao vivo' }],
  [/spettacolo teatrale/gi, { en: 'theatre show', es: 'espectáculo teatral', pt: 'espetáculo teatral' }],
  [/centro storico/gi, { en: 'historic centre', es: 'centro histórico', pt: 'centro histórico' }],
  [/lungomare/gi, { en: 'seafront promenade', es: 'paseo marítimo', pt: 'marginal' }],
  [/in caso di pioggia/gi, { en: 'in case of rain', es: 'en caso de lluvia', pt: 'em caso de chuva' }],
  [/evento già svolto,? inserito per lo storico\.?/gi, { en: 'Past event, listed for the archive.', es: 'Evento ya celebrado, incluido en el histórico.', pt: 'Evento já realizado, incluído no histórico.' }],
  [/già svolto/gi, { en: 'already held', es: 'ya celebrado', pt: 'já realizado' }],
  [/da confermare/gi, { en: 'to be confirmed', es: 'por confirmar', pt: 'a confirmar' }],
  [/orario da confermare/gi, { en: 'time to be confirmed', es: 'hora por confirmar', pt: 'hora a confirmar' }],
  [/per informazioni/gi, { en: 'for information', es: 'para información', pt: 'para informações' }],
  [/per info/gi, { en: 'for info', es: 'para información', pt: 'para informações' }],
  [/a partire dalle ore/gi, { en: 'from', es: 'desde las', pt: 'a partir das' }],
  [/a partire dalle/gi, { en: 'from', es: 'desde las', pt: 'a partir das' }],
  [/dalle ore/gi, { en: 'from', es: 'desde las', pt: 'das' }],
  [/alle ore/gi, { en: 'at', es: 'a las', pt: 'às' }],
  [/fino alle ore/gi, { en: 'until', es: 'hasta las', pt: 'até às' }],
  [/fino alle/gi, { en: 'until', es: 'hasta las', pt: 'até às' }],
  [/ore\s+(\d{1,2}[:.]\d{2})/gi, { en: '$1', es: '$1', pt: '$1' }],
  [/tutto il giorno/gi, { en: 'all day', es: 'todo el día', pt: 'todo o dia' }],
  [/ogni giorno/gi, { en: 'every day', es: 'todos los días', pt: 'todos os dias' }],
  [/tutti i giorni/gi, { en: 'every day', es: 'todos los días', pt: 'todos os dias' }],
  [/fine settimana/gi, { en: 'weekend', es: 'fin de semana', pt: 'fim de semana' }],
  [/pro loco/gi, { en: 'local tourist association', es: 'asociación turística local', pt: 'associação turística local' }],
  [/festa patronale/gi, { en: "patron saint's festival", es: 'fiesta patronal', pt: 'festa do padroeiro' }],
  [/sagra/gi, { en: 'food festival', es: 'fiesta gastronómica', pt: 'festa gastronómica' }],
  [/sagre/gi, { en: 'food festivals', es: 'fiestas gastronómicas', pt: 'festas gastronómicas' }],
]

const WORDS: Record<string, Record<Target, string>> = {
  concerto: { en: 'concert', es: 'concierto', pt: 'concerto' },
  concerti: { en: 'concerts', es: 'conciertos', pt: 'concertos' },
  festa: { en: 'festival', es: 'fiesta', pt: 'festa' },
  feste: { en: 'festivals', es: 'fiestas', pt: 'festas' },
  evento: { en: 'event', es: 'evento', pt: 'evento' },
  eventi: { en: 'events', es: 'eventos', pt: 'eventos' },
  natale: { en: 'Christmas', es: 'Navidad', pt: 'Natal' },
  natalizio: { en: 'Christmas', es: 'navideño', pt: 'natalício' },
  natalizia: { en: 'Christmas', es: 'navideña', pt: 'natalícia' },
  natalizi: { en: 'Christmas', es: 'navideños', pt: 'natalícios' },
  presepe: { en: 'nativity scene', es: 'belén', pt: 'presépio' },
  presepi: { en: 'nativity scenes', es: 'belenes', pt: 'presépios' },
  chiesa: { en: 'church', es: 'iglesia', pt: 'igreja' },
  parrocchia: { en: 'parish church', es: 'parroquia', pt: 'paróquia' },
  parrocchiale: { en: 'parish', es: 'parroquial', pt: 'paroquial' },
  piazza: { en: 'square', es: 'plaza', pt: 'praça' },
  piazzale: { en: 'square', es: 'plaza', pt: 'largo' },
  via: { en: 'street', es: 'calle', pt: 'rua' },
  corso: { en: 'avenue', es: 'avenida', pt: 'avenida' },
  teatro: { en: 'theatre', es: 'teatro', pt: 'teatro' },
  comune: { en: 'municipality', es: 'ayuntamiento', pt: 'município' },
  municipio: { en: 'town hall', es: 'ayuntamiento', pt: 'câmara municipal' },
  ingresso: { en: 'admission', es: 'entrada', pt: 'entrada' },
  libero: { en: 'free', es: 'gratuita', pt: 'gratuita' },
  gratuita: { en: 'free', es: 'gratuita', pt: 'gratuita' },
  gratuito: { en: 'free', es: 'gratuito', pt: 'gratuito' },
  gratis: { en: 'free', es: 'gratis', pt: 'grátis' },
  prenotazione: { en: 'booking', es: 'reserva', pt: 'reserva' },
  prenotazioni: { en: 'bookings', es: 'reservas', pt: 'reservas' },
  prenotare: { en: 'book', es: 'reservar', pt: 'reservar' },
  programma: { en: 'programme', es: 'programa', pt: 'programa' },
  spettacolo: { en: 'show', es: 'espectáculo', pt: 'espetáculo' },
  mostra: { en: 'exhibition', es: 'exposición', pt: 'exposição' },
  mercato: { en: 'market', es: 'mercado', pt: 'mercado' },
  mercatini: { en: 'markets', es: 'mercados', pt: 'mercados' },
  cena: { en: 'dinner', es: 'cena', pt: 'jantar' },
  cenone: { en: 'festive dinner', es: 'cena festiva', pt: 'jantar festivo' },
  pranzo: { en: 'lunch', es: 'almuerzo', pt: 'almoço' },
  degustazione: { en: 'tasting', es: 'degustación', pt: 'degustação' },
  stand: { en: 'stalls', es: 'puestos', pt: 'bancas' },
  musica: { en: 'music', es: 'música', pt: 'música' },
  coro: { en: 'choir', es: 'coro', pt: 'coro' },
  orchestra: { en: 'orchestra', es: 'orquesta', pt: 'orquestra' },
  bambini: { en: 'children', es: 'niños', pt: 'crianças' },
  ragazzi: { en: 'young people', es: 'jóvenes', pt: 'jovens' },
  giovani: { en: 'young people', es: 'jóvenes', pt: 'jovens' },
  artigiani: { en: 'artisans', es: 'artesanos', pt: 'artesãos' },
  artigianato: { en: 'crafts', es: 'artesanía', pt: 'artesanato' },
  luci: { en: 'lights', es: 'luces', pt: 'luzes' },
  luminarie: { en: 'festive lights', es: 'iluminación festiva', pt: 'iluminação festiva' },
  accensione: { en: 'switching on', es: 'encendido', pt: 'acendimento' },
  apertura: { en: 'opening', es: 'apertura', pt: 'abertura' },
  chiusura: { en: 'closing', es: 'cierre', pt: 'encerramento' },
  inaugurazione: { en: 'opening', es: 'inauguración', pt: 'inauguração' },
  presentazione: { en: 'presentation', es: 'presentación', pt: 'apresentação' },
  edizione: { en: 'edition', es: 'edición', pt: 'edição' },
  serata: { en: 'evening', es: 'velada', pt: 'noite' },
  sera: { en: 'evening', es: 'noche', pt: 'noite' },
  mattina: { en: 'morning', es: 'mañana', pt: 'manhã' },
  pomeriggio: { en: 'afternoon', es: 'tarde', pt: 'tarde' },
  oggi: { en: 'today', es: 'hoy', pt: 'hoje' },
  domani: { en: 'tomorrow', es: 'mañana', pt: 'amanhã' },
  domenica: { en: 'Sunday', es: 'domingo', pt: 'domingo' },
  sabato: { en: 'Saturday', es: 'sábado', pt: 'sábado' },
  venerdì: { en: 'Friday', es: 'viernes', pt: 'sexta-feira' },
  giovedì: { en: 'Thursday', es: 'jueves', pt: 'quinta-feira' },
  mercoledì: { en: 'Wednesday', es: 'miércoles', pt: 'quarta-feira' },
  martedì: { en: 'Tuesday', es: 'martes', pt: 'terça-feira' },
  lunedì: { en: 'Monday', es: 'lunes', pt: 'segunda-feira' },
  dicembre: { en: 'December', es: 'diciembre', pt: 'dezembro' },
  gennaio: { en: 'January', es: 'enero', pt: 'janeiro' },
  febbraio: { en: 'February', es: 'febrero', pt: 'fevereiro' },
  marzo: { en: 'March', es: 'marzo', pt: 'março' },
  aprile: { en: 'April', es: 'abril', pt: 'abril' },
  maggio: { en: 'May', es: 'mayo', pt: 'maio' },
  giugno: { en: 'June', es: 'junio', pt: 'junho' },
  luglio: { en: 'July', es: 'julio', pt: 'julho' },
  agosto: { en: 'August', es: 'agosto', pt: 'agosto' },
  settembre: { en: 'September', es: 'septiembre', pt: 'setembro' },
  ottobre: { en: 'October', es: 'octubre', pt: 'outubro' },
  novembre: { en: 'November', es: 'noviembre', pt: 'novembro' },
  fonte: { en: 'source', es: 'fuente', pt: 'fonte' },
  organizzato: { en: 'organised', es: 'organizado', pt: 'organizado' },
  organizzata: { en: 'organised', es: 'organizada', pt: 'organizada' },
  con: { en: 'with', es: 'con', pt: 'com' },
  di: { en: 'of', es: 'de', pt: 'de' },
  del: { en: 'of the', es: 'del', pt: 'do' },
  della: { en: 'of the', es: 'de la', pt: 'da' },
  delle: { en: 'of the', es: 'de las', pt: 'das' },
  dei: { en: 'of the', es: 'de los', pt: 'dos' },
  e: { en: 'and', es: 'y', pt: 'e' },
  in: { en: 'in', es: 'en', pt: 'em' },
  a: { en: 'in', es: 'en', pt: 'em' },
  da: { en: 'from', es: 'desde', pt: 'de' },
  per: { en: 'for', es: 'para', pt: 'para' },
  sul: { en: 'on the', es: 'en el', pt: 'no' },
  sulla: { en: 'on the', es: 'en la', pt: 'na' },
  nel: { en: 'in the', es: 'en el', pt: 'no' },
  nella: { en: 'in the', es: 'en la', pt: 'na' },
  il: { en: 'the', es: 'el', pt: 'o' },
  lo: { en: 'the', es: 'el', pt: 'o' },
  la: { en: 'the', es: 'la', pt: 'a' },
  le: { en: 'the', es: 'las', pt: 'as' },
  gli: { en: 'the', es: 'los', pt: 'os' },
  un: { en: 'a', es: 'un', pt: 'um' },
  una: { en: 'a', es: 'una', pt: 'uma' },
  uno: { en: 'a', es: 'uno', pt: 'um' },
}

function preserveCase(source: string, translated: string): string {
  if (!source) return translated
  if (source === source.toUpperCase() && source.length > 2) return translated.toUpperCase()
  if (source[0] === source[0].toUpperCase()) return translated.charAt(0).toUpperCase() + translated.slice(1)
  return translated
}

export function translateEventText(text: string, lang: Lang = currentLang()): string {
  if (!text || lang === 'it') return text
  const target = lang as Target
  const protectedParts: string[] = []
  let out = text.replace(/https?:\/\/\S+|[\w.+-]+@[\w-]+\.[\w.]+|@[\w.]+/g, (m) => {
    protectedParts.push(m)
    return `\uE000${protectedParts.length - 1}\uE001`
  })
  for (const [re, values] of PHRASES) {
    out = out.replace(re, (m, ...groups) => {
      let value = values[target]
      groups.slice(0, -2).forEach((g, i) => { value = value.replace(`$${i + 1}`, String(g ?? '')) })
      return preserveCase(m, value)
    })
  }
  out = out.replace(/[A-Za-zÀ-ÖØ-öø-ÿ']+/g, (word) => {
    const entry = WORDS[word.toLowerCase()]
    return entry ? preserveCase(word, entry[target]) : word
  })
  return out.replace(/\uE000(\d+)\uE001/g, (_, i) => protectedParts[Number(i)] || '')
}

function translationOf(event: CalendarEvent, lang: Lang): EventTranslation | undefined {
  return lang === 'it' ? undefined : event.i18n?.[lang]
}

export function localizedTitle(event: CalendarEvent, lang: Lang = currentLang()): string {
  if (lang === 'it') return event.title
  return translationOf(event, lang)?.title || translateEventText(event.title, lang)
}

export function localizedDescription(event: CalendarEvent, lang: Lang = currentLang()): string {
  if (lang === 'it') return event.description
  return translationOf(event, lang)?.description || translateEventText(event.description, lang)
}

export function localizedLocation(event: CalendarEvent, lang: Lang = currentLang()): string {
  if (lang === 'it') return event.location
  return translationOf(event, lang)?.location || translateEventText(event.location, lang)
}

export function localizedPosterText(event: CalendarEvent, lang: Lang = currentLang()): string {
  if (lang === 'it') return ''
  const stored = translationOf(event, lang)?.posterText
  if (stored) return stored
  const title = localizedTitle(event, lang)
  const location = localizedLocation(event, lang)
  const description = localizedDescription(event, lang)
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return [title, location, description].filter(Boolean).join('\n')
}
