import { Bot, ShieldCheck } from 'lucide-react'
import { currentLocale } from '../lib/i18n'

function when(autoAi?: string): string {
  if (!autoAi) return ''
  const d = new Date(autoAi)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(currentLocale(), {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome',
  }).format(d).replace('.', '')
}

/** Timbro di controllo: l'evento è stato caricato/aggiornato dal controllo
 *  automatico AI delle fonti (colonna CSV auto_ai = timestamp). In scheda
 *  spiega anche come verificarlo: fonte diretta citata sotto. */
export function AiAutoBadge({ autoAi, detailed = false }: { autoAi?: string; detailed?: boolean }) {
  if (!autoAi) return null
  const date = when(autoAi)
  if (!detailed) {
    return (
      <span
        title={`Caricato o aggiornato automaticamente da AI${date ? ` · ${date}` : ''}. Apri la scheda per controllare la fonte.`}
        className="inline-flex items-center gap-1 border border-ottanio bg-limone/35 px-1.5 py-0.5 text-[0.68rem] font-extrabold tracking-[0.08em] text-ink uppercase"
      >
        <Bot size={11} aria-hidden /> Auto AI
      </span>
    )
  }
  return (
    <p className="mt-3 flex max-w-[72ch] items-start gap-2 border-2 border-ottanio bg-limone/25 px-3 py-2.5 text-[0.88rem] leading-snug font-semibold text-ink">
      <ShieldCheck size={18} className="mt-0.5 shrink-0 text-ottanio" aria-hidden />
      <span>
        <strong>Autoaggiornato da AI</strong>
        {date ? <> · controllo {date}</> : null}
        <span className="block text-[0.82rem] font-medium text-ink-soft">
          Trovato nel controllo automatico delle fonti. Per verificarlo, apri la fonte diretta citata in questa scheda.
        </span>
      </span>
    </p>
  )
}
