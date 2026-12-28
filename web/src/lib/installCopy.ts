import type { Lang } from './i18n'

export interface DeviceGuide {
  title: string
  badge: string
  points: string[]
}

export interface InstallCopy {
  badge: string
  button: string
  modalTitle: string
  modalIntro: string
  close: string
  recommended: string
  methodsTitle: string
  apk: {
    tag: string
    title: string
    text: string
    cta: string
    security: string
  }
  browser: {
    tag: string
    title: string
    text: string
    cta: string
    installNow: string
    security: string
  }
  devicesTitle: string
  devicesIntro: string
  devices: {
    desktop: DeviceGuide
    tablet: DeviceGuide
    phone: DeviceGuide
  }
  notificationsTitle: string
  notificationsText: string
  fullGuide: string
  navAndroid: string
  navAndroidSub: string
  navBrowser: string
  navBrowserSub: string
  heroSummary: string
  heroBody: string
  guideEyebrow: string
}

/* Testi dell'installazione in un posto solo: il pannello globale "Installa app",
 * la guida nella pagina App e i riquadri per desktop/tablet/telefono leggono
 * da qui. Quattro lingue complete, resi con data-no-translate. */
export const INSTALL_COPY: Record<Lang, InstallCopy> = {
  it: {
    badge: 'Android · iPhone · Desktop',
    button: 'Installa app',
    modalTitle: 'Installa YammIT!',
    modalIntro: 'Due modi per installare YammIT! su telefono, tablet e desktop. Scegli quello adatto al tuo dispositivo.',
    close: 'Chiudi',
    recommended: 'Consigliato per questo dispositivo',
    methodsTitle: 'Due modi per installare l’app',
    apk: {
      tag: 'Solo Android · telefono e tablet',
      title: 'APK Android, confezionato ad hoc',
      text: 'L’app nativa YammIT! per Android 8.0 o successivo, scaricabile direttamente da yammit.app. Si aggiorna da sola e verifica l’impronta SHA-256 prima di installare la nuova versione. Fuori dal Play Store per una questione di budget.',
      cta: 'Scarica l’APK gratuito',
      security: 'Open source · aggiornamenti automatici · verifica SHA-256',
    },
    browser: {
      tag: 'iPhone · iPad · Android · desktop',
      title: 'Web app del browser',
      text: 'Si installa dal browser come un’app vera, senza store: icona in schermata Home o nel dock, schermo intero e aggiornamenti automatici. Le notifiche push si attivano sia su iOS (16.4 o successivo) sia su Android, dopo l’installazione.',
      cta: 'Come si installa',
      installNow: 'Installa come app del browser',
      security: 'Sempre aggiornata · nessuno store · notifiche push',
    },
    devicesTitle: 'Come si installa, dispositivo per dispositivo',
    devicesIntro: 'Desktop, tablet e telefono: ecco cosa fare.',
    devices: {
      desktop: {
        title: 'Desktop',
        badge: 'Windows · macOS · Linux',
        points: [
          'Apri yammit.app in Chrome o Edge e tocca l’icona di installazione nella barra dell’indirizzo (oppure menu ⋮ → «Installa YammIT!»). Su Mac con Safari: File → Aggiungi al Dock.',
          'Apri l’app installata e attiva le notifiche dalla pagina App.',
        ],
      },
      tablet: {
        title: 'Tablet',
        badge: 'iPad · Android',
        points: [
          'iPad: Safari → Condividi → «Aggiungi alla schermata Home», poi apri l’icona e attiva le notifiche.',
          'Android: scarica l’APK qui sopra oppure Chrome → menu ⋮ → «Installa app» / «Aggiungi alla schermata Home»; le notifiche si attivano dalla pagina App.',
        ],
      },
      phone: {
        title: 'Telefono',
        badge: 'iPhone · Android',
        points: [
          'iPhone: Safari → Condividi → «Aggiungi alla schermata Home», apri l’app dalla Home e attiva le notifiche (iOS 16.4 o successivo).',
          'Android: scarica l’APK qui sopra oppure installa la web app da Chrome; in entrambi i casi puoi attivare le notifiche.',
          'Apri yammit.app direttamente nel browser: da Instagram o WhatsApp i menu di Safari e Chrome non ci sono.',
        ],
      },
    },
    notificationsTitle: 'Notifiche push',
    notificationsText: 'Dopo l’installazione apri l’app e attiva le notifiche dalla pagina App. Su desktop e Android funzionano anche con la web app del browser; su iPhone e iPad serve la web app in schermata Home con iOS 16.4 o successivo.',
    fullGuide: 'Apri la guida completa',
    navAndroid: 'Android · APK',
    navAndroidSub: 'Scarica l’APK gratuito',
    navBrowser: 'Web app del browser',
    navBrowserSub: 'iPhone · iPad · Android · desktop',
    heroSummary: 'Due modi per installarla, su telefono, tablet e desktop: APK Android confezionato ad hoc, oppure web app del browser (iPhone, iPad, Android e desktop) con notifiche push.',
    heroBody: 'Tutto il cartellone di YammIT! in tasca: filtri rapidi Penisola Sorrentina e Costiera Amalfitana, schermata nativa Meteo & Satellite EUMETSAT con animazione nuvole, muro delle locandine con zoom, Swipe night, preferiti e promemoria. Gratuita, senza account e senza pubblicità: due modi per installarla su telefono, tablet e desktop.',
    guideEyebrow: 'Installazione · tutti i dispositivi',
  },
  en: {
    badge: 'Android · iPhone · Desktop',
    button: 'Install app',
    modalTitle: 'Install YammIT!',
    modalIntro: 'Two ways to install YammIT! on phone, tablet and desktop. Pick the one that fits your device.',
    close: 'Close',
    recommended: 'Recommended for this device',
    methodsTitle: 'Two ways to install the app',
    apk: {
      tag: 'Android only · phone and tablet',
      title: 'Dedicated Android APK',
      text: 'The native YammIT! app for Android 8.0 or later, downloadable straight from yammit.app. It updates itself and checks the SHA-256 fingerprint before installing the new version. Not on the Play Store for budget reasons.',
      cta: 'Download the free APK',
      security: 'Open source · automatic updates · SHA-256 check',
    },
    browser: {
      tag: 'iPhone · iPad · Android · desktop',
      title: 'Browser web app',
      text: 'Installs from the browser like a real app, with no store: icon on your Home screen or dock, full screen and automatic updates. Push notifications can be turned on on both iOS (16.4 or later) and Android after installing.',
      cta: 'How to install',
      installNow: 'Install as a browser app',
      security: 'Always up to date · no store · push notifications',
    },
    devicesTitle: 'How to install, device by device',
    devicesIntro: 'Desktop, tablet and phone: here is what to do.',
    devices: {
      desktop: {
        title: 'Desktop',
        badge: 'Windows · macOS · Linux',
        points: [
          'Open yammit.app in Chrome or Edge and click the install icon in the address bar (or menu ⋮ → ‘Install YammIT!’). On Mac with Safari: File → Add to Dock.',
          'Open the installed app and turn on notifications from the App page.',
        ],
      },
      tablet: {
        title: 'Tablet',
        badge: 'iPad · Android',
        points: [
          'iPad: Safari → Share → ‘Add to Home Screen’, then open the icon and turn on notifications.',
          'Android: download the APK above, or Chrome → menu ⋮ → ‘Install app’ / ‘Add to Home screen’; turn on notifications from the App page.',
        ],
      },
      phone: {
        title: 'Phone',
        badge: 'iPhone · Android',
        points: [
          'iPhone: Safari → Share → ‘Add to Home Screen’, open the app from your Home screen and turn on notifications (iOS 16.4 or later).',
          'Android: download the APK above or install the web app from Chrome; either way you can turn on notifications.',
          'Always open yammit.app directly in the browser: Safari and Chrome menus are not available inside Instagram or WhatsApp.',
        ],
      },
    },
    notificationsTitle: 'Push notifications',
    notificationsText: 'After installing, open the app and turn on notifications from the App page. On desktop and Android they also work with the browser web app; on iPhone and iPad you need the Home-screen web app with iOS 16.4 or later.',
    fullGuide: 'Open the full guide',
    navAndroid: 'Android · APK',
    navAndroidSub: 'Download the free APK',
    navBrowser: 'Browser web app',
    navBrowserSub: 'iPhone · iPad · Android · desktop',
    heroSummary: 'Two ways to install it on phone, tablet and desktop: a dedicated Android APK, or the browser web app (iPhone, iPad, Android and desktop) with push notifications.',
    heroBody: 'The whole YammIT! board in your pocket: quick Penisola Sorrentina and Costiera Amalfitana filters, native EUMETSAT Weather & Satellite screen with cloud animation, poster wall with zoom, Swipe night, favourites and reminders. Free, no account and no ads: two ways to install it on phone, tablet and desktop.',
    guideEyebrow: 'Installation · every device',
  },
  es: {
    badge: 'Android · iPhone · Escritorio',
    button: 'Instalar app',
    modalTitle: 'Instala YammIT!',
    modalIntro: 'Dos formas de instalar YammIT! en teléfono, tableta y ordenador. Elige la que mejor se adapte a tu dispositivo.',
    close: 'Cerrar',
    recommended: 'Recomendado para este dispositivo',
    methodsTitle: 'Dos formas de instalar la app',
    apk: {
      tag: 'Solo Android · teléfono y tableta',
      title: 'APK Android hecho a medida',
      text: 'La app nativa de YammIT! para Android 8.0 o posterior, descargable directamente desde yammit.app. Se actualiza sola y comprueba la huella SHA-256 antes de instalar la nueva versión. Fuera de Play Store por una cuestión de presupuesto.',
      cta: 'Descarga el APK gratuito',
      security: 'Código abierto · actualizaciones automáticas · comprobación SHA-256',
    },
    browser: {
      tag: 'iPhone · iPad · Android · escritorio',
      title: 'Web app del navegador',
      text: 'Se instala desde el navegador como una app de verdad, sin tienda: icono en la pantalla de inicio o en el dock, pantalla completa y actualizaciones automáticas. Las notificaciones push se pueden activar tanto en iOS (16.4 o posterior) como en Android después de instalarla.',
      cta: 'Cómo se instala',
      installNow: 'Instalar como app del navegador',
      security: 'Siempre actualizada · sin tienda · notificaciones push',
    },
    devicesTitle: 'Cómo se instala, dispositivo por dispositivo',
    devicesIntro: 'Ordenador, tableta y teléfono: esto es lo que hay que hacer.',
    devices: {
      desktop: {
        title: 'Ordenador',
        badge: 'Windows · macOS · Linux',
        points: [
          'Abre yammit.app en Chrome o Edge y pulsa el icono de instalación en la barra de direcciones (o menú ⋮ → «Instalar YammIT!»). En Mac con Safari: Archivo → Añadir al Dock.',
          'Abre la app instalada y activa las notificaciones desde la página App.',
        ],
      },
      tablet: {
        title: 'Tableta',
        badge: 'iPad · Android',
        points: [
          'iPad: Safari → Compartir → «Añadir a pantalla de inicio», luego abre el icono y activa las notificaciones.',
          'Android: descarga el APK de arriba o Chrome → menú ⋮ → «Instalar app» / «Añadir a pantalla de inicio»; las notificaciones se activan desde la página App.',
        ],
      },
      phone: {
        title: 'Teléfono',
        badge: 'iPhone · Android',
        points: [
          'iPhone: Safari → Compartir → «Añadir a pantalla de inicio», abre la app desde la pantalla de inicio y activa las notificaciones (iOS 16.4 o posterior).',
          'Android: descarga el APK de arriba o instala la web app desde Chrome; en ambos casos puedes activar las notificaciones.',
          'Abre siempre yammit.app directamente en el navegador: los menús de Safari y Chrome no están dentro de Instagram o WhatsApp.',
        ],
      },
    },
    notificationsTitle: 'Notificaciones push',
    notificationsText: 'Después de instalar, abre la app y activa las notificaciones desde la página App. En ordenador y Android también funcionan con la web app del navegador; en iPhone y iPad hace falta la web app en la pantalla de inicio con iOS 16.4 o posterior.',
    fullGuide: 'Abre la guía completa',
    navAndroid: 'Android · APK',
    navAndroidSub: 'Descarga el APK gratuito',
    navBrowser: 'Web app del navegador',
    navBrowserSub: 'iPhone · iPad · Android · escritorio',
    heroSummary: 'Dos formas de instalarla en teléfono, tableta y ordenador: APK Android hecho a medida, o web app del navegador (iPhone, iPad, Android y escritorio) con notificaciones push.',
    heroBody: 'Todo el cartel de YammIT! en el bolsillo: filtros rápidos Península Sorrentina y Costa Amalfitana, pantalla nativa Meteo & Satélite EUMETSAT con animación de nubes, muro de carteles con zoom, Swipe night, favoritos y recordatorios. Gratuita, sin cuenta y sin publicidad: dos formas de instalarla en teléfono, tableta y ordenador.',
    guideEyebrow: 'Instalación · todos los dispositivos',
  },
  pt: {
    badge: 'Android · iPhone · Computador',
    button: 'Instalar app',
    modalTitle: 'Instala o YammIT!',
    modalIntro: 'Duas formas de instalar o YammIT! no telemóvel, tablet e computador. Escolhe a que se adapta ao teu dispositivo.',
    close: 'Fechar',
    recommended: 'Recomendado para este dispositivo',
    methodsTitle: 'Duas formas de instalar a app',
    apk: {
      tag: 'Apenas Android · telemóvel e tablet',
      title: 'APK Android feito à medida',
      text: 'A app nativa do YammIT! para Android 8.0 ou posterior, descarregável diretamente de yammit.app. Atualiza-se sozinha e verifica a impressão SHA-256 antes de instalar a nova versão. Fora da Play Store por uma questão de orçamento.',
      cta: 'Descarrega o APK gratuito',
      security: 'Código aberto · atualizações automáticas · verificação SHA-256',
    },
    browser: {
      tag: 'iPhone · iPad · Android · computador',
      title: 'Web app do navegador',
      text: 'Instala-se a partir do navegador como uma app a sério, sem loja: ícone no ecrã principal ou na dock, ecrã inteiro e atualizações automáticas. As notificações push podem ser ativadas tanto no iOS (16.4 ou posterior) como no Android depois de instalada.',
      cta: 'Como instalar',
      installNow: 'Instalar como app do navegador',
      security: 'Sempre atualizada · sem loja · notificações push',
    },
    devicesTitle: 'Como instalar, dispositivo a dispositivo',
    devicesIntro: 'Computador, tablet e telemóvel: eis o que fazer.',
    devices: {
      desktop: {
        title: 'Computador',
        badge: 'Windows · macOS · Linux',
        points: [
          'Abre yammit.app no Chrome ou Edge e clica no ícone de instalação na barra de endereço (ou menu ⋮ → «Instalar o YammIT!»). No Mac com Safari: Ficheiro → Adicionar à Dock.',
          'Abre a app instalada e ativa as notificações na página App.',
        ],
      },
      tablet: {
        title: 'Tablet',
        badge: 'iPad · Android',
        points: [
          'iPad: Safari → Partilhar → «Adicionar ao ecrã principal», depois abre o ícone e ativa as notificações.',
          'Android: descarrega o APK acima ou Chrome → menu ⋮ → «Instalar app» / «Adicionar ao ecrã principal»; as notificações ativam-se na página App.',
        ],
      },
      phone: {
        title: 'Telemóvel',
        badge: 'iPhone · Android',
        points: [
          'iPhone: Safari → Partilhar → «Adicionar ao ecrã principal», abre a app a partir do ecrã principal e ativa as notificações (iOS 16.4 ou posterior).',
          'Android: descarrega o APK acima ou instala a web app a partir do Chrome; em ambos os casos podes ativar as notificações.',
          'Abre sempre yammit.app diretamente no navegador: os menus do Safari e do Chrome não existem dentro do Instagram ou do WhatsApp.',
        ],
      },
    },
    notificationsTitle: 'Notificações push',
    notificationsText: 'Depois de instalares, abre a app e ativa as notificações na página App. No computador e no Android também funcionam com a web app do navegador; no iPhone e no iPad é precisa a web app no ecrã principal com iOS 16.4 ou posterior.',
    fullGuide: 'Abre o guia completo',
    navAndroid: 'Android · APK',
    navAndroidSub: 'Descarrega o APK gratuito',
    navBrowser: 'Web app do navegador',
    navBrowserSub: 'iPhone · iPad · Android · computador',
    heroSummary: 'Duas formas de a instalar no telemóvel, tablet e computador: APK Android feito à medida, ou web app do navegador (iPhone, iPad, Android e computador) com notificações push.',
    heroBody: 'Todo o cartaz do YammIT! no bolso: filtros rápidos Península Sorrentina e Costa Amalfitana, ecrã nativo Meteo & Satélite EUMETSAT com animação de nuvens, mural de cartazes com zoom, Swipe night, favoritos e lembretes. Gratuita, sem conta e sem publicidade: duas formas de a instalar no telemóvel, tablet e computador.',
    guideEyebrow: 'Instalação · todos os dispositivos',
  },
}
