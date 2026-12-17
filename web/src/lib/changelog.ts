// Post «Novità» del cartellone: struttura di data/changelog.json e
// conversioni per l'editor admin (data/ora italiane ↔ ISO).
import type { Lang } from './i18n'
import { isoToRomeInput, romeInputToIso } from './romeTime'

export const CHANGELOG_LANGS: Lang[] = ['it', 'en', 'es', 'pt']

export interface ChangelogEntry {
  date: string
  type: 'novita'
  title: Partial<Record<Lang, string>>
  text: Partial<Record<Lang, string>>
}

/** ISO del changelog → valore per <input type="datetime-local"> (ora italiana). */
export function changelogDateInput(iso: string): string {
  const { date, time } = isoToRomeInput(iso)
  if (!date) return ''
  return `${date}T${time || '00:00'}`
}

/** Valore di <input type="datetime-local"> → ISO UTC da salvare nel changelog. */
export function changelogDateFromInput(value: string): string {
  const m = String(value || '').trim().match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/)
  if (!m) return ''
  const iso = romeInputToIso(m[1], m[2])
  return iso.includes('T') ? iso : ''
}
