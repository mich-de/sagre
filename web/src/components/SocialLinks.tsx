import { AtSign, Coffee, HeartHandshake, MessageCircle } from 'lucide-react'

/** Contatti ufficiali YammIT!: profilo Instagram, community WhatsApp e sostegno su Revolut/PayPal.
 *  Stessa riga in footer home e pagina Cos'è, senza affollare la hero. */
export function SocialLinks({ className = '' }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.85rem] font-bold ${className}`}>
      <a
        href="https://www.instagram.com/yammit.app/"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-ink-soft transition-colors hover:text-vermiglio"
      >
        <AtSign size={14} aria-hidden />
        <span data-no-translate>@yammit.app</span>
      </a>
      <a
        href="https://chat.whatsapp.com/KBwseFF1v2m9xERd8jd3Z8?s=cl&p=a&iam=2"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-ink-soft transition-colors hover:text-vermiglio"
      >
        <MessageCircle size={14} aria-hidden />
        Entra nella community WhatsApp
      </a>
      <a
        href="https://revolut.me/micdeangelis"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-ink-soft transition-colors hover:text-vermiglio"
      >
        <Coffee size={14} aria-hidden />
        Offrimi un caffè e sostieni YammIT! su Revolut
      </a>
      <a
        href="https://www.paypal.me/ziomicdeangelis"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-ink-soft transition-colors hover:text-vermiglio"
      >
        <HeartHandshake size={14} aria-hidden />
        oppure sostieni YammIT! su PayPal
      </a>
    </p>
  )
}
