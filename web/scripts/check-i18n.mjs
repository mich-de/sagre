import { readFileSync } from 'node:fs'

const source = ['translations.ts','translations-extra.ts','translations-pages.ts','translations-corrections.ts'].map(f=>readFileSync(new URL('../src/lib/'+f, import.meta.url),'utf8')).join('\n')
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

// Segnaposto: le voci esatte non devono contenere $1/{1} (finirebbero in
// pagina tali e quali) e i pattern in i18n.ts devono sostituire davvero
// i $n dei template (bug «From $1 to $2» / «ON NOW · UNTIL $1»).
for (const [, key, en, es, pt] of entries) {
  for (const [lang, value] of [['en', en], ['es', es], ['pt', pt]]) {
    if (/\$\d+|\{\d+\}/.test(JSON.parse(value))) throw new Error(`Segnaposto non sostituito in traduzione ${lang} per: ${JSON.parse(key)}`)
  }
}
const i18nSource = readFileSync(new URL('../src/lib/i18n.ts', import.meta.url), 'utf8')
if (!i18nSource.includes('replace(/\\$(\\d+)|\\{(\\d+)\\}/g')) {
  throw new Error('i18n.ts: la sostituzione dei segnaposto $n/{n} nei pattern manca o è cambiata')
}
const patternTemplates = [...i18nSource.matchAll(/P\(\/.+?\/[a-z]*,\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\s*,\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\s*,\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\)/g)]
if (patternTemplates.length < 50) throw new Error(`Pattern i18n non riconosciuti dal controllo: ${patternTemplates.length}`)
for (const [, ...templates] of patternTemplates) {
  for (const template of templates) {
    for (const [, index] of template.matchAll(/\$(\d+)|\{(\d+)\}/g)) {
      if (Number(index) < 1 || Number(index) > 9) throw new Error(`Segnaposto i18n fuori intervallo: ${template}`)
    }
  }
}
console.log(`segnaposti i18n OK: ${patternTemplates.length} pattern con sostituzione $n attiva`)

// Contenuti evento: copertura traduzioni lingua/mese sugli eventi futuri.
import { existsSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const dataDir = new URL('../data/', import.meta.url)
const csvFiles = readdirSync(dataDir).filter(f=>/^eventi-\d{4}-\d{2}\.csv$/.test(f))
// Parser CSV minimo con virgolette, separatore ;
function parseCsv(text){text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else q=false}else field+=c}else if(c==='"')q=true;else if(c===';'){row.push(field);field=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);field='';if(row.some(f=>f!==''))rows.push(row);row=[]}else field+=c}row.push(field);if(row.some(f=>f!==''))rows.push(row);return rows}
const events=[]
for(const f of csvFiles){const rows=parseCsv(readFileSync(new URL(f,dataDir),'utf8'));const head=rows[0];for(const r of rows.slice(1)){const o=Object.fromEntries(head.map((h,i)=>[h,r[i]??'']));if(o.visibile&&o.visibile.toLowerCase()!=='si')continue;events.push(o)}}
const now=new Date()
const future=events.filter(e=>new Date(e.fine||e.inizio)>=new Date(now.getTime()-864e5))
for(const lang of ['en','es','pt']){
  const dir=new URL(`i18n/${lang}/`,dataDir)
  const covered=new Set()
  if(existsSync(dir)) for(const f of readdirSync(dir).filter(f=>/^\d{4}-\d{2}\.json$/.test(f))){
    const store=JSON.parse(readFileSync(new URL(f,dir),'utf8'))
    for(const [key,entry] of Object.entries(store.events||{})) if(entry.translation?.title&&entry.translation?.description) covered.add(key+'|'+entry.sourceHash)
  }
  let ok=0
  for(const e of future){
    const hash=createHash('sha256').update(`${e.titolo}\n${e.descrizione||''}\n${e.luogo||''}`).digest('hex').slice(0,16)
    if(covered.has(`${e.id}|${e.inizio}|${hash}`)) ok++; else console.log(`  manca ${lang}: ${e.id}|${e.inizio} ${e.titolo}`)
  }
  console.log(`contenuti ${lang.toUpperCase()}: ${ok}/${future.length} eventi in corso/futuri tradotti`)
  if(ok<future.length) throw new Error(`Traduzioni contenuti ${lang} incomplete: ${ok}/${future.length} futuri. Esegui scripts/translate-events.py`)
}
