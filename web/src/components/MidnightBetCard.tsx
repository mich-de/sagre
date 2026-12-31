import { useEffect, useState } from 'react'
import { CloudRain, Sparkles, Umbrella, Wind, X } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'

/* Scherzo di Capodanno chiesto da Michele il 31/12/2026: la «scommessa»
   sul meteo di mezzanotte a Sorrento, solo in applausi, con le probabilità
   del controllo Weather.com delle 19:00. Sparisce da sola alle 03:00
   dell'1/1/2027 (Europe/Rome), senza bisogno di un nuovo deploy. */
const STARTS_AT = Date.parse('2026-12-31T00:00:00+01:00')
const ENDS_AT = Date.parse('2027-01-01T03:00:00+01:00')
const DISMISS_KEY = 'yammit-scommessa-mezzanotte-2026-chiusa'

const TEXT = {
  it: {
    badge: 'Capodanno a Sorrento',
    title: 'La scommessa di mezzanotte: piove o non piove?',
    sub: 'Piazza Tasso — si scommette solo in applausi, niente soldi.',
    midnight: 'Mezzanotte, il brindisi',
    rain: 'Piove',
    dry: 'Non piove',
    midnightNote: 'Quasi asciutto, circa 0,05 mm',
    fireworks: 'Fuochi Marina Piccola, ore 01:00',
    fireworksDry: 'Asciutto',
    fireworksNote: 'Pioggia possibile, circa 1,4 mm',
    odds: 'Quote in applausi',
    massa: 'Massa Lubrense: pioggia 40% a mezzanotte e all’una.',
    wind: 'Raffiche 40–45 km/h: impermeabile con cappuccio, ombrello inutile.',
    programme: 'Programma confermato: Piazza Tasso dalle 23:00, fuochi all’una.',
    source: 'Fonte Weather.com, controllo 19:00 — le previsioni possono cambiare.',
    close: 'Chiudi la scommessa di mezzanotte',
  },
  en: {
    badge: 'New Year’s Eve in Sorrento',
    title: 'The midnight bet: rain or no rain?',
    sub: 'Piazza Tasso — bets are in applause only, no money.',
    midnight: 'Midnight, the toast',
    rain: 'Rain',
    dry: 'No rain',
    midnightNote: 'Nearly dry, about 0.05 mm',
    fireworks: 'Marina Piccola fireworks, 1:00 am',
    fireworksDry: 'Dry',
    fireworksNote: 'Rain possible, about 1.4 mm',
    odds: 'Odds in applause',
    massa: 'Massa Lubrense: rain 40% at midnight and 1:00 am.',
    wind: 'Gusts 40–45 km/h: hooded raincoat, umbrella useless.',
    programme: 'Programme confirmed: Piazza Tasso from 11:00 pm, fireworks at 1:00 am.',
    source: 'Source Weather.com, checked 7:00 pm — forecasts can change.',
    close: 'Close the midnight bet',
  },
  es: {
    badge: 'Fin de Año en Sorrento',
    title: 'La apuesta de medianoche: ¿llueve o no llueve?',
    sub: 'Piazza Tasso — se apuesta solo en aplausos, sin dinero.',
    midnight: 'Medianoche, el brindis',
    rain: 'Llueve',
    dry: 'No llueve',
    midnightNote: 'Casi seco, unos 0,05 mm',
    fireworks: 'Fuegos Marina Piccola, 01:00',
    fireworksDry: 'Seco',
    fireworksNote: 'Lluvia posible, unos 1,4 mm',
    odds: 'Cuotas en aplausos',
    massa: 'Massa Lubrense: lluvia 40% a medianoche y a la una.',
    wind: 'Rachas de 40–45 km/h: impermeable con capucha, paraguas inútil.',
    programme: 'Programa confirmado: Piazza Tasso desde las 23:00, fuegos a la una.',
    source: 'Fuente Weather.com, control 19:00 — el pronóstico puede cambiar.',
    close: 'Cerrar la apuesta de medianoche',
  },
  pt: {
    badge: 'Passagem de Ano em Sorrento',
    title: 'A aposta da meia-noite: chove ou não chove?',
    sub: 'Piazza Tasso — aposta-se só em aplausos, sem dinheiro.',
    midnight: 'Meia-noite, o brinde',
    rain: 'Chove',
    dry: 'Não chove',
    midnightNote: 'Quase seco, cerca de 0,05 mm',
    fireworks: 'Fogo de artifício Marina Piccola, 01:00',
    fireworksDry: 'Seco',
    fireworksNote: 'Chuva possível, cerca de 1,4 mm',
    odds: 'Cotas em aplausos',
    massa: 'Massa Lubrense: chuva 40% à meia-noite e à uma.',
    wind: 'Rajadas de 40–45 km/h: impermeável com capuz, guarda-chuva inútil.',
    programme: 'Programa confirmado: Piazza Tasso a partir das 23:00, fogo à uma.',
    source: 'Fonte Weather.com, controlo 19:00 — a previsão pode mudar.',
    close: 'Fechar a aposta da meia-noite',
  },
} as const

function ProbabilityBar({
  label,
  percent,
  barClass,
}: {
  label: string
  percent: number
  barClass: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[0.8rem] font-extrabold text-ink">{label}</span>
        <span className="font-display text-[1.35rem] leading-none font-black text-ink tabular-nums">
          {percent}%
        </span>
      </div>
      <div
        className="mt-1 h-2.5 border border-ink/60 bg-paper"
        role="img"
        aria-label={`${label}: ${percent}%`}
      >
        <div className={`h-full ${barClass}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export function MidnightBetCard() {
  const { lang } = useLanguage()
  const [now, setNow] = useState(() => Date.now())
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  if (dismissed || now < STARTS_AT || now >= ENDS_AT) return null
  const t = TEXT[lang]

  const close = () => {
    setDismissed(true)
    try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* chiusura solo per questa visita */
    }
  }

  return (
    <section
      aria-label={t.title}
      className="relative mt-2.5 overflow-hidden rounded-2xl border-2 border-ink bg-paper-hi shadow-[4px_4px_0_#d93a2b]"
    >
      <div className="bunting" aria-hidden />
      <div className="p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="inline-flex items-center gap-1.5 bg-vermiglio px-2 py-0.5 text-[0.68rem] font-black tracking-[0.08em] text-white uppercase">
            <Sparkles size={12} aria-hidden />
            {t.badge}
          </p>
          <button
            type="button"
            onClick={close}
            aria-label={t.close}
            className="tap -mt-1 -mr-1 shrink-0 rounded-full border-2 border-ink/25 bg-paper p-1 text-ink transition hover:border-ink hover:bg-limone"
          >
            <X size={15} aria-hidden />
          </button>
        </div>

        <h2 className="mt-2 font-display text-[1.45rem] leading-[1.05] font-black text-ink sm:text-[1.8rem]">
          {t.title}
        </h2>
        <p className="mt-1 text-[0.9rem] font-bold text-ink-soft">{t.sub}</p>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border-2 border-ink/70 bg-paper p-3">
            <p className="flex items-center gap-1.5 text-[0.72rem] font-black tracking-[0.06em] text-ink-soft uppercase">
              <CloudRain size={14} className="text-vermiglio" aria-hidden />
              {t.midnight}
            </p>
            <div className="mt-2 grid gap-2">
              <ProbabilityBar label={t.rain} percent={40} barClass="bg-vermiglio" />
              <ProbabilityBar label={t.dry} percent={60} barClass="bg-limone" />
            </div>
            <p className="mt-2 text-[0.8rem] font-semibold text-ink-soft">
              {t.midnightNote} · {t.odds}: {t.rain} 2,50 · {t.dry} 1,67
            </p>
          </div>

          <div className="rounded-xl border-2 border-ink/70 bg-ink p-3 text-paper-hi">
            <p className="flex items-center gap-1.5 text-[0.72rem] font-black tracking-[0.06em] text-limone uppercase">
              <Sparkles size={14} aria-hidden />
              {t.fireworks}
            </p>
            <div className="mt-2 grid gap-2 [&_span]:text-paper-hi">
              <ProbabilityBar label={t.fireworksDry} percent={60} barClass="bg-limone" />
              <ProbabilityBar label={t.rain} percent={40} barClass="bg-vermiglio" />
            </div>
            <p className="mt-2 text-[0.8rem] font-semibold text-paper-hi/85">
              {t.fireworksNote} · {t.odds}: {t.fireworksDry} 1,67 · {t.rain} 2,50
            </p>
          </div>
        </div>

        <div className="mt-3 grid gap-1 text-[0.85rem] leading-snug font-semibold text-ink sm:grid-cols-2 sm:gap-x-4">
          <p>{t.massa}</p>
          <p className="flex items-start gap-1.5">
            <Wind size={15} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
            <span>{t.wind}</span>
          </p>
          <p className="flex items-start gap-1.5">
            <Umbrella size={15} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
            <span>{t.programme}</span>
          </p>
          <p className="text-ink-soft">{t.source}</p>
        </div>
      </div>
    </section>
  )
}
