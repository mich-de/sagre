import { useEffect, useState } from 'react'
import { Bell, BellOff, Share, ShieldCheck } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import type { Lang } from '../lib/i18n'
import { INSTALL_COPY } from '../lib/installCopy'
import { disablePush, enablePush, pushState, type PushState } from '../lib/push'

/* Sezione web app del browser: si installa da Safari, Chrome, Edge o dal
 * browser del desktop, senza store. Le notifiche push opt-in funzionano su
 * Android, desktop e su iPhone/iPad dalla schermata Home (iOS 16.4+).
 * Testi propri in 4 lingue: data-no-translate evita che il traduttore DOM
 * li ritraduca sopra. */

const T: Record<Lang, {
  bellTitle: string
  bellText: string
  enable: string
  disable: string
  working: string
  on: string
  denied: string
  needsInstall: string
  unsupported: string
  notConfigured: string
  error: string
}> = {
  it: {
    bellTitle: 'Notifiche push',
    bellText: 'Con la web app installata puoi ricevere le notifiche di YammIT!: le feste di stasera e gli avvisi importanti. Le attivi tu con un tocco e le spegni quando vuoi, da qui o dalle impostazioni del dispositivo.',
    enable: 'Attiva le notifiche',
    disable: 'Disattiva le notifiche',
    working: 'Un attimo…',
    on: 'Notifiche attive su questo dispositivo.',
    denied: 'Permesso negato: riattivalo dalle impostazioni del browser o del dispositivo.',
    needsInstall: 'Su iPhone e iPad prima aggiungi YammIT! alla schermata Home (passi qui sopra), poi aprila da lì e attiva le notifiche.',
    unsupported: 'Questo browser non supporta le notifiche web: prova Chrome su Android o Safari su iPhone/iPad aggiornato.',
    notConfigured: 'Notifiche in preparazione: la web app funziona già, le notifiche arrivano a breve.',
    error: 'Qualcosa non ha funzionato: riprova tra un momento.',
  },
  en: {
    bellTitle: 'Push notifications',
    bellText: 'With the web app installed you can get YammIT! notifications: tonight’s festivals and important notices. You switch them on with one tap and off whenever you like, here or in your device settings.',
    enable: 'Turn on notifications',
    disable: 'Turn off notifications',
    working: 'One moment…',
    on: 'Notifications are on for this device.',
    denied: 'Permission denied: turn it back on in your browser or device settings.',
    needsInstall: 'On iPhone and iPad, first add YammIT! to your Home screen (steps above), then open it from there and turn notifications on.',
    unsupported: 'This browser does not support web notifications: try Chrome on Android or Safari on an up-to-date iPhone/iPad.',
    notConfigured: 'Notifications are being prepared: the web app already works, notifications are coming soon.',
    error: 'Something went wrong: please try again in a moment.',
  },
  es: {
    bellTitle: 'Notificaciones push',
    bellText: 'Con la web app instalada puedes recibir las notificaciones de YammIT!: las fiestas de esta noche y los avisos importantes. Las activas tú con un toque y las apagas cuando quieras, desde aquí o desde los ajustes del dispositivo.',
    enable: 'Activar las notificaciones',
    disable: 'Desactivar las notificaciones',
    working: 'Un momento…',
    on: 'Notificaciones activas en este dispositivo.',
    denied: 'Permiso denegado: vuelve a activarlo en los ajustes del navegador o del dispositivo.',
    needsInstall: 'En iPhone y iPad, primero añade YammIT! a la pantalla de inicio (pasos de arriba), luego ábrela desde allí y activa las notificaciones.',
    unsupported: 'Este navegador no admite notificaciones web: prueba Chrome en Android o Safari en un iPhone/iPad actualizado.',
    notConfigured: 'Notificaciones en preparación: la web app ya funciona, las notificaciones llegan pronto.',
    error: 'Algo no ha funcionado: inténtalo de nuevo en un momento.',
  },
  pt: {
    bellTitle: 'Notificações push',
    bellText: 'Com a web app instalada podes receber as notificações do YammIT!: as festas desta noite e os avisos importantes. Ativas tu com um toque e desligas quando quiseres, aqui ou nas definições do dispositivo.',
    enable: 'Ativar as notificações',
    disable: 'Desativar as notificações',
    working: 'Um momento…',
    on: 'Notificações ativas neste dispositivo.',
    denied: 'Permissão negada: volta a ativá-la nas definições do navegador ou do dispositivo.',
    needsInstall: 'No iPhone e no iPad, primeiro adiciona o YammIT! ao ecrã principal (passos acima), depois abre-o a partir daí e ativa as notificações.',
    unsupported: 'Este navegador não suporta notificações web: tenta o Chrome no Android ou o Safari num iPhone/iPad atualizado.',
    notConfigured: 'Notificações em preparação: a web app já funciona, as notificações chegam em breve.',
    error: 'Algo não funcionou: tenta outra vez daqui a um momento.',
  },
}

const DEVICE_KEYS = ['desktop', 'tablet', 'phone'] as const

export function BrowserApp() {
  const { lang } = useLanguage()
  const copy = INSTALL_COPY[lang]
  const t = T[lang]
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    pushState().then((next) => { if (alive) setState(next) }).catch(() => { if (alive) setState('unsupported') })
    return () => { alive = false }
  }, [])

  const toggle = async () => {
    setBusy(true)
    setFailed(false)
    try {
      setState(state === 'on' ? await disablePush() : await enablePush(lang))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const statusText = failed
    ? t.error
    : state === 'on' ? t.on
    : state === 'denied' ? t.denied
    : state === 'needs-install' ? t.needsInstall
    : state === 'unsupported' ? t.unsupported
    : state === 'not-configured' ? t.notConfigured
    : null

  return (
    <section
      id="iphone"
      data-no-translate
      className="mt-11 scroll-mt-24 border-2 border-ink bg-paper-hi p-4 shadow-[4px_4px_0_#1b2340] sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[0.7rem] font-black tracking-[0.14em] text-vermiglio uppercase">
          {copy.browser.tag}
        </p>
        <span className="inline-flex items-center gap-1 border border-ink/30 bg-paper px-2 py-0.5 text-[0.68rem] font-extrabold text-ink-soft">
          <ShieldCheck size={13} className="text-foglia" aria-hidden />
          {copy.browser.security}
        </span>
      </div>
      <h2 className="mt-1 font-display text-2xl leading-tight font-black text-ink">{copy.browser.title}</h2>
      <p className="mt-2 max-w-3xl text-[0.92rem] leading-relaxed text-ink-soft">{copy.browser.text}</p>

      <div className="mt-5 border-t border-ink/15 pt-4">
        <h3 className="flex items-center gap-2 font-display text-lg leading-tight font-black text-ink">
          <Share size={18} className="text-vermiglio" aria-hidden />
          {copy.devicesTitle}
        </h3>
        <p className="mt-1 max-w-2xl text-[0.88rem] leading-relaxed text-ink-soft">{copy.devicesIntro}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {DEVICE_KEYS.map((key) => {
            const guide = copy.devices[key]
            return (
              <article key={key} className="border-2 border-ink bg-paper p-3 shadow-[2px_2px_0_#1b2340]">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-base leading-none font-black text-ink">{guide.title}</h4>
                  <span className="border border-ink/30 bg-paper-hi px-1.5 py-0.5 text-[0.62rem] font-extrabold tracking-[0.05em] text-ink-soft uppercase">
                    {guide.badge}
                  </span>
                </div>
                <ul className="mt-2.5 space-y-2">
                  {guide.points.map((point, index) => (
                    <li key={point} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink-soft">
                      <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center border border-ink bg-limone font-display text-[0.64rem] font-black text-ink">
                        {index + 1}
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            )
          })}
        </div>
      </div>

      <div className="mt-5 border-t border-ink/15 pt-4">
        <h3 className="flex items-center gap-2 font-display text-lg font-black text-ink">
          <Bell size={18} className="text-vermiglio" aria-hidden /> {t.bellTitle}
        </h3>
        <p className="mt-1 max-w-2xl text-[0.9rem] leading-relaxed text-ink-soft">{t.bellText}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            disabled={busy || state === null || state === 'denied' || state === 'unsupported' || state === 'not-configured'}
            className="stamp-btn tap inline-flex items-center gap-2 border-2 border-ink bg-vermiglio px-4 py-3 text-[0.9rem] font-black text-white shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
          >
            {state === 'on' ? <BellOff size={17} aria-hidden /> : <Bell size={17} aria-hidden />}
            {busy ? t.working : state === 'on' ? t.disable : t.enable}
          </button>
          {statusText ? (
            <p role="status" className="max-w-md text-[0.86rem] leading-snug font-semibold text-ink">{statusText}</p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
