import { useEffect, useRef, useState } from 'react'
import { LANGS, LANG_LABELS, currentLocale, type Lang } from '../lib/i18n'
import { useLanguage } from '../hooks/useLanguage'
import { Link, useLocation } from 'react-router-dom'
import {
  AtSign,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  CloudSun,
  Globe2,
  Images,
  Info,
  MapPin,
  ShieldCheck,
  History,
} from 'lucide-react'
import { SITE_WHERE_SHORT, SITE_WHERE_REST } from '../lib/site'
import { BrandMark, Wordmark } from './BrandMark'

const NAV = [
  { to: '/', label: 'Calendario', icon: CalendarDays },
  { to: '/paesi', label: 'Paesi', icon: MapPin },
  { to: '/locandine', label: 'Locandine', icon: Images },
  { to: '/meteo', label: 'Meteo', icon: CloudSun },
  { to: '/fonti', label: 'Fonti', icon: AtSign },
  { to: '/statistiche', label: 'Statistiche', icon: BarChart3 },
  { to: '/aggiornamenti', label: 'Ultimi aggiornamenti', icon: History },
  { to: '/cosa-e', label: 'Cos’è', icon: Info },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
] as const

export function Header() {
  const { pathname } = useLocation()
  const ref = useRef<HTMLElement | null>(null)
  const navRef = useRef<HTMLElement | null>(null)
  const langRef = useRef<HTMLDivElement | null>(null)
  const [langOpen, setLangOpen] = useState(false)
  const { lang, setLang } = useLanguage()
  const todayLine = new Date().toLocaleDateString(currentLocale(), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    })
    observer.observe(el)
    return () => observer.disconnect()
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

  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (nav && active) {
      nav.scrollTo({
        left: active.offsetLeft - (nav.clientWidth - active.clientWidth) / 2,
        behavior: 'smooth',
      })
    }
  }, [pathname, lang])

  const chooseLang = (code: Lang) => {
    setLang(code)
    setLangOpen(false)
  }

  return (
    <header ref={ref} className="safe-x sticky top-0 z-40 bg-paper shadow-[0_1px_0_rgba(38,25,15,0.18)]">
      <div className="tile-strip" aria-hidden />
      <div className="mx-auto max-w-5xl px-4 pt-2.5 sm:px-6 sm:pt-3">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="group flex min-w-0 items-center gap-3" aria-label="YammIT! — Calendario">
            <BrandMark className="h-9 w-auto shrink-0 sm:h-11" />
            <span className="min-w-0">
              <Wordmark className="block text-[1.4rem] leading-none sm:text-3xl" />
              <span className="mt-1 block truncate text-[0.68rem] font-bold tracking-[0.16em] uppercase text-ottanio">
                {SITE_WHERE_SHORT}
                <span className="hidden sm:inline">{SITE_WHERE_REST}</span>
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-[0.72rem] font-semibold text-ink-soft capitalize lg:block">{todayLine}</span>
            <div ref={langRef} className="relative" data-no-translate>
              <button
                type="button"
                onClick={() => setLangOpen((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-label={`Lingua / Language / Idioma / Língua: ${LANG_LABELS[lang]}`}
                className="flex min-h-11 items-center gap-2 border-2 border-ink bg-paper-hi px-3 py-2 text-sm font-black tracking-wide text-ink uppercase shadow-[3px_3px_0_#1b2340] transition hover:-translate-y-px hover:shadow-[4px_4px_0_#d93a2b] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio"
              >
                <Globe2 size={19} strokeWidth={2.4} className="text-vermiglio" aria-hidden />
                <span>{lang.toUpperCase()}</span>
                <ChevronDown
                  size={16}
                  strokeWidth={2.8}
                  aria-hidden
                  className={`transition-transform ${langOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {langOpen && (
                <div
                  role="listbox"
                  aria-label="Lingua / Language / Idioma / Língua"
                  className="absolute top-[calc(100%+0.55rem)] right-0 z-50 w-56 border-2 border-ink bg-paper-hi p-1.5 shadow-[5px_5px_0_#1b2340]"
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
                        className={`flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-[0.95rem] font-bold transition focus-visible:outline-3 focus-visible:outline-vermiglio ${
                          active ? 'bg-vermiglio text-white' : 'text-ink hover:bg-paper-2'
                        }`}
                      >
                        <span className={`w-8 shrink-0 text-xs font-black tracking-widest ${active ? 'text-white' : 'text-vermiglio'}`}>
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
          </div>
        </div>

        <div className="relative -mx-4 mt-2 sm:-mx-6">
          <nav
            ref={navRef}
            aria-label="Sezioni del cartellone"
            className="no-scrollbar flex snap-x snap-mandatory items-center gap-1.5 overflow-x-auto px-4 pb-2.5 sm:justify-center sm:px-6"
          >
            {NAV.map(({ to, label, icon: Icon }) => {
              const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
              return (
                <Link
                  key={to}
                  to={to}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 shrink-0 snap-start items-center gap-1.5 rounded-full border px-3.5 py-2 text-[0.85rem] font-extrabold whitespace-nowrap transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio ${
                    active
                      ? 'border-ink bg-vermiglio text-white shadow-[3px_3px_0_#1b2340] -translate-y-px'
                      : 'border-ink/25 bg-paper-hi text-ink-soft hover:border-ink hover:bg-limone/40 hover:text-ink'
                  }`}
                >
                  <Icon size={15} strokeWidth={2.4} aria-hidden />
                  <span>{label}</span>
                </Link>
              )
            })}
          </nav>
          <span className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-paper to-transparent sm:hidden" aria-hidden />
          <span className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-paper via-paper/80 to-transparent sm:hidden" aria-hidden />
        </div>
      </div>
    </header>
  )
}
