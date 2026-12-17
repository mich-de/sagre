// Azioni admin sulle pagine pubbliche (Aggiornamenti, Locandine): «Modifica
// post» apre la scheda nell'ufficio CSV, il tasto Instagram apre l'anteprima.
// Senza sessione admin attiva non renderizza nulla.
import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import type { CalendarEvent } from '../lib/googleCalendar'
import { csvEventFromCalendar } from '../lib/eventsCsv'
import { useAdminSession } from '../hooks/useAdminSession'
import { InstagramPostButton } from './InstagramPostModal'

export const adminCompactBtn =
  'tap inline-flex min-h-9 items-center justify-center gap-1.5 border border-ink/40 bg-paper-hi px-2.5 py-1.5 text-[0.66rem] font-bold tracking-[0.04em] uppercase text-ink transition hover:bg-limone/40 disabled:cursor-not-allowed disabled:opacity-50'

export function AdminEventPostActions({
  event,
  poster,
  className = '',
}: {
  event: CalendarEvent
  poster?: string | null
  className?: string
}) {
  const isAdmin = useAdminSession()
  if (!isAdmin) return null
  const csv = csvEventFromCalendar(event, poster)
  const to = `/admin/csv?evento=${encodeURIComponent(csv.id)}`
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <Link
        to={to}
        className={`${adminCompactBtn} text-ink`}
        aria-label={`Modifica post: ${event.title || 'evento'}`}
        title="Apri la scheda nell'ufficio CSV"
      >
        <Pencil size={13} aria-hidden />
        Modifica post
      </Link>
      <InstagramPostButton event={csv} variant="compact" />
    </div>
  )
}
