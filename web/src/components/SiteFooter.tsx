import { Link, useLocation } from 'react-router-dom'
import {
  Coffee,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { isChristmasHeaderActive } from '../lib/season'
import { SITE_PAYOFF } from '../lib/site'
import { BrandMark, Wordmark } from './BrandMark'

const EXPLORE_LINKS = [
  { to: '/', label: 'Calendario' },
  { to: '/paesi', label: 'Paesi' },
  { to: '/locandine', label: 'Locandine' },
  { to: '/meteo', label: 'Meteo' },
  { to: '/fonti', label: 'Fonti' },
  { to: '/statistiche', label: 'Statistiche' },
  { to: '/aggiornamenti', label: 'Ultimi aggiornamenti' },
  { to: '/cosa-e', label: 'Cos’è' },
] as const

/* Lucine calde della ghirlanda natalizia lungo il bordo superiore del footer. */
const FOOTER_GARLAND_BULBS: ReadonlyArray<{
  left: number
  top: number
  color: string
  glow: string
  delay: string
  dur: string
}> = [
  { left: 3, top: 8, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0s', dur: '1.8s' },
  { left: 9, top: 15, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.4s', dur: '2.1s' },
  { left: 15, top: 17, color: '#2ea85d', glow: 'rgba(46,168,93,0.85)', delay: '0.8s', dur: '1.9s' },
  { left: 22, top: 10, color: '#ff8a6b', glow: 'rgba(255,138,107,0.85)', delay: '0.2s', dur: '2.2s' },
  { left: 29, top: 9, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.9s', dur: '1.75s' },
  { left: 36, top: 16, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.5s', dur: '2.05s' },
  { left: 43, top: 15, color: '#2ea85d', glow: 'rgba(46,168,93,0.85)', delay: '1.15s', dur: '1.85s' },
  { left: 50, top: 8, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.15s', dur: '2.15s' },
  { left: 57, top: 15, color: '#ff8a6b', glow: 'rgba(255,138,107,0.85)', delay: '0.65s', dur: '1.8s' },
  { left: 64, top: 17, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '1.25s', dur: '2.0s' },
  { left: 71, top: 10, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.35s', dur: '1.9s' },
  { left: 78, top: 9, color: '#2ea85d', glow: 'rgba(46,168,93,0.85)', delay: '0.95s', dur: '2.2s' },
  { left: 85, top: 16, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.55s', dur: '1.7s' },
  { left: 91, top: 15, color: '#ff8a6b', glow: 'rgba(255,138,107,0.85)', delay: '1.1s', dur: '1.95s' },
  { left: 97, top: 8, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.25s', dur: '2.1s' },
]

/* Fiocchi di neve leggeri per il footer natalizio (delay negativi per partenza immediata). */
const FOOTER_SNOWFLAKES: ReadonlyArray<{
  left: number
  size: number
  dur: string
  delay: string
  opacity: number
  crystal?: boolean
  alt?: boolean
}> = [
  { left: 5, size: 5, dur: '9.5s', delay: '-1.4s', opacity: 0.55 },
  { left: 13, size: 10, dur: '12.2s', delay: '-6.1s', opacity: 0.65, crystal: true, alt: true },
  { left: 21, size: 4, dur: '8.8s', delay: '-3.2s', opacity: 0.45 },
  { left: 30, size: 6, dur: '10.6s', delay: '-7.5s', opacity: 0.58, alt: true },
  { left: 39, size: 11, dur: '13.1s', delay: '-4.8s', opacity: 0.62, crystal: true },
  { left: 48, size: 4, dur: '9.1s', delay: '-2.1s', opacity: 0.48, alt: true },
  { left: 57, size: 6, dur: '11.4s', delay: '-8.3s', opacity: 0.6 },
  { left: 66, size: 10, dur: '12.8s', delay: '-5.4s', opacity: 0.68, crystal: true, alt: true },
  { left: 75, size: 5, dur: '9.8s', delay: '-1.9s', opacity: 0.52 },
  { left: 84, size: 11, dur: '11.9s', delay: '-6.9s', opacity: 0.66, crystal: true, alt: true },
  { left: 93, size: 5, dur: '10.2s', delay: '-3.7s', opacity: 0.55 },
]

function FooterSantaHat() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 36 30"
      className="xmas-hat pointer-events-none absolute -top-3.5 -right-2.5 h-7 w-7 drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]"
    >
      <path
        d="M5 21 C7 9, 17 3, 29 8 C26 11, 25 14, 27 17 C21 15, 13 17, 7 22 Z"
        fill="#d93a2b"
        stroke="#1b2340"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9 19 C11 11, 18 7, 25 9" fill="none" stroke="#f2c230" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      <rect x="3" y="19" width="23" height="6.5" rx="3.2" fill="#fffaf0" stroke="#1b2340" strokeWidth="2" transform="rotate(-11 14 22)" />
      <circle cx="30" cy="11.5" r="4" fill="#fffaf0" stroke="#1b2340" strokeWidth="2" />
    </svg>
  )
}

/** Scena natalizia animata del footer (attiva fino al 6 gennaio 2027):
 *  ghirlanda di lucine, neve soffice, Stella Cometa, alberi di Natale
 *  e profili innevati dei borghi della penisola. */
function ChristmasFooterScene() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {/* Bagliore caldo natalizio: rosso soffuso a sinistra, oro stella a destra */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 65% at 14% 25%, rgba(217,58,43,0.22), transparent 72%), radial-gradient(ellipse 46% 60% at 88% 22%, rgba(242,194,48,0.14), transparent 70%)',
        }}
      />

      {/* Filo ondulato + lucine natalizie sotto la striscia tricolor */}
      <svg
        viewBox="0 0 1200 28"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-[2px] h-7 w-full opacity-75"
      >
        <path
          d="M0 4 Q150 26 300 5 Q450 26 600 5 Q750 26 900 5 Q1050 26 1200 4"
          fill="none"
          stroke="#fff3dc"
          strokeWidth="1.5"
          opacity="0.6"
        />
      </svg>
      <div className="absolute inset-x-0 top-[2px] h-8">
        {FOOTER_GARLAND_BULBS.map((bulb, i) => (
          <span
            key={i}
            className="xmas-bulb absolute rounded-full"
            style={{
              left: `${bulb.left}%`,
              top: `${bulb.top}px`,
              width: '7px',
              height: '7px',
              backgroundColor: bulb.color,
              boxShadow: `0 0 9px 2px ${bulb.glow}`,
              animationDelay: bulb.delay,
              animationDuration: bulb.dur,
            }}
          />
        ))}
      </div>

      {/* Nevicata soffice su tutto il footer */}
      <div className="absolute inset-0">
        {FOOTER_SNOWFLAKES.map((f, i) => (
          <span
            key={i}
            className={`xmas-footer-flake absolute top-0 ${f.alt ? 'xmas-footer-flake-alt' : ''}`}
            style={{
              left: `${f.left}%`,
              opacity: f.opacity,
              animationDuration: f.dur,
              animationDelay: f.delay,
            }}
          >
            {f.crystal ? (
              <svg width={f.size} height={f.size} viewBox="0 0 12 12" fill="none" stroke="#fffaf0" strokeWidth="1.2" strokeLinecap="round">
                <path d="M6 1v10M1 6h10M2.5 2.5l7 7M9.5 2.5l-7 7" />
              </svg>
            ) : (
              <span
                className="block rounded-full bg-paper-hi"
                style={{ width: `${f.size}px`, height: `${f.size}px` }}
              />
            )}
          </span>
        ))}
      </div>

      {/* Paesaggio invernale della penisola in basso: colline, borgo con finestre accese, alberi e Stella Cometa */}
      <svg
        viewBox="0 0 1200 130"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-28 w-full opacity-55 sm:h-32 sm:opacity-70"
      >
        <defs>
          <linearGradient id="xmas-footer-comet" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#f2c230" stopOpacity="0" />
            <stop offset="65%" stopColor="#f2c230" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#fff8e7" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Stella Cometa in cielo */}
        <g className="xmas-comet">
          <path d="M910 34 Q985 25 1062 20" fill="none" stroke="url(#xmas-footer-comet)" strokeWidth="4" strokeLinecap="round" />
          <path d="M936 40 Q998 32 1058 24" fill="none" stroke="url(#xmas-footer-comet)" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <polygon
            points="1068,10 1071,17 1079,18 1073,23 1075,31 1068,26 1061,31 1063,23 1057,18 1065,17"
            fill="#f2c230"
            className="xmas-star"
          />
        </g>

        {/* Colline della penisola e crinale innevato */}
        <path d="M0 130 L0 98 Q180 68 380 96 T820 86 T1200 96 L1200 130 Z" fill="#0f1529" opacity="0.65" />
        <path d="M0 98 Q180 68 380 96 T820 86 T1200 96" fill="none" stroke="#fffaf0" strokeWidth="2" opacity="0.32" />

        {/* Borgo di paese con campanile e tetti innevati */}
        <g fill="#0e1426" opacity="0.82">
          <rect x="650" y="80" width="44" height="50" />
          <rect x="702" y="64" width="54" height="66" />
          <rect x="764" y="86" width="50" height="44" />
          <rect x="826" y="48" width="28" height="82" />
          <rect x="862" y="74" width="56" height="56" />
          <rect x="928" y="66" width="52" height="64" />
        </g>
        <g fill="none" stroke="#fffaf0" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.45">
          <path d="M646 80 L672 66 L698 80" />
          <path d="M696 64 L729 46 L762 64" />
          <path d="M820 48 L840 28 L860 48" />
          <path d="M922 66 L954 48 L986 66" />
        </g>
        {/* Finestre calde accese */}
        <g fill="#f2c230" opacity="0.9">
          <rect x="714" y="78" width="7" height="10" rx="1" />
          <rect x="732" y="78" width="7" height="10" rx="1" />
          <rect x="836" y="62" width="8" height="12" rx="4" />
          <rect x="876" y="88" width="7" height="10" rx="1" />
          <rect x="894" y="88" width="7" height="10" rx="1" />
          <rect x="944" y="82" width="7" height="10" rx="1" />
        </g>

        {/* Albero di Natale illuminato sul lato destro */}
        <g>
          <rect x="1084" y="114" width="12" height="16" fill="#5e361c" />
          <polygon points="1090,42 1060,80 1120,80" fill="#1d683d" stroke="#0f1529" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="1090,62 1052,100 1128,100" fill="#185a34" stroke="#0f1529" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="1090,82 1044,118 1136,118" fill="#144d2c" stroke="#0f1529" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M1070 70 Q1090 76 1110 70 M1062 90 Q1090 97 1118 90 M1054 109 Q1090 116 1126 109" fill="none" stroke="#fffaf0" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <circle cx="1079" cy="70" r="3" fill="#f2c230" className="xmas-ornament" />
          <circle cx="1100" cy="74" r="2.8" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '0.5s' }} />
          <circle cx="1072" cy="92" r="3" fill="#ff7359" className="xmas-ornament" style={{ animationDelay: '0.9s' }} />
          <circle cx="1094" cy="94" r="3" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '0.25s' }} />
          <circle cx="1108" cy="106" r="2.8" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '1.2s' }} />
          <polygon
            points="1090,26 1093,34 1102,34 1095,39 1097,47 1090,42 1083,47 1085,39 1078,34 1087,34"
            fill="#f2c230"
            className="xmas-star"
          />
        </g>

        {/* Secondo alberello più piccolo a sinistra */}
        <g opacity="0.85">
          <rect x="116" y="118" width="8" height="12" fill="#5e361c" />
          <polygon points="120,74 100,100 140,100" fill="#1d683d" />
          <polygon points="120,90 95,118 145,118" fill="#144d2c" />
          <circle cx="116" cy="96" r="2.4" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '0.7s' }} />
          <circle cx="127" cy="108" r="2.4" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '1.3s' }} />
        </g>

        {/* Neve morbida alla base */}
        <path d="M0 130 L0 121 Q220 112 460 122 T920 118 T1200 121 L1200 130 Z" fill="#fffaf0" opacity="0.22" />
      </svg>
    </div>
  )
}

/** Scena Banditore ordinaria dal 7 gennaio in poi: profilo penisola e luci di piazza. */
function RegularFooterScene() {
  const lights = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 130"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-28 w-full opacity-35"
    >
      <path d="M0 130 L0 98 Q220 72 460 96 T920 84 T1200 96 L1200 130 Z" fill="#0f1529" />
      <path d="M680 34 Q930 80 1190 26" fill="none" stroke="#fff3dc" strokeWidth="1.6" opacity="0.55" />
      {lights.map((i) => (
        <circle
          key={i}
          cx={705 + i * 52}
          cy={40 + Math.sin(i * 1.1) * 11}
          r="5"
          fill={i % 2 === 0 ? '#f2c230' : '#fff3dc'}
          className="mast-light"
          style={{ animationDelay: `${i * 0.2}s` }}
        />
      ))}
    </svg>
  )
}

/** Footer unico del sito YammIT!: veste natalizia animata fino al 6 gennaio 2027,
 *  poi stile Banditore classico; firma pulita con solo @yammit.app. */
export function SiteFooter() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/admin')) return null

  const christmas = isChristmasHeaderActive()

  return (
    <footer
      className="no-print relative mt-14 overflow-hidden border-t-2 border-ink text-paper-hi"
      style={{
        background: christmas
          ? 'linear-gradient(180deg, #1b2340 0%, #161d37 56%, #281726 100%)'
          : '#1b2340',
      }}
    >
      {/* Striscia Banditore in cima */}
      <div className="tile-strip relative z-10" aria-hidden />

      {/* Sfondo illustrato e animato (natalizio fino al 6 gennaio, poi Banditore) */}
      {christmas ? <ChristmasFooterScene /> : <RegularFooterScene />}

      <div className="page-x relative z-10 mx-auto max-w-6xl pt-10 pb-[calc(8.5rem+env(safe-area-inset-bottom))] sm:pt-12 md:pb-20">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-8">
          {/* --------------------------------------- Colonna 1: Brand -- */}
          <div className="md:col-span-5">
            {christmas && (
              <p className="mb-3 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-limone/45 bg-vermiglio/25 px-3 py-1 text-[0.7rem] font-extrabold tracking-[0.12em] text-limone uppercase">
                <Sparkles size={12} className="shrink-0" aria-hidden />
                <span>Buone Feste · Penisola Sorrentina e dintorni</span>
              </p>
            )}

            <Link to="/" className="group inline-flex items-center gap-3">
              <span className="relative inline-flex items-center justify-center rounded-[4px] border-2 border-limone/80 bg-paper-hi p-1.5 shadow-[3px_3px_0_rgba(242,194,48,0.35)]">
                <BrandMark className="h-8 w-auto" />
                {christmas && <FooterSantaHat />}
              </span>
              <span className="min-w-0">
                <Wordmark light className="block text-[1.7rem] leading-none" />
                <span className="mt-1 block text-[0.76rem] font-bold text-limone/95">
                  {SITE_PAYOFF}
                </span>
              </span>
            </Link>

            <p className="mt-4 max-w-md text-[0.86rem] leading-relaxed text-paper/80">
              <span className="hand text-[1.25rem] text-limone">stampato in proprio,</span>{' '}
              appeso qui e aggiornato da solo. Le locandine sono quelle degli organizzatori: se
              una festa ti piace, mandane la scheda a chi vuoi portare con te.
            </p>
          </div>

          {/* ------------------------------------ Colonna 2: Esplora -- */}
          <div className="md:col-span-4">
            <p className="text-[0.7rem] font-extrabold tracking-[0.16em] text-limone uppercase">
              Esplora il cartellone
            </p>
            <nav
              aria-label="Collegamenti del footer"
              className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[0.86rem] font-bold"
            >
              {EXPLORE_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="text-paper/85 transition-colors hover:text-limone"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* ------------------------------- Colonna 3: App & Legale -- */}
          <div className="md:col-span-3">
            <p className="text-[0.7rem] font-extrabold tracking-[0.16em] text-limone uppercase">
              App e informazioni
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              <Link
                to="/app"
                className="tap inline-flex items-center justify-center gap-2 rounded-[4px] border-2 border-paper-hi/20 bg-vermiglio px-3.5 py-2 text-[0.84rem] font-black text-white shadow-[3px_3px_0_rgba(0,0,0,0.35)] transition hover:-translate-y-px hover:bg-vermiglio/90"
              >
                <Smartphone size={15} strokeWidth={2.4} aria-hidden />
                <span>App Android (APK gratuito)</span>
              </Link>
              <Link
                to="/app?sezione=caffe"
                className="tap inline-flex items-center justify-center gap-2 rounded-[4px] border-2 border-limone/70 bg-limone/15 px-3.5 py-2 text-[0.84rem] font-extrabold text-limone transition hover:bg-limone hover:text-ink"
              >
                <Coffee size={15} strokeWidth={2.4} aria-hidden />
                <span>Offrimi un caffè</span>
              </Link>
              <Link
                to="/privacy"
                className="mt-1 inline-flex items-center gap-1.5 text-[0.82rem] font-bold text-paper/80 transition-colors hover:text-limone"
              >
                <ShieldCheck size={14} className="shrink-0 text-limone" aria-hidden />
                <span>Privacy, Cookie e Note Legali</span>
              </Link>
            </div>
          </div>
        </div>

        {/* --------------------------- Barra finale: solo @yammit.app -- */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-paper-hi/15 pt-5">
          <p className="text-[0.8rem] font-semibold text-paper/75">
            {christmas
              ? 'Buone Feste · Calendario popolare locale'
              : 'Calendario popolare · Edizione locale'}
          </p>
          <a
            href="https://www.instagram.com/yammit.app/"
            target="_blank"
            rel="noreferrer"
            className="tap inline-flex items-center gap-2 rounded-full border border-limone/60 bg-paper-hi/10 px-4 py-1.5 text-[0.88rem] font-black tracking-tight text-limone backdrop-blur-[1px] transition hover:bg-limone hover:text-ink"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
            >
              <rect x="2" y="2" width="20" height="20" rx="5" />
              <circle cx="12" cy="12" r="4.2" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
            <span data-no-translate>@yammit.app</span>
          </a>
        </div>
      </div>
    </footer>
  )
}
