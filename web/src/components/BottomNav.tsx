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
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 overflow-hidden rounded-[26px] border border-ink/15 bg-paper-hi/95 shadow-[0_20px_44px_-20px_rgba(27,35,64,0.65)] backdrop-blur md:hidden"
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
              className={`relative flex h-[4.75rem] min-w-0 flex-col items-center justify-center gap-1 px-0 py-2 text-[0.58rem] font-extrabold tracking-[0.01em] uppercase transition focus-visible:outline-3 focus-visible:outline-vermiglio ${
                active ? '' : 'hover:bg-paper-2/50'
              }`}
            >
              <span
                aria-hidden
                className={`absolute top-0 h-[3px] w-9 rounded-b-full bg-vermiglio transition-opacity ${
                  active ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-full transition-all ${
                  active
                    ? 'bg-vermiglio text-white shadow-[2px_2px_0_#1b2340]'
                    : 'text-ink-soft'
                }`}
              >
                <Icon size={20} strokeWidth={2.4} aria-hidden />
              </span>
              <span className={`block max-w-full whitespace-nowrap ${active ? 'text-vermiglio' : 'text-ink-soft'}`}>{short}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
