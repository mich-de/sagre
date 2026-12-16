import { useState } from 'react'
import { Apple, CalendarCheck, Check, Copy } from 'lucide-react'
import { googleSubscribeUrl, subscriptionUrl, webcalUrl } from '../lib/ics'

/* Abbonamento calendario pensato per il telefono: chi arriva da mobile non
 * deve sapere cos'è un file .ics né incollare indirizzi a mano.
 * Tre scelte grandi, in ordine di probabilità:
 *  - Google Calendar: da computer link diretto cid; su Android l'app
 *    intercetta calendar.google.com e non sa abbonarsi, quindi il bottone
 *    copia l'indirizzo https e apre la pagina "Aggiungi da URL" di Google
 *    nel browser, con i 3 passi scritti sotto in parole semplici;
 *  - Apple Calendar: webcal:, iPhone/Mac propongono l'abbonamento;
 *  - Copia indirizzo: per Outlook e per chi preferisce fare a mano.
 * Sotto, una riga di aiuto in parole semplici. */
export function SubscribeCalendar() {
  const feed = subscriptionUrl()
  const webcal = webcalUrl()
  const google = googleSubscribeUrl()
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null)
  const [isAndroid] = useState(
    () => typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent),
  )

  if (!feed) return null

  async function copyFeed() {
    try {
      await navigator.clipboard.writeText(feed!)
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
  }

  const btn =
    'stamp-btn tap tap-grow flex min-h-12 w-full items-center justify-center gap-2 px-4 py-3 text-center text-[0.95rem] font-extrabold sm:w-auto sm:flex-1'

  return (
    <div className="w-full">
      <p className="mb-2.5 text-[0.9rem] leading-snug text-ink-soft">
        Tocca il tuo calendario e conferma: le feste nuove arrivano da sole, senza rifare niente.
      </p>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        {google && !isAndroid && (
          <a href={google} target="_blank" rel="noreferrer" className={`${btn} bg-vermiglio text-white`}>
            <CalendarCheck size={17} aria-hidden />
            Aggiungi a Google Calendar
          </a>
        )}
        {isAndroid && (
          <a
            href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl"
            target="_blank"
            rel="noreferrer"
            onClick={() => void copyFeed()}
            className={`${btn} bg-vermiglio text-white`}
          >
            <CalendarCheck size={17} aria-hidden />
            Aggiungi a Google Calendar
          </a>
        )}
        {webcal && (
          <a href={webcal} className={`${btn} bg-ink text-white`}>
            <Apple size={17} aria-hidden />
            Aggiungi ad Apple Calendar
          </a>
        )}
        <button onClick={() => void copyFeed()} className={`${btn} bg-paper-hi text-ink`}>
          {copied === 'ok' ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
          {copied === 'ok' ? 'Indirizzo copiato' : 'Copia l’indirizzo'}
        </button>
      </div>
      {isAndroid && (
        <div className="mt-2.5 rounded-xl border border-vermiglio/25 bg-paper-hi px-3 py-2.5">
          <p className="text-[0.85rem] font-extrabold text-ink">Su Android si fa così, 3 passi:</p>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5 text-[0.85rem] leading-snug text-ink-soft">
            <li>Tocca «Aggiungi a Google Calendar»: l’indirizzo si copia da solo e si apre Google.</li>
            <li>Se si apre l’app invece di Chrome, torna in Chrome, tocca ⋮ e attiva «Sito desktop».</li>
            <li>Incolla l’indirizzo nella casella e tocca «Aggiungi calendario».</li>
          </ol>
          {copied === 'ok' && (
            <p className="mt-2 text-[0.85rem] font-bold text-vermiglio">
              Indirizzo copiato: ora incollalo in Google e tocca «Aggiungi calendario».
            </p>
          )}
        </div>
      )}
      <p className="mt-2.5 text-[0.78rem] leading-snug text-ink-faint">
        Se non si apre niente, copia l’indirizzo e incollalo nel tuo calendario alla voce
        «Aggiungi calendario da URL»:
        <span className="mt-1 block font-mono text-[0.72rem] break-all text-ink-soft">{feed}</span>
      </p>
      <details className="mt-2.5 rounded-xl border border-ink/10 bg-paper-hi px-3 py-2">
        <summary className="flex min-h-11 cursor-pointer items-center text-[0.85rem] font-extrabold text-ink">
          Non lo vedi nell’app?
        </summary>
        <ol className="list-decimal space-y-1.5 pb-1.5 pl-5 text-[0.82rem] leading-snug text-ink-soft">
          <li>Apri l’app Google Calendar, tocca ☰ poi Impostazioni.</li>
          <li>Sotto il tuo account tocca YammIT! e attiva Sincronizza e Mostra.</li>
          <li>Controlla che nell’app ci sia lo stesso account Google del browser.</li>
          <li>L’app Calendario Samsung può non mostrare i calendari Google in abbonamento: usa Google Calendar.</li>
        </ol>
      </details>
      {copied === 'fail' && (
        <input
          readOnly
          value={feed}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Indirizzo del calendario da copiare"
          className="mt-2 min-h-11 w-full rounded-xl border border-ink/10 bg-paper-hi px-3 py-2 font-mono text-[0.72rem] text-ink"
        />
      )}
    </div>
  )
}
