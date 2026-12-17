// Editor admin dei post «Novità» su Aggiornamenti: data/ora e testi per
// lingua, salvati in data/changelog.json con un commit.
import { useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import { adminApi, type SaveChangelogEntryResponse } from '../lib/adminApi'
import {
  CHANGELOG_LANGS,
  changelogDateFromInput,
  changelogDateInput,
  type ChangelogEntry,
} from '../lib/changelog'
import { LANG_LABELS, type Lang } from '../lib/i18n'
import { btnGhost, btnPrimary, Field, inputCls, Modal, Notice } from './AdminUi'

type LangMap = Record<Lang, string>

function mapOf(source: Partial<Record<Lang, string>>): LangMap {
  return {
    it: source.it || '',
    en: source.en || '',
    es: source.es || '',
    pt: source.pt || '',
  }
}

export function ChangelogPostModal({
  entry,
  onClose,
  onSaved,
}: {
  entry: ChangelogEntry
  onClose: () => void
  onSaved: (res: SaveChangelogEntryResponse) => void
}) {
  const [date, setDate] = useState(() => changelogDateInput(entry.date))
  const [lang, setLang] = useState<Lang>('it')
  const [title, setTitle] = useState<LangMap>(() => mapOf(entry.title))
  const [text, setText] = useState<LangMap>(() => mapOf(entry.text))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const iso = changelogDateFromInput(date)
    if (!iso) {
      setError('Data e ora del post non valide.')
      return
    }
    if (!title.it.trim() || !text.it.trim()) {
      setLang('it')
      setError('Titolo e testo in italiano sono obbligatori.')
      return
    }
    setSaving(true)
    try {
      const res = await adminApi<SaveChangelogEntryResponse>('save-changelog-entry', {
        original: { date: entry.date, titleIt: entry.title.it || '' },
        entry: { date: iso, title, text },
      })
      onSaved(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Salvataggio non riuscito.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Modifica post" onClose={() => !saving && onClose()} wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Data e ora (ora italiana)" hint="L'ordine della timeline segue questa data.">
          <input
            type="datetime-local"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputCls}
          />
        </Field>

        <div>
          <span className="mb-1 block text-[0.68rem] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
            Lingua del post
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lingua del post">
            {CHANGELOG_LANGS.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`min-h-10 border-2 px-3 py-1.5 text-[0.72rem] font-extrabold tracking-[0.04em] uppercase transition ${
                  lang === code
                    ? 'border-ink bg-limone text-ink'
                    : 'border-ink/25 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                }`}
              >
                {LANG_LABELS[code]}
                {code === 'it' ? ' *' : ''}
                {code !== 'it' && !title[code].trim() && !text[code].trim() ? ' · vuoto' : ''}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[0.72rem] leading-snug text-ink-faint">
            L&apos;italiano è obbligatorio. Le altre lingue, se vuote, mostrano il testo italiano.
          </p>
        </div>

        <Field label={`Titolo · ${LANG_LABELS[lang]}`}>
          <input
            type="text"
            required={lang === 'it'}
            maxLength={220}
            value={title[lang]}
            onChange={(e) => setTitle((prev) => ({ ...prev, [lang]: e.target.value }))}
            className={inputCls}
          />
        </Field>

        <Field label={`Testo · ${LANG_LABELS[lang]}`}>
          <textarea
            required={lang === 'it'}
            rows={5}
            maxLength={1600}
            value={text[lang]}
            onChange={(e) => setText((prev) => ({ ...prev, [lang]: e.target.value }))}
            className={`${inputCls} resize-y leading-relaxed`}
          />
        </Field>

        {error && <Notice kind="error">{error}</Notice>}

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose} className={btnGhost}>
            Annulla
          </button>
          <button type="submit" disabled={saving} className={btnPrimary}>
            <Save size={15} aria-hidden />
            {saving ? 'Salvo…' : 'Salva post'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
