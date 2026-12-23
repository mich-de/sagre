import { useEffect, useState } from 'react'
import { Bell, BellOff, Share, SquarePlus } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import type { Lang } from '../lib/i18n'
import { disablePush, enablePush, pushState, type PushState } from '../lib/push'

/* Sezione iPhone: web app installabile da Safari (niente App Store,
   niente IPA da rifirmare ogni 7 giorni) + notifiche push opt-in.
   Testi propri in 4 lingue: data-no-translate evita che il traduttore
   DOM li ritraduca sopra. */

const T: Record<Lang, {
  eyebrow: string; title: string; intro: string
  steps: [string, string, string]; note: string
  bellTitle: string; bellText: string
  enable: string; disable: string; working: string
  on: string; denied: string; needsInstall: string; unsupported: string; notConfigured: string; error: string
}> = {
  it: {
    eyebrow: 'Per iPhone',
    title: 'YammIT! sul tuo iPhone, senza App Store',
    intro: 'Su iPhone YammIT! si installa come web app gratuita: stessa icona del Banditore in schermata Home, cartellone sempre aggiornato e niente da scaricare dallo store. Serve iOS 16.4 o successivo per le notifiche.',
    steps: [
      'Apri yammit.app in Safari (non da Instagram o WhatsApp: lì il pulsante non c’è).',
      'Tocca Condividi, il quadrato con la freccia in basso.',
      'Scegli «Aggiungi alla schermata Home» e conferma con Aggiungi.',
    ],
    note: 'Da quel momento si apre a tutto schermo come un’app vera e si aggiorna da sola: nessuna rifirma settimanale, nessun costo.',
    bellTitle: 'Notifiche',
    bellText: 'Con la web app in Home puoi ricevere le notifiche di YammIT! (le feste di stasera e gli avvisi importanti). Le attivi tu con un tocco e le spegni quando vuoi, da qui o dalle impostazioni iPhone.',
    enable: 'Attiva le notifiche',
    disable: 'Disattiva le notifiche',
    working: 'Un attimo…',
    on: 'Notifiche attive su questo iPhone.',
    denied: 'Permesso negato: riattivalo da Impostazioni iPhone → Notifiche → YammIT!.',
    needsInstall: 'Prima aggiungi YammIT! alla schermata Home (passi qui sopra), poi aprila da lì e attiva le notifiche.',
    unsupported: 'Questo browser non supporta le notifiche web: apri yammit.app in Safari su iPhone aggiornato.',
    notConfigured: 'Notifiche in preparazione: la web app in Home funziona già, le notifiche arrivano a breve.',
    error: 'Qualcosa non ha funzionato: riprova tra un momento.',
  },
  en: {
    eyebrow: 'For iPhone',
    title: 'YammIT! on your iPhone, no App Store needed',
    intro: 'On iPhone, YammIT! installs as a free web app: the Banditore icon on your Home screen, the board always up to date and nothing to download from a store. Notifications need iOS 16.4 or later.',
    steps: [
      'Open yammit.app in Safari (not from Instagram or WhatsApp: the button is not there).',
      'Tap Share, the square with the arrow at the bottom.',
      'Choose “Add to Home Screen” and confirm with Add.',
    ],
    note: 'From then on it opens full-screen like a real app and updates itself: no weekly re-signing, no cost.',
    bellTitle: 'Notifications',
    bellText: 'With the web app on your Home screen you can get YammIT! notifications (tonight’s festivals and important notices). You switch them on with one tap and off whenever you like, here or in iPhone Settings.',
    enable: 'Turn on notifications',
    disable: 'Turn off notifications',
    working: 'One moment…',
    on: 'Notifications are on for this iPhone.',
    denied: 'Permission denied: turn it back on in iPhone Settings → Notifications → YammIT!.',
    needsInstall: 'First add YammIT! to your Home screen (steps above), then open it from there and turn notifications on.',
    unsupported: 'This browser does not support web notifications: open yammit.app in Safari on an up-to-date iPhone.',
    notConfigured: 'Notifications are being prepared: the Home-screen web app already works, notifications are coming soon.',
    error: 'Something went wrong: please try again in a moment.',
  },
  es: {
    eyebrow: 'Para iPhone',
    title: 'YammIT! en tu iPhone, sin App Store',
    intro: 'En iPhone, YammIT! se instala como web app gratuita: el icono del Banditore en la pantalla de inicio, el tablón siempre actualizado y nada que descargar de una tienda. Las notificaciones necesitan iOS 16.4 o posterior.',
    steps: [
      'Abre yammit.app en Safari (no desde Instagram o WhatsApp: allí el botón no está).',
      'Toca Compartir, el cuadrado con la flecha de abajo.',
      'Elige «Añadir a pantalla de inicio» y confirma con Añadir.',
    ],
    note: 'Desde ese momento se abre a pantalla completa como una app de verdad y se actualiza sola: sin refirmas semanales ni costes.',
    bellTitle: 'Notificaciones',
    bellText: 'Con la web app en la pantalla de inicio puedes recibir las notificaciones de YammIT! (las fiestas de esta noche y los avisos importantes). Las activas tú con un toque y las apagas cuando quieras, desde aquí o desde los ajustes del iPhone.',
    enable: 'Activar las notificaciones',
    disable: 'Desactivar las notificaciones',
    working: 'Un momento…',
    on: 'Notificaciones activas en este iPhone.',
    denied: 'Permiso denegado: vuelve a activarlo en Ajustes del iPhone → Notificaciones → YammIT!.',
    needsInstall: 'Primero añade YammIT! a la pantalla de inicio (pasos de arriba), luego ábrela desde allí y activa las notificaciones.',
    unsupported: 'Este navegador no admite notificaciones web: abre yammit.app en Safari en un iPhone actualizado.',
    notConfigured: 'Notificaciones en preparación: la web app en la pantalla de inicio ya funciona, las notificaciones llegan pronto.',
    error: 'Algo no ha funcionado: inténtalo de nuevo en un momento.',
  },
  pt: {
    eyebrow: 'Para iPhone',
    title: 'YammIT! no teu iPhone, sem App Store',
    intro: 'No iPhone, o YammIT! instala-se como web app gratuita: o ícone do Banditore no ecrã principal, o painel sempre atualizado e nada para descarregar de uma loja. As notificações precisam de iOS 16.4 ou posterior.',
    steps: [
      'Abre yammit.app no Safari (não a partir do Instagram ou do WhatsApp: aí o botão não existe).',
      'Toca em Partilhar, o quadrado com a seta em baixo.',
      'Escolhe «Adicionar ao ecrã principal» e confirma com Adicionar.',
    ],
    note: 'A partir daí abre em ecrã inteiro como uma app a sério e atualiza-se sozinha: sem reassinaturas semanais nem custos.',
    bellTitle: 'Notificações',
    bellText: 'Com a web app no ecrã principal podes receber as notificações do YammIT! (as festas desta noite e os avisos importantes). Ativas tu com um toque e desligas quando quiseres, aqui ou nas definições do iPhone.',
    enable: 'Ativar as notificações',
    disable: 'Desativar as notificações',
    working: 'Um momento…',
    on: 'Notificações ativas neste iPhone.',
    denied: 'Permissão negada: volta a ativá-la em Definições do iPhone → Notificações → YammIT!.',
    needsInstall: 'Primeiro adiciona o YammIT! ao ecrã principal (passos acima), depois abre-o a partir daí e ativa as notificações.',
    unsupported: 'Este navegador não suporta notificações web: abre yammit.app no Safari num iPhone atualizado.',
    notConfigured: 'Notificações em preparação: a web app no ecrã principal já funciona, as notificações chegam em breve.',
    error: 'Algo não funcionou: tenta outra vez daqui a um momento.',
  },
}

export function IphoneApp() {
  const { lang } = useLanguage()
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
    <section id="iphone" data-no-translate className="mt-11 scroll-mt-24 border-2 border-ink bg-paper-hi p-4 shadow-[4px_4px_0_#1b2340] sm:p-6">
      <p className="text-[0.7rem] font-black tracking-[0.14em] text-vermiglio uppercase">{t.eyebrow}</p>
      <h2 className="mt-1 font-display text-2xl leading-tight font-black text-ink">{t.title}</h2>
      <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-ink-soft">{t.intro}</p>

      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {t.steps.map((step, i) => (
          <li key={step} className="border border-ink/25 bg-paper p-3">
            <span className="flex items-center gap-2 font-display text-lg font-black text-vermiglio">
              {i + 1}
              {i === 1 ? <Share size={16} aria-hidden /> : i === 2 ? <SquarePlus size={16} aria-hidden /> : null}
            </span>
            <span className="mt-1 block text-[0.86rem] leading-relaxed text-ink-soft">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[0.86rem] leading-relaxed text-ink-soft">{t.note}</p>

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
