import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Megaphone, Sparkles, RefreshCw, Pencil } from 'lucide-react'
import { useCalendarEvents } from '../hooks/useCalendarEvents'
import { useEventExtras } from '../hooks/useEventExtras'
import { currentLang, currentLocale } from '../lib/i18n'
import { localizedLocation, localizedTitle } from '../lib/eventI18n'
import { resolvePoster } from '../lib/postersPure'
import { PosterImg } from '../components/PosterImg'
import { StandardPoster } from '../components/StandardPoster'
import { ListPagination } from '../components/ListPagination'
import { LIST_PAGE_SIZE } from '../lib/filters'
import { AiAutoBadge } from '../components/AiAutoBadge'
import { eventSlug } from '../lib/eventUrl'
import { changelogUrl } from '../lib/dataSource'
import { isOver } from '../lib/dates'
import { useAdminSession } from '../hooks/useAdminSession'
import { adminCompactBtn, AdminEventPostActions } from '../components/AdminPostActions'
import { ChangelogPostModal } from '../components/ChangelogPostModal'
import { CommitLine, Notice } from '../components/AdminUi'
import type { ChangelogEntry } from '../lib/changelog'
import type { SaveChangelogEntryResponse, CommitInfo } from '../lib/adminApi'
import type { CalendarEvent } from '../lib/googleCalendar'

type Item =
  | { kind: 'novita'; date: Date; entry: ChangelogEntry }
  | { kind: 'nuovo' | 'aggiornato'; date: Date; event: CalendarEvent }

/** Ultimi aggiornamenti: cosa è cambiato sul cartellone, in ordine
 *  cronologico decrescente. Nuovi eventi e schede aggiornate vengono dai
 *  campi creato/aggiornato/auto_ai dei CSV; le novità del sito stanno in
 *  data/changelog.json, un file semplice da curare a mano. */
export function Aggiornamenti() {
  const { events, loading, error } = useCalendarEvents()
  const { extrasOf } = useEventExtras()
  const isAdmin = useAdminSession()
  const [changelog, setChangelog] = useState<ChangelogEntry[]>([])
  const [editingPost, setEditingPost] = useState<ChangelogEntry | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string; commit?: CommitInfo | null } | null>(
    null,
  )
  const lang = currentLang()
  const [params, setParams] = useSearchParams()
  const listRef = useRef<HTMLOListElement | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      for (const url of changelogUrl()) {
        try {
          const res = await fetch(url)
          if (!res.ok) continue
          const data = (await res.json()) as ChangelogEntry[]
          if (!cancelled && Array.isArray(data)) setChangelog(data)
          return
        } catch {
          /* prova la copia locale */
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const items = useMemo<Item[]>(() => {
    const fromEvents: Item[] = events
      /* Storico sì in archivio, no tra gli aggiornamenti: un evento già
         finito (es. date passate appena importate) non è una novità utile.
         Restano solo in corso e futuri, come nel cartellone pubblico. */
      .filter((event) => !isOver(event))
      .map((event) => {
        const created = event.created ? new Date(event.created) : null
        const updated = event.updated ? new Date(event.updated) : null
        const auto = event.autoAi ? new Date(event.autoAi) : null
        const date = auto && updated ? (auto > updated ? auto : updated) : updated || created
        if (!date || Number.isNaN(date.getTime())) return null
        const isNew = !created || !updated || updated.getTime() - created.getTime() < 3_600_000
        return { kind: isNew ? ('nuovo' as const) : ('aggiornato' as const), date, event }
      })
      .filter((x): x is Extract<Item, { event: CalendarEvent }> => Boolean(x))
    const fromChangelog: Item[] = changelog.map((entry) => ({
      kind: 'novita' as const,
      date: new Date(entry.date),
      entry,
    }))
    return [...fromEvents, ...fromChangelog]
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 80)
  }, [events, changelog])

  const dayLabel = (d: Date) =>
    d.toLocaleDateString(currentLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const timeLabel = (d: Date) =>
    d.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })

  /* Timeline a pagine: 24 voci per volta, la pagina sta nell'indirizzo. */
  const rawPage = Number(params.get('pagina'))
  const page = Number.isInteger(rawPage) && rawPage > 1 ? Math.floor(rawPage) : 1
  const totalPages = Math.max(1, Math.ceil(items.length / LIST_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * LIST_PAGE_SIZE
    return items.slice(start, start + LIST_PAGE_SIZE)
  }, [items, safePage])

  useEffect(() => {
    if (loading || items.length === 0) return
    if (page > totalPages) {
      const next = new URLSearchParams(params)
      if (totalPages > 1) next.set('pagina', String(totalPages))
      else next.delete('pagina')
      setParams(next, { replace: true })
    }
  }, [loading, items.length, page, totalPages, params, setParams])

  const goToPage = (nextPage: number) => {
    const next = new URLSearchParams(params)
    if (nextPage > 1) next.set('pagina', String(nextPage))
    else next.delete('pagina')
    setParams(next)
    window.requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  function handlePostSaved(res: SaveChangelogEntryResponse) {
    setChangelog(res.entries)
    setEditingPost(null)
    setNotice({
      kind: 'ok',
      text: res.unchanged ? 'Nessuna modifica al post.' : `Post aggiornato: ${res.entry.title.it || 'Novità'}.`,
      commit: res.commit,
    })
  }

  let lastDay = ''

  return (
    <main className="page-x mx-auto max-w-3xl pb-[max(4rem,env(safe-area-inset-bottom))]">
      <section className="animate-ink-rise pt-8 pb-6 sm:pt-12">
        <p className="eyebrow">Il cartellone, giorno per giorno</p>
        <h1 className="mt-2 font-display text-[2.6rem] leading-[1.02] font-black tracking-tight text-ink sm:text-[3.8rem]">
          Ultimi <span className="italic text-vermiglio">aggiornamenti</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
          Nuovi eventi aggiunti, schede aggiornate e novità del sito e dell’app, dal più recente.
        </p>
      </section>

      {notice && (
        <div className="mb-4">
          <Notice kind={notice.kind}>
            <p className="font-semibold">{notice.text}</p>
            <CommitLine commit={notice.commit || null} />
          </Notice>
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center font-display text-xl font-bold">Un attimo…</p>
      ) : error ? (
        <p className="border border-vermiglio/30 bg-vermiglio/10 p-4 text-sm text-ink">{error}</p>
      ) : (
        <>
        <ol ref={listRef} className="relative scroll-mt-24 border-l-2 border-ink/20 pl-5 sm:pl-7">
          {pagedItems.map((item, index) => {
            const day = dayLabel(item.date)
            const showDay = day !== lastDay
            lastDay = day
            return (
              <li key={`${safePage}-${index}`} className="relative pb-6">
                {showDay && (
                  <h2 className="eyebrow -ml-5 mb-3 bg-paper py-1 pl-5 capitalize sm:-ml-7 sm:pl-7">
                    {day}
                  </h2>
                )}
                <span
                  className="absolute top-1.5 -left-[1.72rem] h-3 w-3 rotate-45 border-2 border-ink bg-limone sm:-left-[2.22rem]"
                  aria-hidden
                />
                {item.kind === 'novita' ? (
                  <article className="border-2 border-ink bg-paper-hi p-4 shadow-[4px_4px_0_#1b2340]">
                    <p className="flex flex-wrap items-center gap-2 text-[0.72rem] font-extrabold tracking-[0.12em] text-vermiglio uppercase">
                      <Megaphone size={13} aria-hidden /> Novità
                      <span className="font-bold text-ink-faint normal-case">{timeLabel(item.date)}</span>
                    </p>
                    <h3 className="mt-1.5 font-display text-xl leading-snug font-black text-ink" data-no-translate>
                      {item.entry.title[lang] || item.entry.title.it}
                    </h3>
                    <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-soft" data-no-translate>
                      {item.entry.text[lang] || item.entry.text.it}
                    </p>
                    {isAdmin && (
                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-ink/10 pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setNotice(null)
                            setEditingPost(item.entry)
                          }}
                          className={adminCompactBtn}
                          aria-label={`Modifica post: ${item.entry.title.it || 'Novità'}`}
                        >
                          <Pencil size={13} aria-hidden />
                          Modifica post
                        </button>
                      </div>
                    )}
                  </article>
                ) : (
                  <div>
                  <Link
                    to={`/evento/${eventSlug(item.event)}?vista=list`}
                    className="group flex gap-3.5 border border-ink/25 bg-paper-hi/70 p-3 transition hover:border-ink hover:bg-paper-hi sm:gap-4 sm:p-4"
                  >
                    {resolvePoster(item.event, extrasOf(item.event.id)) ? (
                      <span className="poster-pin aspect-[3/4] w-14 shrink-0 self-start sm:w-16">
                        <PosterImg
                          src={resolvePoster(item.event, extrasOf(item.event.id)) as string}
                          fallback={item.event.photoUrl}
                          fallbackNode={<StandardPoster title={localizedTitle(item.event)} compact className="h-full w-full" />}
                          alt=""
                          className="h-full w-full bg-paper-2 object-contain"
                        />
                      </span>
                    ) : (
                      <span className="poster-pin aspect-[3/4] w-14 shrink-0 self-start sm:w-16">
                        <StandardPoster title={localizedTitle(item.event)} compact className="h-full w-full" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-[0.72rem] font-extrabold tracking-[0.12em] uppercase">
                        <span className={item.kind === 'nuovo' ? 'text-ottanio' : 'text-vermiglio'}>
                          {item.kind === 'nuovo' ? (
                            <span className="inline-flex items-center gap-1"><Sparkles size={12} aria-hidden /> Nuovo evento</span>
                          ) : (
                            <span className="inline-flex items-center gap-1"><RefreshCw size={12} aria-hidden /> Aggiornato</span>
                          )}
                        </span>
                        <AiAutoBadge autoAi={item.event.autoAi} />
                        <span className="font-bold text-ink-faint normal-case">{timeLabel(item.date)}</span>
                      </span>
                      <span className="mt-1 block font-display text-[1.08rem] leading-snug font-bold text-ink group-hover:underline group-hover:decoration-limone group-hover:decoration-[3px] group-hover:underline-offset-4" data-no-translate>
                        {localizedTitle(item.event)}
                      </span>
                      <span className="mt-0.5 block text-[0.88rem] text-ink-soft">
                        {new Date(item.event.start).toLocaleDateString(currentLocale(), {
                          weekday: 'short', day: 'numeric', month: 'short',
                        })}
                        {item.event.location ? (
                          <> · <span data-no-translate>{localizedLocation(item.event)}</span></>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                  {isAdmin && (
                    <div className="mt-2">
                      <AdminEventPostActions
                        event={item.event}
                        poster={resolvePoster(item.event, extrasOf(item.event.id))}
                        className="justify-end"
                      />
                    </div>
                  )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
        {totalPages > 1 && (
          <ListPagination
            page={safePage}
            totalPages={totalPages}
            total={items.length}
            pageSize={LIST_PAGE_SIZE}
            onChange={goToPage}
          />
        )}
        </>
      )}

      {isAdmin && editingPost && (
        <ChangelogPostModal
          entry={editingPost}
          onClose={() => setEditingPost(null)}
          onSaved={handlePostSaved}
        />
      )}
    </main>
  )
}
