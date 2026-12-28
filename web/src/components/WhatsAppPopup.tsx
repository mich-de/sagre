import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AtSign, Check, MessageCircle, ShieldCheck } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import {
  INSTAGRAM_PROFILE_URL,
  OPEN_WHATSAPP_EVENT,
  WHATSAPP_COMMUNITY_URL,
} from '../lib/contacts'
import { WHATSAPP_COPY } from '../lib/whatsappCopy'
import { ActionDialog } from './ActionDialog'

/* Pulsante e pannello WhatsApp/contatti: raccoglie segnalazioni di feste e
 * richieste di contatto. Il link apre il gruppo community ufficiale (non c'è
 * un numero diretto pubblico); Instagram resta l'alternativa per messaggi
 * privati, correzioni e richieste privacy. */
export function WhatsAppPopup() {
  const { lang } = useLanguage()
  const t = WHATSAPP_COPY[lang]
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_WHATSAPP_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_WHATSAPP_EVENT, onOpen)
  }, [])

  const close = useCallback(() => setOpen(false), [])

  if (pathname.startsWith('/admin')) return null
  const onHome = pathname === '/' || pathname.startsWith('/evento')

  return (
    <>
      <button
        type="button"
        data-no-translate
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t.title}
        className={`no-print stamp-btn fixed right-3 z-40 inline-flex h-11 items-center gap-2 rounded-full border-2 border-ink bg-ink px-3.5 text-paper-hi shadow-[3px_3px_0_#f2c230] transition hover:-translate-y-px focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio md:right-4 md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] ${onHome ? 'bottom-[calc(9.625rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(6.25rem+env(safe-area-inset-bottom))]'}`}
      >
        <MessageCircle size={18} strokeWidth={2.5} className="text-limone" aria-hidden />
        <span className="text-[0.82rem] font-extrabold">{t.fab}</span>
      </button>

      <ActionDialog
        open={open}
        onClose={close}
        labelledBy="whatsapp-dialog-title"
        closeLabel={t.close}
        maxWidth="max-w-3xl"
      >
        <div className="p-4 sm:p-6">
          <p className="pr-12 text-[0.7rem] font-black tracking-[0.14em] text-vermiglio uppercase">{t.eyebrow}</p>
          <h2
            id="whatsapp-dialog-title"
            className="mt-1 pr-10 font-display text-2xl leading-tight font-black text-ink sm:text-3xl"
          >
            {t.title}
          </h2>
          <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-ink-soft">{t.intro}</p>

          <div className="mt-4 grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
            <section className="border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#1b2340]">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-limone text-ink">
                  <MessageCircle size={18} strokeWidth={2.5} aria-hidden />
                </span>
                <div>
                  <h3 className="font-display text-lg leading-tight font-black text-ink">{t.eventTitle}</h3>
                  <p className="mt-1 text-[0.88rem] leading-relaxed text-ink-soft">{t.eventText}</p>
                </div>
              </div>

              <p className="mt-3 text-[0.68rem] font-black tracking-[0.12em] text-vermiglio uppercase">
                {t.checklistTitle}
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {t.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[0.86rem] leading-snug text-ink">
                    <Check size={15} strokeWidth={3} className="mt-0.5 shrink-0 text-ottanio" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-col gap-2 border-t border-ink/15 pt-3">
                <a
                  href={WHATSAPP_COMMUNITY_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={close}
                  className="stamp-btn tap inline-flex min-h-11 w-fit items-center gap-2 border-2 border-ink bg-vermiglio px-4 py-2.5 text-[0.9rem] font-black text-white shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink hover:text-limone"
                >
                  <MessageCircle size={18} strokeWidth={2.6} aria-hidden />
                  {t.whatsappCta}
                </a>
                <p className="text-[0.76rem] leading-snug font-semibold text-ink-soft">{t.whatsappNote}</p>
              </div>
            </section>

            <section className="flex flex-col border-2 border-ink bg-paper-hi p-4">
              <div className="flex items-center gap-2">
                <AtSign size={18} className="text-vermiglio" aria-hidden />
                <h3 className="font-display text-lg leading-tight font-black text-ink">{t.contactsTitle}</h3>
              </div>
              <p className="mt-2 text-[0.88rem] leading-relaxed text-ink-soft">{t.contactsText}</p>
              <a
                href={INSTAGRAM_PROFILE_URL}
                target="_blank"
                rel="noreferrer"
                onClick={close}
                className="stamp-btn tap mt-3 inline-flex min-h-11 w-fit items-center gap-2 border-2 border-ink bg-paper px-4 py-2.5 text-[0.86rem] font-extrabold text-ink shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-limone"
              >
                <AtSign size={17} strokeWidth={2.5} aria-hidden />
                {t.instagramCta}
              </a>

              <div className="mt-4 border-t border-ink/15 pt-3">
                <p className="flex items-start gap-2 text-[0.8rem] leading-relaxed text-ink-soft">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-ottanio" aria-hidden />
                  <span>{t.privacyNote}</span>
                </p>
                <Link
                  to="/privacy"
                  onClick={close}
                  className="mt-2 inline-block text-[0.84rem] font-extrabold text-vermiglio underline underline-offset-2"
                >
                  {t.privacyLink}
                </Link>
              </div>
            </section>
          </div>
        </div>
      </ActionDialog>
    </>
  )
}
