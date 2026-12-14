import { useEffect, useRef } from 'react'
import { LANGS, LANG_LABELS, currentLocale, type Lang } from '../lib/i18n'
import { useLanguage } from '../hooks/useLanguage'
import { Link, useLocation } from 'react-router-dom'
import { AtSign, BarChart3, CalendarDays, CloudSun, Images, Info, MapPin, ShieldCheck } from 'lucide-react'
import { SITE_WHERE_SHORT, SITE_WHERE_REST } from '../lib/site'
import { BrandMark, Wordmark } from './BrandMark'

export function Header() {
  const { pathname } = useLocation()
  const isAdmin = pathname.startsWith('/admin')
  const isAbout = pathname.startsWith('/cosa-e')
  const isPaesi = pathname.startsWith('/paesi')
  const isLocandine = pathname.startsWith('/locandine')
  const isMeteo = pathname.startsWith('/meteo')
  const isFonti = pathname.startsWith('/fonti')
  const isStatistiche = pathname.startsWith('/statistiche')
  const ref = useRef<HTMLElement | null>(null)
  const { lang, setLang } = useLanguage()
  const todayLine = new Date().toLocaleDateString(currentLocale(), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  /* La testata è alta quanto è alta: chi ci si appoggia in `sticky` legge la
     misura vera invece di un numero scritto a mano che sbaglia sul telefono. */
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <header ref={ref} className="safe-x sticky top-0 z-40 bg-paper shadow-[0_1px_0_rgba(38,25,15,0.18)]">
      {/* Bordo di maioliche in testa, come il piatto dipinto. */}
      <div className="tile-strip" aria-hidden />
      <div className="mx-auto flex max-w-5xl flex-col gap-0.5 px-4 pt-2.5 pb-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:px-6 sm:pt-3 sm:pb-2.5">
        <Link to="/" className="group flex min-w-0 items-center gap-3">
          <BrandMark className="h-9 w-auto shrink-0 sm:h-11" />
          <span className="min-w-0">
            <Wordmark className="block text-[1.4rem] leading-none sm:text-3xl" />
            <span className="mt-1 block truncate text-[0.68rem] font-bold tracking-[0.16em] uppercase text-ottanio">
              {SITE_WHERE_SHORT}
              <span className="hidden sm:inline">{SITE_WHERE_REST}</span>
            </span>
          </span>
        </Link>

        <div className="flex shrink-0 flex-col gap-1 sm:items-end">
          <span className="hidden text-[0.72rem] font-semibold text-ink-soft capitalize lg:block">{todayLine}</span>
          <nav className="no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto px-1 sm:mx-0 sm:gap-2 sm:overflow-visible sm:px-0" aria-label="Sezioni del cartellone">
            <NavLink to="/" active={pathname === '/'} icon={<CalendarDays size={14} />} label="Calendario" />
            <NavLink to="/paesi" active={isPaesi} icon={<MapPin size={14} />} label="Paesi" />
            <NavLink to="/locandine" active={isLocandine} icon={<Images size={14} />} label="Locandine" />
            <NavLink to="/meteo" active={isMeteo} icon={<CloudSun size={14} />} label="Meteo" />
            <NavLink to="/fonti" active={isFonti} icon={<AtSign size={14} />} label="Fonti" />
            <NavLink to="/statistiche" active={isStatistiche} icon={<BarChart3 size={14} />} label="Statistiche" />
            <NavLink to="/cosa-e" active={isAbout} icon={<Info size={14} />} label="Cos’è" />
            <NavLink to="/admin" active={isAdmin} icon={<ShieldCheck size={14} />} label="Admin" />
            <label className="ml-1 flex shrink-0 items-center" data-no-translate>
              <span className="sr-only">Lingua / Language / Idioma / Língua</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
                aria-label="Lingua / Language / Idioma / Língua"
                className="tap cursor-pointer border-b-[3px] border-transparent bg-transparent px-1 py-1.5 text-[0.8rem] font-black tracking-wide text-ink uppercase outline-none focus:border-vermiglio sm:text-[0.85rem]"
              >
                {LANGS.map((code) => (
                  <option key={code} value={code} aria-label={LANG_LABELS[code]}>{code.toUpperCase()}</option>
                ))}
              </select>
            </label>
          </nav>
        </div>
      </div>
    </header>
  )
}

function NavLink({
  to,
  active,
  icon,
  label,
}: {
  to: string
  active: boolean
  icon: React.ReactNode
  label: string
}) {
  return (
    <Link
      to={to}
      /* Sul telefono la scritta non c'è: senza questo il bottone è un'icona
         muta per chi legge lo schermo con la voce. */
      aria-label={label}
      className={`tap flex shrink-0 items-center gap-1 border-b-[3px] px-1.5 py-1.5 text-[0.8rem] font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-2 sm:text-[0.85rem] ${
        active
          ? 'border-vermiglio text-ink'
          : 'border-transparent text-ink-soft hover:border-limone hover:text-ink'
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  )
}
