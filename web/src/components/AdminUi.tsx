// Pezzi di interfaccia condivisi dall'ufficio (CSV, fonti, sicurezza) e
// dalle azioni admin sulle pagine pubbliche, come il post Instagram.

import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, ExternalLink, X } from 'lucide-react'
import type { CommitInfo } from '../lib/adminApi'

export const inputCls =
  'w-full border border-ink/15 bg-paper px-3 py-2.5 text-base text-ink outline-none placeholder:text-ink-faint focus:bg-paper-hi focus:ring-2 focus:ring-vermiglio sm:py-2 sm:text-sm'
export const btnPrimary =
  'stamp-btn tap inline-flex min-h-11 items-center justify-center gap-2 bg-vermiglio px-4 py-2.5 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-paper-hi disabled:cursor-not-allowed disabled:opacity-50'
export const btnGhost =
  'tap inline-flex min-h-11 items-center justify-center gap-2 border-2 border-ink bg-paper-hi px-3 py-2 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-ink transition hover:bg-limone/40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio disabled:cursor-not-allowed disabled:opacity-50'
export const btnDanger =
  'tap inline-flex min-h-11 items-center justify-center gap-2 border-2 border-vermiglio bg-paper-hi px-3 py-2 text-[0.72rem] font-bold tracking-[0.04em] uppercase text-vermiglio transition hover:bg-vermiglio hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio disabled:cursor-not-allowed disabled:opacity-50'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[0.72rem] leading-snug text-ink-faint">{hint}</span>}
    </label>
  )
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      /* Un modale sopra un altro (es. post Instagram aperto dalla scheda
         evento) chiude solo sé stesso. */
      event.stopImmediatePropagation()
      onClose()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-ink/60 p-2 backdrop-blur-[2px] sm:p-6">
      <button type="button" aria-label="Chiudi" onClick={onClose} className="fixed inset-0 cursor-default" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`ink-box relative my-2 w-full bg-paper-hi p-4 sm:my-6 sm:p-6 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-display text-[1.6rem] leading-none font-black text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-ink bg-paper-hi text-ink"
          >
            <X size={20} strokeWidth={2.6} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function CommitLine({ commit }: { commit: CommitInfo | null }) {
  if (!commit) return null
  return (
    <p className="text-[0.78rem] leading-snug text-ink-soft">
      {commit.local ? (
        <>Salvato sui file locali di sviluppo{commit.files ? ` (${commit.files.join(', ')})` : ''}.</>
      ) : commit.commitUrl ? (
        <>
          Commit{' '}
          <a
            href={commit.commitUrl}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-vermiglio underline underline-offset-2"
          >
            {String(commit.commitSha || '').slice(0, 7)}
            <ExternalLink size={12} className="ml-0.5 inline" aria-hidden />
          </a>{' '}
          su {commit.branch || 'main'}.
        </>
      ) : (
        'Salvato.'
      )}
    </p>
  )
}

export function Notice({ kind, children }: { kind: 'error' | 'ok' | 'warn'; children: ReactNode }) {
  const cls =
    kind === 'error'
      ? 'border-vermiglio/50 bg-vermiglio/10 text-ink'
      : kind === 'warn'
        ? 'border-ink/20 bg-paper text-ink'
        : 'border-ottanio/40 bg-ottanio/10 text-ink'
  const Icon = kind === 'error' ? AlertTriangle : kind === 'ok' ? CheckCircle2 : AlertTriangle
  return (
    <div className={`flex items-start gap-2 border p-3 text-[0.82rem] leading-snug ${cls}`}>
      <Icon
        size={16}
        className={`mt-0.5 shrink-0 ${kind === 'error' ? 'text-vermiglio' : kind === 'ok' ? 'text-ottanio' : 'text-ink-soft'}`}
        aria-hidden
      />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
