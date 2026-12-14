import { readFileSync } from 'node:fs'

const source = ['translations.ts','translations-extra.ts','translations-pages.ts'].map(f=>readFileSync(new URL('../src/lib/'+f, import.meta.url),'utf8')).join('\n')
const entries = [...source.matchAll(/^\s{2}("(?:[^"\\]|\\.)*"):\s*\{\s*en:\s*("(?:[^"\\]|\\.)*"),\s*es:\s*("(?:[^"\\]|\\.)*"),\s*pt:\s*("(?:[^"\\]|\\.)*")\s*\},?$/gm)]
if (entries.length < 100) throw new Error(`Dizionario i18n troppo piccolo: ${entries.length} voci`)
const seen = new Set()
for (const [, key, en, es, pt] of entries) {
  const italian = JSON.parse(key)
  if (seen.has(italian)) throw new Error(`Chiave i18n duplicata: ${italian}`)
  seen.add(italian)
  for (const [lang, value] of [['en', en], ['es', es], ['pt', pt]]) {
    if (!JSON.parse(value).trim()) throw new Error(`Traduzione ${lang} vuota per: ${italian}`)
  }
}
console.log(`i18n OK: ${entries.length} voci complete in EN/ES/PT`)
