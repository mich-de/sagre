import { ChevronLeft, ChevronRight } from 'lucide-react'

/** Comandi per sfogliare l'elenco a pagina: Precedente/Successiva e il
 *  conto degli eventi mostrati, senza indici enormi nel DOM. */
export function ListPagination({
  page,
  totalPages,
  total,
  pageSize,
  onChange,
}: {
  page: number
  totalPages: number
  total: number
  pageSize: number
  onChange: (page: number) => void
}) {
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav
      aria-label="Pagine dell'elenco"
      className="no-print mt-6 flex items-center justify-between gap-2 border-t-2 border-ink/15 pt-4"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className="stamp-btn tap flex min-h-11 shrink-0 items-center gap-1 bg-paper-hi px-3 py-2 text-[0.85rem] font-extrabold text-ink disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronLeft size={16} aria-hidden />
        Precedente
      </button>
      <span className="flex min-w-0 flex-col items-center text-center text-[0.82rem] leading-tight font-bold text-ink-soft">
        <span>
          Pagina <strong className="font-display text-[1.05rem] font-black text-ink">{page}</strong> di {totalPages}
        </span>
        <span className="text-ink-faint">
          eventi {from}–{to} di {total}
        </span>
      </span>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="stamp-btn tap flex min-h-11 shrink-0 items-center gap-1 bg-paper-hi px-3 py-2 text-[0.85rem] font-extrabold text-ink disabled:cursor-not-allowed disabled:opacity-35"
      >
        Successiva
        <ChevronRight size={16} aria-hidden />
      </button>
    </nav>
  )
}
