import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CalendarDays, Info, ShieldCheck } from 'lucide-react'
import { SITE_WHERE_SHORT, SITE_WHERE_REST } from '../lib/site'

const TODAY_LINE = new Date().toLocaleDateString('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function Header() {
  const { pathname } = useLocation()
  const isAdmin = pathname.startsWith('/admin')
  const isAbout = pathname.startsWith('/cosa-e')
  const ref = useRef<HTMLElement | null>(null)

  /* La testata è alta quanto è alta: chi ci si appoggia in `sticky` legge la
     misura vera invece di un numero scritto a mano che sbaglia sul telefono. */
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      document.documentElement.style.setProperty('--header-h', `${entry.contentRect.height}px`)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <header ref={ref} className="safe-x sticky top-0 z-40 border-b border-ink/10 bg-paper/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="group flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-ottanio to-vermiglio text-white shadow-[0_8px_20px_-8px_rgba(214,79,38,0.7)] transition-transform group-hover:scale-105">
            <span className="font-display text-lg font-extrabold leading-none">S</span>
          </span>
          {/* Insegna su due righe, come la testata di un giornale: il nome, e
              sotto di dove è. Il titolo è più piccolo di prima proprio per
              questo — la riga in più non deve rubare schermo a una testata che
              sta appiccicata in alto tutto il tempo. L'altezza vera la pubblica
              il `ResizeObserver` qui sopra, quindi non c'è nessun numero
              scritto a mano da correggere. */}
          <span className="min-w-0">
            <span className="block font-display text-xl leading-none font-extrabold tracking-tight text-ink sm:text-2xl">
              Eventi <span className="text-vermiglio">&amp;</span> Sagre
            </span>
            <span className="eyebrow mt-0.5 block truncate">
              {SITE_WHERE_SHORT}
              {/* «e dintorni» compare solo dove c'è posto: sul telefono la riga
                  finirebbe nei tre puntini, e tre puntini non dicono niente. */}
              <span className="hidden sm:inline">{SITE_WHERE_REST}</span>
            </span>
          </span>
        </Link>

        <span className="hidden shrink-0 text-xs font-medium text-ink-faint capitalize lg:block">{TODAY_LINE}</span>
        <nav className="flex shrink-0 items-center gap-1 rounded-full border border-ink/10 bg-paper-hi p-1 shadow-[0_6px_18px_-12px_rgba(15,40,38,0.4)]">
          <NavLink
            to="/"
            active={!isAdmin && !isAbout}
            icon={<CalendarDays size={14} />}
            label="Calendario"
          />
          <NavLink to="/cosa-e" active={isAbout} icon={<Info size={14} />} label="Cos’è" />
          <NavLink to="/admin" active={isAdmin} icon={<ShieldCheck size={14} />} label="Admin" />
        </nav>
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
      className={`tap flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.8rem] font-bold transition-colors ${
        active ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </Link>
  )
}
