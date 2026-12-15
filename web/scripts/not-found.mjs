// Pagina 404 statica per Vercel e GitHub Pages, generata a ogni build.
// Oltre al messaggio "pagina non trovata", risolve i vecchi indirizzi
// /evento/<slug-vecchio>--<id>/ o /evento/<id>/ portando alla scheda
// canonica quando l'id esiste ancora nel cartellone.

const DICT = {
  it: {
    docTitle: 'Pagina non trovata (404) | YammIT!',
    title: 'Pagina non trovata',
    lead: 'Questa pagina non è nel cartellone. Il link può essere vecchio o l’indirizzo sbagliato.',
    home: 'Torna al cartellone',
    sections: 'Sezioni del cartellone',
    towns: 'Paesi',
    posters: 'Locandine',
    weather: 'Meteo',
    sources: 'Fonti',
  },
  en: {
    docTitle: 'Page not found (404) | YammIT!',
    title: 'Page not found',
    lead: 'This page is not on the board. The link may be old or the address may be wrong.',
    home: 'Back to the board',
    sections: 'Sections of the board',
    towns: 'Towns',
    posters: 'Posters',
    weather: 'Weather',
    sources: 'Sources',
  },
  es: {
    docTitle: 'Página no encontrada (404) | YammIT!',
    title: 'Página no encontrada',
    lead: 'Esta página no está en el cartel. El enlace puede ser antiguo o la dirección incorrecta.',
    home: 'Volver al cartel',
    sections: 'Secciones del cartel',
    towns: 'Pueblos',
    posters: 'Carteles',
    weather: 'Tiempo',
    sources: 'Fuentes',
  },
  pt: {
    docTitle: 'Página não encontrada (404) | YammIT!',
    title: 'Página não encontrada',
    lead: 'Esta página não está no cartaz. A ligação pode ser antiga ou o endereço estar errado.',
    home: 'Voltar ao cartaz',
    sections: 'Secções do cartaz',
    towns: 'Localidades',
    posters: 'Cartazes',
    weather: 'Tempo',
    sources: 'Fontes',
  },
}

export function buildNotFoundPage({ base, slugById }) {
  const safeBase = base.endsWith('/') ? base : `${base}/`
  const eventsJson = JSON.stringify(slugById).replace(/</g, '\\u003c')
  const dictJson = JSON.stringify(DICT).replace(/</g, '\\u003c')
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>Pagina non trovata (404) | YammIT!</title>
<meta name="robots" content="noindex, follow">
<meta name="theme-color" content="#D93A2B">
<link rel="icon" type="image/svg+xml" href="${safeBase}favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Archivo:wght@500;600;700;800;900&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  html { background: #fff3dc; }
  body {
    margin: 0;
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: 24px 16px calc(24px + env(safe-area-inset-bottom));
    color: #1b2340;
    font-family: "Archivo", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background-color: #fff3dc;
    background-image:
      radial-gradient(rgba(93, 72, 50, 0.045) 1px, transparent 1.4px),
      radial-gradient(rgba(184, 58, 30, 0.035) 1px, transparent 1.4px);
    background-position: 0 0, 7px 9px;
    background-size: 13px 13px, 17px 17px;
  }
  .sheet {
    width: min(100%, 34rem);
    overflow: hidden;
    border: 2px solid #1b2340;
    background: #fffaf0;
    box-shadow: 6px 6px 0 #1b2340;
  }
  .strip {
    height: 10px;
    border-bottom: 2px solid #1b2340;
    background: repeating-linear-gradient(90deg, #1b2340 0 16px, #d93a2b 16px 32px, #f2c230 32px 48px, #fff3dc 48px 64px);
  }
  .inner { padding: 26px 22px 28px; text-align: center; }
  .brand {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #1b2340;
  }
  .code {
    margin: 14px 0 0;
    font-family: "Archivo Black", "Archivo", ui-sans-serif, system-ui, sans-serif;
    font-size: clamp(4.5rem, 20vw, 7rem);
    line-height: 0.85;
    letter-spacing: -0.03em;
    color: #d93a2b;
    text-shadow: 4px 4px 0 #1b2340;
  }
  h1 {
    margin: 18px 0 0;
    font-family: "Archivo Black", "Archivo", ui-sans-serif, system-ui, sans-serif;
    font-size: clamp(1.55rem, 6vw, 2.15rem);
    line-height: 1.08;
    color: #1b2340;
  }
  .lead {
    max-width: 28rem;
    margin: 12px auto 0;
    font-size: 0.98rem;
    line-height: 1.6;
    font-weight: 500;
    color: #3d4460;
  }
  .btn {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    margin-top: 22px;
    padding: 12px 20px;
    border: 2px solid #1b2340;
    background: #d93a2b;
    color: #fff;
    box-shadow: 3px 3px 0 #1b2340;
    font-size: 0.96rem;
    font-weight: 800;
    text-decoration: none;
    transition: transform 120ms ease, box-shadow 120ms ease;
  }
  .btn:hover { transform: translate(-1px, -1px); box-shadow: 4px 4px 0 #1b2340; }
  .btn:active { transform: translate(1px, 1px); box-shadow: none; }
  .btn:focus-visible, .links a:focus-visible { outline: 3px solid #d93a2b; outline-offset: 2px; }
  .links {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 14px;
  }
  .links a {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 8px 10px;
    border: 2px solid rgba(27, 35, 64, 0.22);
    background: #fff3dc;
    color: #1b2340;
    font-size: 0.85rem;
    font-weight: 800;
    text-decoration: none;
    transition: border-color 120ms ease, background 120ms ease;
  }
  .links a:hover { border-color: #1b2340; background: #fffaf0; }
  @media (min-width: 640px) {
    .inner { padding: 34px 34px 36px; }
    .links { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
</style>
<script>
(function () {
  var BASE = ${JSON.stringify(safeBase)};
  var EVENTS = ${eventsJson};
  try {
    var rel = decodeURIComponent(location.pathname);
    if (rel.indexOf(BASE) === 0) rel = rel.slice(BASE.length);
    else rel = rel.replace(/^\\/+/, '');
    var match = rel.match(/^evento\\/([^/]+)\\/?$/);
    if (!match) return;
    var param = match[1];
    var cut = param.lastIndexOf('--');
    var id = cut >= 0 ? param.slice(cut + 2) : param;
    var slug = Object.prototype.hasOwnProperty.call(EVENTS, id) ? EVENTS[id] : '';
    if (slug && slug !== param) {
      location.replace(BASE + 'evento/' + slug + '/' + location.search + location.hash);
    }
  } catch (e) {}
})();
</script>
</head>
<body>
<main class="sheet">
  <div class="strip" aria-hidden="true"></div>
  <div class="inner">
    <p class="brand">YammIT! — Penisola sorrentina e dintorni</p>
    <p class="code" aria-hidden="true">404</p>
    <h1 data-i18n="title">Pagina non trovata</h1>
    <p class="lead" data-i18n="lead">Questa pagina non è nel cartellone. Il link può essere vecchio o l’indirizzo sbagliato.</p>
    <a class="btn" href="${safeBase}#/" data-i18n="home">Torna al cartellone</a>
    <nav class="links" aria-label="Sezioni del cartellone" data-i18n-aria="sections">
      <a href="${safeBase}#/paesi" data-i18n="towns">Paesi</a>
      <a href="${safeBase}#/locandine" data-i18n="posters">Locandine</a>
      <a href="${safeBase}#/meteo" data-i18n="weather">Meteo</a>
      <a href="${safeBase}#/fonti" data-i18n="sources">Fonti</a>
    </nav>
  </div>
</main>
<script>
(function () {
  var DICT = ${dictJson};
  var LOCALES = { it: 'it-IT', en: 'en-GB', es: 'es-ES', pt: 'pt-PT' };
  var lang = 'it';
  try {
    var q = new URLSearchParams(location.search).get('lang');
    var nav = (navigator.language || '').slice(0, 2).toLowerCase();
    if (DICT[q]) lang = q;
    else if (DICT[nav]) lang = nav;
  } catch (e) {}
  document.documentElement.lang = LOCALES[lang] || 'it-IT';
  if (DICT[lang].docTitle) document.title = DICT[lang].docTitle;
  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    var key = el.getAttribute('data-i18n');
    if (DICT[lang][key]) el.textContent = DICT[lang][key];
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
    var key = el.getAttribute('data-i18n-aria');
    if (DICT[lang][key]) el.setAttribute('aria-label', DICT[lang][key]);
  });
})();
</script>
</body>
</html>
`
}
