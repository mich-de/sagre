import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/** Pannello globale accessibile: portal sopra testata e menu, Escape e tocco
 *  sullo sfondo chiudono, il corpo non scorre sotto e il focus resta nel dialog. */
export function ActionDialog({
  open,
  onClose,
  labelledBy,
  closeLabel,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean
  onClose: () => void
  labelledBy: string
  closeLabel: string
  children: ReactNode
  maxWidth?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus({ preventScroll: true })

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey, true)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey, true)
      previousFocus.current?.focus?.({ preventScroll: true })
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      data-no-translate
      className="no-print fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-ink/65 p-2 backdrop-blur-[2px] sm:p-6"
    >
      <button
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
        className="fixed inset-0 h-full w-full cursor-default"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`animate-sheet-up relative my-2 w-full ${maxWidth} border-2 border-ink bg-paper-hi shadow-[6px_6px_0_#1b2340] outline-none sm:my-6`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute top-3 right-3 z-10 flex h-10 w-10 items-center justify-center border-2 border-ink bg-paper-hi text-ink shadow-[2px_2px_0_#1b2340] transition hover:-translate-y-px hover:bg-limone focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-vermiglio active:translate-x-px active:translate-y-px active:shadow-none"
        >
          <X size={20} strokeWidth={2.6} aria-hidden />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  )
}
