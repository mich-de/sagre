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
  Plus,
  Smartphone,
  X,
} from 'lucide-react'
import { SITE_PAYOFF, SITE_WHERE_SHORT, SITE_WHERE_REST } from '../lib/site'
import { BrandMark, Wordmark } from './BrandMark'
import { FlagIcon } from './FlagIcon'

const NAV_MAIN = [
  { to: '/', label: 'Calendario', desktopLabel: 'Calendario', icon: CalendarDays },
  { to: '/paesi', label: 'Paesi', desktopLabel: 'Paesi', icon: MapPin },
  { to: '/locandine', label: 'Locandine', desktopLabel: 'Locandine', icon: Images },
  { to: '/meteo', label: 'Meteo', desktopLabel: 'Meteo', icon: CloudSun },
  { to: '/fonti', label: 'Fonti', desktopLabel: 'Fonti', icon: AtSign },
  { to: '/statistiche', label: 'Statistiche', desktopLabel: 'Statistiche', icon: BarChart3 },
  { to: '/app', label: 'App Android', desktopLabel: 'App Android', icon: Smartphone },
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
  const todayLine = new Date().toLocaleDateString(currentLocale(), {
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
      <MastScene />
      <div className="animate-ink-rise relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 md:py-3.5">
          <Link to="/" className="group flex min-w-0 items-center gap-2.5 sm:gap-3.5" aria-label="YammIT! — Calendario">
            <span className="banditore-bob flex shrink-0 items-center justify-center border-2 border-ink bg-paper-hi px-1.5 py-1 shadow-[3px_3px_0_#1b2340] transition group-hover:-translate-y-px">
              <BrandMark className="h-8 w-auto sm:h-9 md:h-12" />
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
            <span className="hidden text-[0.72rem] font-semibold text-paper-hi/85 capitalize lg:block">{todayLine}</span>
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
            <a
              href="https://chat.whatsapp.com/KBwseFF1v2m9xERd8jd3Z8?s=cl&p=a&iam=2"
              target="_blank"
              rel="noreferrer"
              className="flex min-h-8.5 items-center gap-1 bg-limone px-2.5 text-[0.8rem] font-black whitespace-nowrap text-ink shadow-[2px_2px_0_#d93a2b] transition hover:-translate-y-px hover:bg-paper-hi focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-limone active:translate-x-px active:translate-y-px active:shadow-none lg:px-3 lg:text-[0.84rem]"
            >
              <Plus size={15} strokeWidth={3} aria-hidden />
              <span>Segnala una festa</span>
            </a>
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

