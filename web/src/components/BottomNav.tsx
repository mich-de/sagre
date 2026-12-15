import { Link, useLocation } from 'react-router-dom'
import { CalendarDays, CloudSun, History, Images, MapPin } from 'lucide-react'

const ITEMS = [
  { to: '/', label: 'Calendario', icon: CalendarDays },
  { to: '/locandine', label: 'Locandine', icon: Images },
  { to: '/aggiornamenti', label: 'Ultimi aggiornamenti', short: 'Novità', icon: History },
  { to: '/paesi', label: 'Paesi', icon: MapPin },
  { to: '/meteo', label: 'Meteo', icon: CloudSun },
] as const

/** Barra inferiore mobile: le sezioni che servono davvero col pollice,
 *  grandi e tappabili, colori Banditore. Su desktop resta la nav in testata. */
export function BottomNav() {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Sezioni del cartellone"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-paper-hi/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {ITEMS.map(({ to, label, icon: Icon, ...rest }) => {
          const active = to === '/' ? pathname === '/' || pathname.startsWith('/evento') : pathname === to || pathname.startsWith(`${to}/`)
          const short = 'short' in rest ? rest.short : label
          return (
            <Link
              key={to}
              to={to}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className="flex min-h-[4.25rem] min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2.5 text-[0.61rem] font-extrabold tracking-[0.04em] uppercase transition focus-visible:outline-3 focus-visible:outline-vermiglio"
            >
              <span
                className={`flex h-8 w-11 items-center justify-center rounded-full transition-all ${
                  active
                    ? 'bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                    : 'text-ink-soft'
                }`}
              >
                <Icon size={19} strokeWidth={2.4} aria-hidden />
              </span>
              <span className={`block max-w-full whitespace-nowrap ${active ? 'text-vermiglio' : 'text-ink-soft'}`}>{short}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
