import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, Download, Share, Smartphone, X } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import { OPEN_INSTALL_EVENT } from '../lib/contacts'
import { FALLBACK_USER_APP, fetchUserAppRelease, type UserAppRelease } from '../lib/donate'
import { INSTALL_COPY } from '../lib/installCopy'
import { detectDevice, detectPlatform, type DeviceKind } from '../lib/platform'
import { isStandalone } from '../lib/push'
import { ActionDialog } from './ActionDialog'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DEVICE_KEYS: DeviceKind[] = ['desktop', 'tablet', 'phone']

/* Pulsante e pannello "Installa app": visibile su desktop, tablet e telefono,
 * non solo quando Chrome concede beforeinstallprompt. Spiega i due metodi
 * (APK Android confezionato ad hoc e web app del browser) e la guida per
 * ciascun dispositivo, con il pulsante nativo quando il browser lo offre. */
export function InstallApp() {
  const { lang } = useLanguage()
  const t = INSTALL_COPY[lang]
  const { pathname } = useLocation()
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => isStandalone())
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('install-dismissed') === '1'
    } catch {
      return false
    }
  })
  const [open, setOpen] = useState(false)
  const [release, setRelease] = useState<UserAppRelease>(FALLBACK_USER_APP)
  const [device, setDevice] = useState<DeviceKind>(() => detectDevice())
  const [platform] = useState(() => detectPlatform())
  const guideRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setOpen(false)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener(OPEN_INSTALL_EVENT, onOpen)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener(OPEN_INSTALL_EVENT, onOpen)
    }
  }, [])

  useEffect(() => {
    let alive = true
    fetchUserAppRelease().then((next) => {
      if (alive) setRelease(next)
    })
    return () => {
      alive = false
    }
  }, [])

  const close = useCallback(() => setOpen(false), [])

  const dismissPill = () => {
    try {
      sessionStorage.setItem('install-dismissed', '1')
    } catch {
      // Safari privato o storage bloccato: il pulsante si nasconde lo stesso.
    }
    setDismissed(true)
  }

  const installNative = async () => {
    if (!promptEvent) {
      guideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') {
        setPromptEvent(null)
        setOpen(false)
      }
    } catch {
      setPromptEvent(null)
    }
  }

  const guide = t.devices[device]
  const showPill = !installed && !dismissed && !pathname.startsWith('/admin') && pathname !== '/app'

  return (
    <>
      {showPill && (
        <div
          data-no-translate
          className="no-print fixed bottom-[calc(9.625rem+env(safe-area-inset-bottom))] left-3 z-40 flex items-center gap-1 rounded-full border-2 border-ink bg-limone py-1 pr-1 pl-3 text-ink shadow-[3px_3px_0_#1b2340] md:right-4 md:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:left-auto"
        >
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex h-9 items-center gap-1.5 text-[0.82rem] font-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermiglio"
          >
            <Smartphone size={16} strokeWidth={2.6} aria-hidden />
            <span>{t.button}</span>
          </button>
          <button
            type="button"
            aria-label={t.close}
            onClick={dismissPill}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/10 transition hover:bg-ink/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermiglio"
          >
            <X size={14} strokeWidth={2.8} aria-hidden />
          </button>
        </div>
      )}

      <ActionDialog
        open={open}
        onClose={close}
        labelledBy="install-dialog-title"
        closeLabel={t.close}
        maxWidth="max-w-3xl"
      >
        <div className="p-4 sm:p-6">
          <p className="pr-12 text-[0.7rem] font-black tracking-[0.14em] text-vermiglio uppercase">{t.badge}</p>
          <h2
            id="install-dialog-title"
            className="mt-1 pr-10 font-display text-2xl leading-tight font-black text-ink sm:text-3xl"
          >
            {t.modalTitle}
          </h2>
          <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-ink-soft">{t.modalIntro}</p>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <section className="flex flex-col border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#1b2340]">
              {platform === 'android' && (
                <span className="mb-2 inline-flex w-fit items-center border border-ink bg-limone px-2 py-0.5 text-[0.66rem] font-black tracking-[0.08em] text-ink uppercase">
                  {t.recommended}
                </span>
              )}
              <p className="text-[0.68rem] font-black tracking-[0.12em] text-vermiglio uppercase">{t.apk.tag}</p>
              <h3 className="mt-1 font-display text-lg leading-tight font-black text-ink">{t.apk.title}</h3>
              <p className="mt-1.5 flex-1 text-[0.86rem] leading-relaxed text-ink-soft">{t.apk.text}</p>
              <a
                href={release.apkUrl}
                onClick={close}
                className="stamp-btn tap mt-3 inline-flex min-h-11 w-fit items-center gap-2 border-2 border-ink bg-vermiglio px-4 py-2.5 text-[0.86rem] font-black text-white shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink hover:text-limone"
              >
                <Download size={17} strokeWidth={2.6} aria-hidden />
                {t.apk.cta}
              </a>
              <p className="mt-2 text-[0.76rem] leading-snug font-semibold text-ink-soft">{t.apk.security}</p>
            </section>

            <section className="flex flex-col border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#1b2340]">
              {platform !== 'android' && (
                <span className="mb-2 inline-flex w-fit items-center border border-ink bg-limone px-2 py-0.5 text-[0.66rem] font-black tracking-[0.08em] text-ink uppercase">
                  {t.recommended}
                </span>
              )}
              <p className="text-[0.68rem] font-black tracking-[0.12em] text-vermiglio uppercase">{t.browser.tag}</p>
              <h3 className="mt-1 font-display text-lg leading-tight font-black text-ink">{t.browser.title}</h3>
              <p className="mt-1.5 flex-1 text-[0.86rem] leading-relaxed text-ink-soft">{t.browser.text}</p>
              <button
                type="button"
                onClick={() => void installNative()}
                className="stamp-btn tap mt-3 inline-flex min-h-11 w-fit items-center gap-2 border-2 border-ink bg-ink px-4 py-2.5 text-left text-[0.86rem] font-black text-limone shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-ink-soft"
              >
                {promptEvent ? <Download size={17} strokeWidth={2.6} aria-hidden /> : <Share size={17} strokeWidth={2.6} aria-hidden />}
                {promptEvent ? t.browser.installNow : t.browser.cta}
              </button>
              <p className="mt-2 text-[0.76rem] leading-snug font-semibold text-ink-soft">{t.browser.security}</p>
            </section>
          </div>

          <div ref={guideRef} className="mt-5 scroll-mt-4 border-t-2 border-ink/15 pt-4">
            <h3 className="font-display text-xl leading-tight font-black text-ink">{t.devicesTitle}</h3>
            <p className="mt-1 text-[0.86rem] text-ink-soft">{t.devicesIntro}</p>
            <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label={t.devicesTitle}>
              {DEVICE_KEYS.map((key) => {
                const active = key === device
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDevice(key)}
                    className={`min-h-10 border-2 border-ink px-3 py-2 text-[0.82rem] font-black transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio ${
                      active
                        ? 'bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                        : 'bg-paper text-ink hover:bg-limone/50'
                    }`}
                  >
                    {t.devices[key].title}
                  </button>
                )
              })}
            </div>
            <div
              role="tabpanel"
              className="mt-3 border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#1b2340]"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-display text-lg leading-none font-black text-ink">{guide.title}</h4>
                <span className="border border-ink/30 bg-paper-hi px-2 py-0.5 text-[0.66rem] font-extrabold tracking-[0.06em] text-ink-soft uppercase">
                  {guide.badge}
                </span>
              </div>
              <ul className="mt-2.5 space-y-2">
                {guide.points.map((point, index) => (
                  <li key={point} className="flex gap-2 text-[0.86rem] leading-relaxed text-ink-soft">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-ink bg-limone font-display text-[0.7rem] font-black text-ink">
                      {index + 1}
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 border border-ink/20 bg-paper px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <Bell size={17} className="mt-0.5 shrink-0 text-vermiglio" aria-hidden />
              <div>
                <p className="font-display text-[0.98rem] leading-tight font-black text-ink">{t.notificationsTitle}</p>
                <p className="mt-0.5 max-w-xl text-[0.82rem] leading-relaxed text-ink-soft">{t.notificationsText}</p>
              </div>
            </div>
            <Link
              to="/app?sezione=iphone"
              onClick={close}
              className="stamp-btn tap inline-flex min-h-10 shrink-0 items-center justify-center border-2 border-ink bg-paper-hi px-3 py-2 text-[0.8rem] font-extrabold text-ink transition hover:bg-limone"
            >
              {t.fullGuide}
            </Link>
          </div>
        </div>
      </ActionDialog>
    </>
  )
}
