# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## YammIT! — dati, traduzioni, retention

- Eventi sorgente: CSV mensili `data/eventi-AAAA-MM.csv` (separatore `;`), editabili a mano. Italiano è la sorgente.
- Traduzioni contenuti EN/ES/PT: JSON separati per lingua e mese in `data/i18n/<lingua>/<AAAA-MM>.json`, pubblicati su GitHub Pages e scaricati a runtime solo per lingua selezionata e mesi in corso/futuri. Nessun deploy Vercel per sole traduzioni/dati.
- Rigenerare traduzioni (incrementale, solo eventi nuovi/modificati): `python3 scripts/translate-events.py` — modelli Argos Translate locali in `~/.cache/yammit-argos/` (vedi docstring dello script), nessun servizio a pagamento. L'automazione fonti 12h deve eseguirlo dopo aver aggiunto eventi e committare i file lingua/mese toccati.
- Changelog novità sito/app: `data/changelog.json` (pagina Ultimi aggiornamenti, insieme a nuovi eventi/schede aggiornate dai campi CSV `creato`/`aggiornato`/`auto_ai`).
- Retention storico massimo 24 mesi: `python3 scripts/retention-24-mesi.py` (controllo a secco) / `--apply` per eliminare CSV, traduzioni e locandine solo degli eventi con fine oltre soglia. Controllo periodico nell'automazione, con report dei conteggi.
- Ufficio CSV e fonti: pagina `#/admin/csv` (`api/admin-events.js` su Vercel, middleware Vite in locale). Modifica eventi nei CSV mensili, file grezzi e `data/fonti.json` (profili e raggruppamenti della pagina Fonti). In produzione ogni salvataggio è un commit via Git Data API sul branch configurato, senza `[deploy]`: i dati passano da GitHub Pages. Variabili server richieste su Vercel: `ADMIN_PASSWORD`, `GITHUB_TOKEN` (Contents: Read and write); opzionali `GITHUB_REPO`, `GITHUB_BRANCH`, `ADMIN_SESSION_SECRET` (vedi `.env.example`). In locale la password predefinita è `admin`.
- Accesso ufficio con 2FA: si attiva, ruota e disattiva dalla scheda «Sicurezza» dell'ufficio, senza toccare Vercel. Il segreto TOTP (base32, 160 bit; SHA1, 6 cifre, 30 secondi, tolleranza ±1 finestra) viene generato dal server, mostrato come QR/segreto una sola volta e salvato in un blob privato di Vercel Blob (`admin/totp/v1/config.json`) tramite la funzione `api/admin-events.js`; l'attivazione richiede la conferma di un codice a 6 cifre dell'app authenticator. In sviluppo locale lo stesso file va in `web/.yammit-totp.local` (ignorato da git). `ADMIN_TOTP_SECRET` resta solo come fallback opzionale se il sito non ha ancora salvato una configurazione; un segreto non valido blocca l'accesso (fail closed). Se l'archivio Blob non è raggiungibile, il login con password è sospeso.
- Locandine dall'ufficio: nella scheda Eventi il pulsante «Carica locandina» ridimensiona e converte l'immagine in WebP nel browser, poi il salvataggio evento committa insieme `posters-src/<nome>.webp.b64` e la colonna `locandina` (`posters/<nome>.webp?v=...`). La build GitHub Pages decodifica i WebP e rigenera le anteprime OG JPG. Il campo `locandina` accetta ancora URL esterni o percorsi manuali; per togliere la locandina basta premere «Rimuovi» e salvare (il file resta nel repo).
- Instagram `@yammit.app`: nell'ufficio `#/admin/csv` ogni evento con locandina ha il pulsante «Post Instagram» (anteprima 1080×1350 in formato Banditore con i colori YammIT!: fondo carta, testata con marchio e «IL BANDITORE DICE: …», locandina incorniciata, banner vermiglio con data/luogo e `yammit.app`; didascalia modificabile con chiusura «Scheda completa su @yammit.app — link in bio.» e conferma esplicita prima di pubblicare; immagine JPEG salvata in Vercel Blob privato sotto `instagram/` e servita pubblicamente da `api/instagram-image.js` per la Graph API). La card è composta lato server da `api/_instagramCard.mjs` con i font in `api/fonts/` (tracciati vettoriali, nessun font di sistema). In produzione la funzione `api/admin-events.js` usa `IG_ACCESS_TOKEN`, `IG_USER_ID`, `IG_API_VERSION`, `IG_GRAPH_HOST` e `IG_PUBLIC_BASE` (opzionali; base pubblica default `https://yammit.app`) nelle Environment Variables di Vercel; senza token il pulsante resta visibile ma la pubblicazione è bloccata. Resta anche lo script locale `scripts/ig.mjs` (`npm run ig -- <comando>`) con la stessa Graph API ufficiale, credenziali in `web/.env.local` (ignorato da git). Comandi script: `login`, `status`, `refresh`, `prepare <locandina> [--story]` (converte in JPEG 1080x1350 o 1080x1920 in `public/posters/ig/` e stampa l'URL pubblico; dopo `prepare` committa con `[deploy]` nel messaggio, perché un commit di sole locandine non fa partire il deploy Vercel), `publish --image <URL> ... [--caption ...] [--story] [--yes]` (senza `--yes` solo anteprima; più `--image` = carosello). Limite API: 100 post ogni 24 ore.
