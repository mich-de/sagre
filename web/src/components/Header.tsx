import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LANGS, LANG_LABELS, currentLocale, type Lang } from '../lib/i18n'
import { useLanguage } from '../hooks/useLanguage'
import { Link, useLocation } from 'react-router-dom'
import {
  AtSign,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CloudSun,
  FileSpreadsheet,
  Images,
  Info,
  MapPin,
  Menu,
  Globe,
  History,
  MessageCircle,
  Plus,
  Smartphone,
  X,
} from 'lucide-react'
import { openWhatsAppPanel } from '../lib/contacts'
import { SITE_PAYOFF, SITE_WHERE_SHORT, SITE_WHERE_REST } from '../lib/site'
import { isChristmasHeaderActive } from '../lib/season'
import { BrandMark, Wordmark } from './BrandMark'
import { FlagIcon } from './FlagIcon'

const NAV_MAIN = [
  { to: '/', label: 'Calendario', desktopLabel: 'Calendario', icon: CalendarDays },
  { to: '/paesi', label: 'Paesi', desktopLabel: 'Paesi', icon: MapPin },
  { to: '/locandine', label: 'Locandine', desktopLabel: 'Locandine', icon: Images },
  { to: '/meteo', label: 'Meteo', desktopLabel: 'Meteo', icon: CloudSun },
  { to: '/fonti', label: 'Fonti', desktopLabel: 'Fonti', icon: AtSign },
  { to: '/statistiche', label: 'Statistiche', desktopLabel: 'Statistiche', icon: BarChart3 },
  { to: '/app', label: 'App Android/iOS', desktopLabel: 'App Android/iOS', icon: Smartphone },
  { to: '/aggiornamenti', label: 'Ultimi aggiornamenti', desktopLabel: 'Novità', icon: History },
  { to: '/cosa-e', label: 'Cos’è', desktopLabel: 'Cos’è', icon: Info },
] as const

const NAV_ADMIN = [
  { to: '/admin/csv', label: 'CSV e fonti', icon: FileSpreadsheet },
] as const

function isActive(to: string, pathname: string): boolean {
  if (to === '/') return pathname === '/' || pathname.startsWith('/evento')
  return pathname === to || pathname.startsWith(`${to}/`)
}


/** Fascia illustrata originale della testata: skyline della penisola,
 *  limoni e luci di festa, confinata nella mast (header relative anche
 *  su desktop, altrimenti l'SVG assoluta si stira su tutta la pagina).
 *  Solo CSS/SVG leggero, nessun asset esterno. */
function MastScene() {
  const lights = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  return (
    <svg aria-hidden viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-60 md:opacity-75">
      <path d="M0 170 L0 138 Q180 104 360 128 T760 118 T1200 132 L1200 170 Z" fill="#1b2340" opacity="0.20" />
      <path d="M620 170 L620 118 h54 v52 M690 170 V96 h62 v74 M770 170 V126 h70 v44 M860 170 V82 h34 v88 M910 170 V112 h76 v58 M1004 170 V100 h58 v70 M1080 170 V124 h84 v46" fill="#1b2340" opacity="0.30" />
      <path d="M682 96 L721 72 L760 96 M852 82 L877 54 L902 82 M996 100 L1033 76 L1070 100" fill="none" stroke="#1b2340" strokeWidth="10" opacity="0.30" />
      <circle cx="877" cy="46" r="7" fill="#f2c230" className="mast-light" />
      <path d="M560 34 Q820 92 1180 26" fill="none" stroke="#fff3dc" strokeWidth="2" opacity="0.65" />
      {lights.map((i) => (
        <circle key={i} cx={590 + i * 52} cy={42 + Math.sin(i * 1.15) * 13 + (i % 3) * 5} r="6.5" fill={i % 3 === 0 ? '#f2c230' : i % 3 === 1 ? '#fff3dc' : '#1b2340'} className="mast-light" style={{ animationDelay: `${i * 0.18}s` }} />
      ))}
      <g className="mast-lemon"><ellipse cx="1128" cy="132" rx="17" ry="12" fill="#f2c230" transform="rotate(-24 1128 132)" /><path d="M1140 120 q14-10 22-2 q-10 10-22 2" fill="#3f7a2e" /></g>
      <g className="mast-lemon mast-lemon-late"><ellipse cx="1052" cy="146" rx="13" ry="9" fill="#f2c230" transform="rotate(18 1052 146)" /><path d="M1061 137 q11-8 17-1 q-8 8-17 1" fill="#3f7a2e" /></g>
      <g fill="#fff3dc"><rect x="706" y="116" width="10" height="14" /><rect x="730" y="116" width="10" height="14" /><rect x="930" y="130" width="10" height="14" /><rect x="1024" y="120" width="10" height="14" /></g>
    </svg>
  )
}

/* Luci della ghirlanda natalizia lungo il bordo superiore della testata:
   posizionate in percentuale lungo le 4 arcate del filo per non deformarsi
   mai, dal telefono allo schermo largo. */
const XMAS_GARLAND_BULBS: ReadonlyArray<{ left: number; top: number; color: string; glow: string; delay: string; dur: string }> = [
  { left: 3, top: 8, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0s', dur: '1.7s' },
  { left: 9, top: 14, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.35s', dur: '2.1s' },
  { left: 15, top: 16, color: '#2ea85d', glow: 'rgba(46,168,93,0.85)', delay: '0.7s', dur: '1.85s' },
  { left: 21, top: 11, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '1.05s', dur: '2.2s' },
  { left: 28, top: 9, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.2s', dur: '1.9s' },
  { left: 34, top: 15, color: '#ff9b7a', glow: 'rgba(255,155,122,0.85)', delay: '0.85s', dur: '1.65s' },
  { left: 40, top: 16, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.45s', dur: '2.05s' },
  { left: 46, top: 10, color: '#2ea85d', glow: 'rgba(46,168,93,0.85)', delay: '1.2s', dur: '1.8s' },
  { left: 53, top: 9, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.15s', dur: '2.15s' },
  { left: 59, top: 15, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.6s', dur: '1.75s' },
  { left: 65, top: 16, color: '#ff9b7a', glow: 'rgba(255,155,122,0.85)', delay: '1.1s', dur: '2.0s' },
  { left: 71, top: 10, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '0.3s', dur: '1.85s' },
  { left: 78, top: 9, color: '#2ea85d', glow: 'rgba(46,168,93,0.85)', delay: '0.9s', dur: '2.1s' },
  { left: 84, top: 15, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.5s', dur: '1.7s' },
  { left: 90, top: 15, color: '#fff8e7', glow: 'rgba(255,248,231,0.9)', delay: '1.3s', dur: '1.95s' },
  { left: 96, top: 9, color: '#f2c230', glow: 'rgba(242,194,48,0.85)', delay: '0.25s', dur: '2.2s' },
]

/* Nevicata leggera distribuita su tutta la fascia della testata; delay negativi
   così i fiocchi sono già in volo fin dal primo fotogramma. */
const XMAS_SNOWFLAKES: ReadonlyArray<{ left: number; size: number; dur: string; delay: string; opacity: number; crystal?: boolean; alt?: boolean }> = [
  { left: 4, size: 5, dur: '6.2s', delay: '-1.1s', opacity: 0.72 },
  { left: 10, size: 10, dur: '8.4s', delay: '-4.2s', opacity: 0.78, crystal: true, alt: true },
  { left: 16, size: 4, dur: '5.5s', delay: '-2.7s', opacity: 0.58 },
  { left: 22, size: 6, dur: '7.3s', delay: '-0.5s', opacity: 0.74, alt: true },
  { left: 29, size: 9, dur: '9.1s', delay: '-5.8s', opacity: 0.72, crystal: true },
  { left: 35, size: 4, dur: '5.8s', delay: '-3.4s', opacity: 0.62, alt: true },
  { left: 41, size: 6, dur: '6.9s', delay: '-1.9s', opacity: 0.78 },
  { left: 47, size: 11, dur: '8.8s', delay: '-6.1s', opacity: 0.82, crystal: true, alt: true },
  { left: 53, size: 5, dur: '6.1s', delay: '-2.3s', opacity: 0.66 },
  { left: 58, size: 4, dur: '5.2s', delay: '-0.8s', opacity: 0.56, alt: true },
  { left: 63, size: 10, dur: '7.9s', delay: '-4.9s', opacity: 0.85, crystal: true },
  { left: 69, size: 5, dur: '6.5s', delay: '-3.1s', opacity: 0.7, alt: true },
  { left: 74, size: 6, dur: '7.4s', delay: '-1.4s', opacity: 0.76 },
  { left: 80, size: 10, dur: '9.2s', delay: '-5.2s', opacity: 0.78, crystal: true, alt: true },
  { left: 86, size: 4, dur: '5.9s', delay: '-2.5s', opacity: 0.62 },
  { left: 91, size: 6, dur: '7.1s', delay: '-4.4s', opacity: 0.74, alt: true },
  { left: 96, size: 9, dur: '8.3s', delay: '-1.7s', opacity: 0.72, crystal: true },
]

/** Cappuccio natalizio leggero posato sull'angolo del marchio Banditore. */
function SantaHat({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className}>
      <path
        d="M5 21 C7 9, 17 3, 29 8 C26 11, 25 14, 27 17 C21 15, 13 17, 7 22 Z"
        fill="#b82418"
        stroke="#1b2340"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9 19 C11 11, 18 7, 25 9" fill="none" stroke="#f2c230" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
      <rect x="3" y="19" width="23" height="6.5" rx="3.2" fill="#fffaf0" stroke="#1b2340" strokeWidth="2" transform="rotate(-11 14 22)" />
      <circle cx="30" cy="11.5" r="4" fill="#fffaf0" stroke="#1b2340" strokeWidth="2" />
    </svg>
  )
}

/** Testata natalizia animata (attiva fino al 6 gennaio 2027): ghirlanda di
 *  lucine calde, fiocchi di neve, Stella Cometa, albero di Natale e borgo
 *  della penisola innevato con agrifoglio e limoni. Solo CSS/SVG leggero. */
function ChristmasMastScene() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {/* Velatura notturna calda in alto per far risaltare luci e neve */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(27,35,64,0.28) 0%, rgba(27,35,64,0.06) 48%, rgba(255,250,240,0.08) 100%)',
        }}
      />

      {/* Filo ondulato + lucine natalizie ancorate sotto la tile-strip */}
      <svg
        viewBox="0 0 1200 28"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-[8px] h-7 w-full opacity-80"
      >
        <path
          d="M0 4 Q150 26 300 5 Q450 26 600 5 Q750 26 900 5 Q1050 26 1200 4"
          fill="none"
          stroke="#fff3dc"
          strokeWidth="1.6"
          opacity="0.72"
        />
      </svg>
      <div className="absolute inset-x-0 top-[8px] h-8">
        {XMAS_GARLAND_BULBS.map((bulb, i) => (
          <span
            key={i}
            className="xmas-bulb absolute rounded-full"
            style={{
              left: `${bulb.left}%`,
              top: `${bulb.top}px`,
              width: '7px',
              height: '7px',
              backgroundColor: bulb.color,
              boxShadow: `0 0 8px 2px ${bulb.glow}`,
              animationDelay: bulb.delay,
              animationDuration: bulb.dur,
            }}
          />
        ))}
      </div>

      {/* Paesaggio natalizio della penisola: Stella Cometa, albero illuminato e tetti innevati */}
      <svg
        viewBox="0 0 640 120"
        preserveAspectRatio="xMaxYMax meet"
        className="absolute right-0 bottom-0 hidden h-full w-auto max-w-[72%] opacity-90 sm:block"
      >
        <defs>
          <linearGradient id="xmas-comet-tail" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#f2c230" stopOpacity="0" />
            <stop offset="60%" stopColor="#f2c230" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#fff8e7" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Colline innevate in sfondo */}
        <path
          d="M0 120 L0 100 Q110 74 230 94 T470 84 T640 94 L640 120 Z"
          fill="#1b2340"
          opacity="0.24"
        />
        <path
          d="M0 100 Q110 74 230 94 T470 84 T640 94"
          fill="none"
          stroke="#fffaf0"
          strokeWidth="2.4"
          opacity="0.45"
        />

        {/* Case del borgo e campanile con tetti innevati e finestre accese */}
        <g fill="#1b2340" opacity="0.34">
          <rect x="240" y="76" width="44" height="44" />
          <rect x="292" y="60" width="52" height="60" />
          <rect x="354" y="82" width="54" height="38" />
          <rect x="420" y="48" width="28" height="72" />
          <rect x="458" y="72" width="56" height="48" />
          <rect x="526" y="64" width="48" height="56" />
          <rect x="582" y="80" width="52" height="40" />
        </g>
        {/* Tetti imbiancati */}
        <g fill="none" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.48">
          <path d="M236 76 L262 62 L288 76" />
          <path d="M286 60 L318 42 L350 60" />
          <path d="M414 48 L434 28 L454 48" />
          <path d="M520 64 L550 48 L580 64" />
        </g>
        {/* Finestre calde nel borgo */}
        <g fill="#f2c230" opacity="0.9">
          <rect x="304" y="74" width="8" height="11" rx="1" />
          <rect x="322" y="74" width="8" height="11" rx="1" />
          <rect x="430" y="62" width="8" height="12" rx="4" />
          <rect x="472" y="86" width="8" height="10" rx="1" />
          <rect x="490" y="86" width="8" height="10" rx="1" />
          <rect x="542" y="80" width="8" height="11" rx="1" />
        </g>

        {/* Albero di Natale illuminato tra il marchio e la data */}
        <g>
          <rect x="176" y="106" width="12" height="14" fill="#5e361c" opacity="0.9" />
          <polygon points="182,36 150,74 214,74" fill="#1d683d" stroke="#1b2340" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="182,56 144,94 220,94" fill="#185a34" stroke="#1b2340" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="182,74 138,110 226,110" fill="#144d2c" stroke="#1b2340" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Spolverata di neve sui rami */}
          <path d="M162 64 Q182 70 202 64 M154 84 Q182 91 210 84 M148 102 Q182 109 216 102" fill="none" stroke="#fffaf0" strokeWidth="2.2" strokeLinecap="round" opacity="0.72" />
          {/* Palline scintillanti */}
          <circle cx="172" cy="64" r="3.2" fill="#f2c230" className="xmas-ornament" />
          <circle cx="192" cy="68" r="3" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '0.5s' }} />
          <circle cx="164" cy="84" r="3.4" fill="#ff7666" className="xmas-ornament" style={{ animationDelay: '0.9s' }} />
          <circle cx="184" cy="82" r="3.2" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '0.25s' }} />
          <circle cx="199" cy="88" r="3" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '1.15s' }} />
          <circle cx="158" cy="102" r="3.2" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '0.7s' }} />
          <circle cx="179" cy="100" r="3.4" fill="#ff7666" className="xmas-ornament" style={{ animationDelay: '0.35s' }} />
          <circle cx="204" cy="103" r="3.2" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '1.35s' }} />
          {/* Puntale a stella dorata */}
          <polygon
            points="182,22 184.8,29.5 192.5,29.5 186.2,34.2 188.6,41.6 182,37 175.4,41.6 177.8,34.2 171.5,29.5 179.2,29.5"
            fill="#f2c230"
            stroke="#fff8e7"
            strokeWidth="0.9"
            className="xmas-star"
          />
        </g>

        {/* Stella Cometa animata nel cielo sopra il borgo */}
        <g className="xmas-comet">
          <path d="M225 46 Q292 22 362 30" fill="none" stroke="url(#xmas-comet-tail)" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M242 50 Q302 30 356 34" fill="none" stroke="url(#xmas-comet-tail)" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <polygon
            points="364,19 367,27.5 376,30 367,32.5 364,41 361,32.5 352,30 361,27.5"
            fill="#fff8e7"
            className="xmas-star"
          />
          <circle cx="326" cy="27" r="1.8" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '0.4s' }} />
          <circle cx="298" cy="31" r="1.5" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '0.9s' }} />
        </g>

        {/* Stelle fisse scintillanti */}
        <circle cx="110" cy="36" r="2" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '0.2s' }} />
        <circle cx="496" cy="30" r="2.2" fill="#f2c230" className="xmas-ornament" style={{ animationDelay: '0.8s' }} />
        <circle cx="578" cy="36" r="1.8" fill="#fff8e7" className="xmas-ornament" style={{ animationDelay: '1.3s' }} />

        {/* Tocco locale: limone sorrentino + agrifoglio natalizio in basso a destra */}
        <g className="mast-lemon">
          <ellipse cx="600" cy="100" rx="14" ry="10" fill="#f2c230" transform="rotate(-20 600 100)" />
          <path d="M610 91 q12-9 20-1 q-9 9-20 1" fill="#2ea85d" />
          <circle cx="611" cy="92" r="2.6" fill="#fff8e7" />
          <circle cx="615" cy="95" r="2.4" fill="#d93a2b" />
        </g>
      </svg>

      {/* Fiocchi di neve animati su tutta la larghezza */}
      {XMAS_SNOWFLAKES.map((flake, i) => (
        <span
          key={i}
          className={`xmas-flake ${flake.alt ? 'xmas-flake-alt' : ''} absolute top-0 select-none`}
          style={{
            left: `${flake.left}%`,
            opacity: flake.opacity,
            animationDuration: flake.dur,
            animationDelay: flake.delay,
          }}
        >
          {flake.crystal ? (
            <svg viewBox="0 0 16 16" style={{ width: flake.size, height: flake.size }} className="block text-paper-hi">
              <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <line x1="8" y1="1.5" x2="8" y2="14.5" />
                <line x1="2.4" y1="4.75" x2="13.6" y2="11.25" />
                <line x1="13.6" y1="4.75" x2="2.4" y2="11.25" />
              </g>
            </svg>
          ) : (
            <span
              className="block rounded-full bg-paper-hi"
              style={{
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                boxShadow: '0 0 6px rgba(255,250,240,0.85)',
              }}
            />
          )}
        </span>
      ))}

      {/* Bordo innevato leggero lungo la base della testata */}
      <div
        className="absolute inset-x-0 bottom-0 h-[3px]"
        style={{
          background:
            'repeating-radial-gradient(circle at 12px 4px, rgba(255,250,240,0.42) 0 4px, transparent 4.5px)',
          backgroundSize: '24px 6px',
        }}
      />
    </div>
  )
}

export function Header() {
  const { pathname } = useLocation()
  const ref = useRef<HTMLElement | null>(null)
  const navRef = useRef<HTMLElement | null>(null)
  const navBarRef = useRef<HTMLDivElement | null>(null)
  const langRef = useRef<HTMLDivElement | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const drawerPanelRef = useRef<HTMLDivElement | null>(null)
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null)
  const [langOpen, setLangOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { lang, setLang } = useLanguage()
  const now = new Date()
  const christmas = isChristmasHeaderActive(now)
  const todayLine = now.toLocaleDateString(currentLocale(), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  useEffect(() => {
    const update = () => {
      const el = window.innerWidth >= 768 ? navBarRef.current : ref.current
      if (el) document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    if (ref.current) observer.observe(ref.current)
    if (navBarRef.current) observer.observe(navBarRef.current)
    window.addEventListener('resize', update)
    return () => { observer.disconnect(); window.removeEventListener('resize', update) }
  }, [])

  useEffect(() => {
    if (!langOpen) return
    const onPointer = (event: PointerEvent) => {
      if (!langRef.current?.contains(event.target as Node)) setLangOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLangOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [langOpen])

  // Cambio pagina: il menu mobile si chiude da solo.
  useEffect(() => {
    setMenuOpen(false)
    setLangOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    drawerCloseRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const active = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (!active || nav.scrollWidth <= nav.clientWidth || active === nav.firstElementChild) {
      nav.scrollLeft = 0
      return
    }
    const navRect = nav.getBoundingClientRect()
    const activeRect = active.getBoundingClientRect()
    const activeLeft = activeRect.left - navRect.left + nav.scrollLeft
    nav.scrollTo({
      left: Math.max(0, activeLeft - (nav.clientWidth - activeRect.width) / 2),
      behavior: 'smooth',
    })
  }, [pathname, lang])

  const chooseLang = (code: Lang) => {
    setLang(code)
    setLangOpen(false)
  }

  const closeMenu = (restoreFocus = false) => {
    setMenuOpen(false)
    if (restoreFocus) menuButtonRef.current?.focus()
  }

  const trapFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return
    const focusables = drawerPanelRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
    if (!focusables || focusables.length === 0) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <>
    {/* Testata a banner, struttura tipo Macchina Zero in veste Banditore:
        mast colorata con marchio e payoff, sotto barra inchiostro con tab
        sottolineate e CTA limone. Su mobile resta la mast compatta sticky
        (lingua sempre visibile) e naviga la bottom nav. */}
    <header ref={ref} className="safe-x sticky top-0 z-40 overflow-visible bg-vermiglio shadow-[0_1px_0_rgba(27,35,64,0.35)] md:relative md:shadow-none">
      <div className="tile-strip relative z-10" aria-hidden />
      {christmas ? <ChristmasMastScene /> : <MastScene />}
      <div className="animate-ink-rise relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 md:py-3.5">
          <Link to="/" className="group flex min-w-0 items-center gap-2.5 sm:gap-3.5" aria-label="YammIT! — Calendario">
            <span className="banditore-bob relative flex shrink-0 items-center justify-center border-2 border-ink bg-paper-hi px-1.5 py-1 shadow-[3px_3px_0_#1b2340] transition group-hover:-translate-y-px">
              <BrandMark className="h-8 w-auto sm:h-9 md:h-12" />
              {christmas && (
                <SantaHat className="xmas-hat pointer-events-none absolute -top-2.5 -right-2.5 h-6 w-7 sm:-top-3 sm:-right-3 sm:h-7 sm:w-8 md:-top-3.5 md:-right-3.5 md:h-8 md:w-9" />
              )}
            </span>
            <span className="min-w-0">
              <Wordmark light className="block text-[1.45rem] leading-none md:text-4xl" />
              <span className="mt-1 block text-[0.56rem] leading-[1.2] font-black tracking-[0.09em] uppercase text-limone sm:text-[0.68rem] sm:tracking-[0.16em]">
                <span className="block sm:inline">{SITE_WHERE_SHORT}</span>
                <span className="block sm:inline">{SITE_WHERE_REST}</span>
              </span>
              <span className="mt-0.5 hidden truncate text-[0.78rem] font-semibold text-paper-hi/90 italic md:block">
                {SITE_PAYOFF}
                <span aria-hidden className="payoff-caret" />
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className={`hidden text-[0.72rem] font-semibold text-paper-hi/90 capitalize lg:block ${christmas ? 'drop-shadow-[0_1px_2px_rgba(27,35,64,0.85)]' : ''}`}>{todayLine}</span>
            <div ref={langRef} className="relative" data-no-translate>
              <button
                type="button"
                onClick={() => setLangOpen((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-controls="lang-menu"
                aria-label={`Lingua / Language / Idioma / Língua: ${LANG_LABELS[lang]}`}
                className="flex h-11 shrink-0 items-center gap-1.5 border-2 border-ink bg-paper-hi px-2.5 text-[0.8rem] font-black tracking-wide text-ink uppercase shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:shadow-[3px_3px_0_#f2c230] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-limone active:translate-x-px active:translate-y-px active:shadow-none sm:gap-2 md:px-3 md:text-sm md:shadow-[3px_3px_0_#1b2340]"
              >
                <Globe size={16} strokeWidth={2.6} aria-hidden className="text-vermiglio" />
                <FlagIcon lang={lang} className="hidden h-[15px] w-[22px] min-[400px]:block md:h-4 md:w-6" />
                <span>{lang.toUpperCase()}</span>
                <ChevronDown
                  size={15}
                  strokeWidth={2.8}
                  aria-hidden
                  className={`transition-transform ${langOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {langOpen && (
                <div
                  id="lang-menu"
                  role="listbox"
                  aria-label="Lingua / Language / Idioma / Língua"
                  className="absolute top-[calc(100%+0.55rem)] right-0 z-50 w-60 border-2 border-ink bg-paper-hi p-1.5 shadow-[5px_5px_0_#1b2340]"
                >
                  {LANGS.map((code) => {
                    const active = code === lang
                    return (
                      <button
                        key={code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => chooseLang(code)}
                        className={`flex min-h-11 w-full items-center gap-2.5 px-3 py-2 text-left text-[0.95rem] font-bold transition focus-visible:outline-3 focus-visible:outline-vermiglio ${
                          active ? 'bg-vermiglio text-white' : 'text-ink hover:bg-paper-2'
                        }`}
                      >
                        <FlagIcon lang={code} className="h-4 w-6" />
                        <span className={`w-6 shrink-0 text-[0.68rem] font-black tracking-widest ${active ? 'text-white' : 'text-vermiglio'}`}>
                          {code.toUpperCase()}
                        </span>
                        <span className="flex-1">{LANG_LABELS[code]}</span>
                        {active && <Check size={18} strokeWidth={3} aria-hidden />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? 'Chiudi il menu' : 'Apri il menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-ink bg-paper-hi text-ink shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:shadow-[3px_3px_0_#f2c230] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-limone active:translate-x-px active:translate-y-px active:shadow-none md:hidden"
            >
              <Menu size={22} strokeWidth={2.6} aria-hidden />
            </button>
          </div>
      </div>
    </header>

    <div ref={navBarRef} className="safe-x sticky top-0 z-40 hidden bg-ink shadow-[0_2px_0_rgba(27,35,64,0.25)] md:block">
      <div className="mx-auto flex max-w-7xl items-stretch justify-between gap-3 px-4 sm:px-6 lg:gap-4">
          <nav
            ref={navRef}
            aria-label="Sezioni del cartellone"
            className="no-scrollbar relative flex min-w-0 flex-1 items-stretch gap-3.5 overflow-x-auto lg:gap-5"
          >
            {NAV_MAIN.map(({ to, label, desktopLabel }) => {
              const active = isActive(to, pathname)
              return (
                <Link
                  key={to}
                  to={to}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-11 shrink-0 items-center text-[0.82rem] font-extrabold whitespace-nowrap transition focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-limone lg:text-[0.86rem] ${
                    active ? 'text-limone' : 'text-paper-hi/85 hover:text-white'
                  }`}
                >
                  <span>{desktopLabel}</span>
                  <span aria-hidden className={`absolute inset-x-0 bottom-0 h-[3px] bg-limone transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`} />
                </Link>
              )
            })}
          </nav>
          <div className="flex shrink-0 items-center gap-3 lg:gap-4">
            <Link
              to="/admin/csv"
              aria-label="Ufficio CSV e fonti"
              aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
              className={`relative flex min-h-11 items-center text-[0.82rem] font-extrabold whitespace-nowrap transition focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-limone lg:text-[0.86rem] ${
                pathname.startsWith('/admin') ? 'text-limone' : 'text-paper-hi/85 hover:text-white'
              }`}
            >
              <span>Ufficio</span>
              <span aria-hidden className={`absolute inset-x-0 bottom-0 h-[3px] bg-limone transition-opacity ${pathname.startsWith('/admin') ? 'opacity-100' : 'opacity-0'}`} />
            </Link>
            <button
              type="button"
              onClick={openWhatsAppPanel}
              aria-haspopup="dialog"
              className="flex min-h-8.5 items-center gap-1 bg-limone px-2.5 text-[0.8rem] font-black whitespace-nowrap text-ink shadow-[2px_2px_0_#d93a2b] transition hover:-translate-y-px hover:bg-paper-hi focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-limone active:translate-x-px active:translate-y-px active:shadow-none lg:px-3 lg:text-[0.84rem]"
            >
              <Plus size={15} strokeWidth={3} aria-hidden />
              <span>Segnala una festa</span>
            </button>
          </div>
      </div>
    </div>

      {menuOpen &&
        createPortal(
          <div
            id="mobile-menu"
            className="fixed inset-0 z-[60] md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu di navigazione"
          >
            <button
              type="button"
              aria-label="Chiudi il menu"
              onClick={() => closeMenu(true)}
              className="drawer-backdrop absolute inset-0 h-full w-full cursor-default bg-ink/60 backdrop-blur-[2px]"
            />
            <div
              ref={drawerPanelRef}
              onKeyDown={trapFocus}
              className="drawer-panel absolute top-0 right-0 flex h-[100dvh] w-[min(21.5rem,88vw)] flex-col border-l-2 border-ink bg-paper shadow-[-14px_0_38px_rgba(27,35,64,0.38)]"
            >
              <div className="flex items-center justify-between gap-3 border-b-2 border-ink bg-paper-hi px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
                <Link to="/" onClick={() => closeMenu()} className="flex min-w-0 items-center gap-2.5">
                  <BrandMark className="h-9 w-auto shrink-0" />
                  <span className="min-w-0">
                    <Wordmark className="block text-[1.35rem] leading-none" />
                    <span className="mt-1 block text-[0.58rem] leading-snug font-bold tracking-[0.1em] uppercase text-ottanio">
                      {SITE_WHERE_SHORT}{SITE_WHERE_REST}
                    </span>
                  </span>
                </Link>
                <button
                  ref={drawerCloseRef}
                  type="button"
                  onClick={() => closeMenu(true)}
                  aria-label="Chiudi il menu"
                  className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-ink bg-paper-hi text-ink shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:shadow-[3px_3px_0_#d93a2b] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio active:translate-x-px active:translate-y-px active:shadow-none"
                >
                  <X size={22} strokeWidth={2.6} aria-hidden />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
                <p className="eyebrow px-2 pt-1 pb-2">Sezioni del cartellone</p>
                <ul className="space-y-1">
                  {NAV_MAIN.map(({ to, label, icon: Icon }) => {
                    const active = isActive(to, pathname)
                    return (
                      <li key={to}>
                        <Link
                          to={to}
                          onClick={() => closeMenu()}
                          aria-current={active ? 'page' : undefined}
                          className={`flex min-h-12 items-center gap-3 rounded-[4px] border px-2.5 py-2 text-[0.95rem] font-extrabold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio ${
                            active
                              ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                              : 'border-transparent text-ink hover:border-ink/15 hover:bg-paper-hi'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                              active ? 'bg-white/20 text-white' : 'bg-paper-2 text-vermiglio'
                            }`}
                          >
                            <Icon size={17} strokeWidth={2.4} aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">{label}</span>
                          <ChevronRight size={16} strokeWidth={2.6} aria-hidden className={active ? 'text-white' : 'text-ink-faint'} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>

                <p className="eyebrow px-2 pt-5 pb-2">Ufficio</p>
                <ul className="space-y-1">
                  {NAV_ADMIN.map(({ to, label, icon: Icon }) => {
                    const active = isActive(to, pathname)
                    return (
                      <li key={to}>
                        <Link
                          to={to}
                          onClick={() => closeMenu()}
                          aria-current={active ? 'page' : undefined}
                          className={`flex min-h-12 items-center gap-3 rounded-[4px] border px-2.5 py-2 text-[0.95rem] font-extrabold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio ${
                            active
                              ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                              : 'border-transparent text-ink hover:border-ink/15 hover:bg-paper-hi'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                              active ? 'bg-white/20 text-white' : 'bg-paper-2 text-vermiglio'
                            }`}
                          >
                            <Icon size={17} strokeWidth={2.4} aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">{label}</span>
                          <ChevronRight size={16} strokeWidth={2.6} aria-hidden className={active ? 'text-white' : 'text-ink-faint'} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>

                <button
                  type="button"
                  onClick={() => {
                    closeMenu()
                    window.setTimeout(openWhatsAppPanel, 220)
                  }}
                  aria-haspopup="dialog"
                  className="stamp-btn tap mt-5 flex min-h-12 w-full items-center gap-2.5 border-2 border-ink bg-vermiglio px-3 py-2.5 text-left text-[0.92rem] font-black text-white shadow-[3px_3px_0_#1b2340]"
                >
                  <MessageCircle size={18} strokeWidth={2.5} className="text-limone" aria-hidden />
                  <span className="min-w-0 flex-1">Segnala una festa</span>
                  <ChevronRight size={16} strokeWidth={2.6} aria-hidden />
                </button>

                <div className="mt-5 border-t-2 border-ink/10 pt-4">
                  <p className="eyebrow px-2 pb-2">Lingua</p>
                  <div data-no-translate className="grid grid-cols-2 gap-1.5">
                    {LANGS.map((code) => {
                      const active = code === lang
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            chooseLang(code)
                            closeMenu()
                          }}
                          aria-pressed={active}
                          aria-label={LANG_LABELS[code]}
                          className={`flex min-h-11 items-center gap-2 rounded-[4px] border-2 px-2.5 py-2 text-left text-[0.82rem] font-extrabold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio ${
                            active
                              ? 'border-ink bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                              : 'border-ink/20 bg-paper text-ink hover:border-ink hover:bg-paper-hi'
                          }`}
                        >
                          <FlagIcon lang={code} className="h-3.5 w-[1.3rem]" />
                          <span className="min-w-0 flex-1 truncate">{LANG_LABELS[code]}</span>
                          {active && <Check size={15} strokeWidth={3} aria-hidden />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="border-t border-ink/15 bg-paper-hi px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <p className="text-[0.68rem] leading-relaxed font-semibold text-ink-soft capitalize">{todayLine}</p>
                <p className="mt-0.5 text-[0.64rem] font-semibold text-ink-faint">
                  YammIT! · {SITE_WHERE_SHORT}
                  {SITE_WHERE_REST}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

