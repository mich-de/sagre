import { useEffect, useState } from 'react'
import { Coffee, CreditCard, ExternalLink, Heart, Wallet } from 'lucide-react'
import { EMPTY_DONATE_LINKS, fetchDonateLinks, type DonateLinks } from '../lib/donate'

const METHODS = [
  {
    key: 'revolut' as const,
    label: 'Revolut',
    sub: 'Carta, Apple Pay o Revolut',
    icon: CreditCard,
    accent: 'bg-ink text-limone',
  },
  {
    key: 'paypal' as const,
    label: 'PayPal',
    sub: 'Conto PayPal in un tocco',
    icon: Wallet,
    accent: 'bg-vermiglio text-white',
  },
  {
    key: 'buymeacoffee' as const,
    label: 'Buy Me a Coffee',
    sub: 'Offri un caffè veloce',
    icon: Coffee,
    accent: 'bg-limone text-ink',
  },
] as const

export function DonateCoffeeCard({
  compact = false,
  id,
  className = '',
}: {
  compact?: boolean
  id?: string
  className?: string
}) {
  const [links, setLinks] = useState<DonateLinks>(EMPTY_DONATE_LINKS)
  const [pendingName, setPendingName] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchDonateLinks().then((next) => {
      if (alive) setLinks(next)
    })
    return () => {
      alive = false
    }
  }, [])

  return (
    <section
      id={id}
      className={`border-2 border-ink bg-paper-hi p-4 shadow-[4px_4px_0_#1b2340] sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-ink bg-limone text-ink shadow-[2px_2px_0_#1b2340]">
            <Coffee size={20} strokeWidth={2.5} aria-hidden />
          </span>
          <div>
            <p className="text-[0.68rem] font-black tracking-[0.14em] text-vermiglio uppercase">
              Sostieni il progetto
            </p>
            <h3 className="font-display text-xl leading-tight font-black text-ink sm:text-2xl">
              Offrimi un caffè
            </h3>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 border border-ink/30 bg-paper px-2.5 py-1 text-[0.7rem] font-extrabold text-ink-soft">
          <Heart size={12} className="text-vermiglio" aria-hidden />
          Zero pubblicità
        </span>
      </div>

      <p className={`mt-3 text-[0.9rem] leading-relaxed text-ink-soft ${compact ? '' : 'max-w-2xl'}`}>
        YammIT! è un progetto indipendente, gratuito e senza pubblicità. Se ti ha fatto scoprire una bella sagra o
        una festa di paese, puoi offrire un caffè per dare una mano con dominio, manutenzione e futuro approdo sul
        Play Store.
      </p>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {METHODS.map(({ key, label, sub, icon: Icon, accent }) => {
          const href = links[key]
          const baseCls =
            'tap group flex min-h-12 items-center gap-2.5 border-2 border-ink bg-paper px-3 py-2.5 text-left transition hover:-translate-y-px hover:bg-limone/35 hover:shadow-[3px_3px_0_#1b2340]'

          const inner = (
            <>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center border border-ink ${accent}`}>
                <Icon size={16} strokeWidth={2.4} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[0.92rem] leading-tight font-black text-ink" data-no-translate>
                  {label}
                </span>
                <span className="block truncate text-[0.72rem] font-semibold text-ink-soft">{sub}</span>
              </span>
              <ExternalLink size={14} className="shrink-0 text-ink-faint group-hover:text-vermiglio" aria-hidden />
            </>
          )

          if (href) {
            return (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noreferrer"
                onClick={() => setPendingName(null)}
                className={baseCls}
              >
                {inner}
              </a>
            )
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => setPendingName(label)}
              className={baseCls}
            >
              {inner}
            </button>
          )
        })}
      </div>

      {pendingName && (
        <p className="mt-3 border border-ink/25 bg-limone/30 px-3 py-2 text-[0.82rem] font-semibold text-ink">
          Il link diretto per <strong data-no-translate>{pendingName}</strong> è in fase di attivazione e comparirà
          qui a breve. Grazie di cuore per il pensiero!
        </p>
      )}
    </section>
  )
}
