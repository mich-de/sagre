import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LanguageContext } from '../hooks/useLanguage'
import {
  applyMeta, detectLang, setActiveLang, syncLangUrl, translatePhrase, type Lang,
} from '../lib/i18n'

const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'] as const
const originalText = new WeakMap<Text, string>()
const originalAttrs = new WeakMap<Element, Map<string, string>>()

function skipped(node: Node): boolean {
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  return Boolean(el?.closest('script, style, [data-no-translate], [translate="no"]'))
}

function translateTree(root: ParentNode, lang: Lang) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node: Node | null
  while ((node = walker.nextNode())) {
    const text = node as Text
    if (skipped(text)) continue
    if (!originalText.has(text)) originalText.set(text, text.data)
    const original = originalText.get(text) || ''
    const trimmed = original.trim()
    if (!trimmed) continue
    const translated = translatePhrase(trimmed, lang)
    const next = original.replace(trimmed, translated)
    if (text.data !== next) text.data = next
  }
  root.querySelectorAll?.('*').forEach((el) => {
    if (skipped(el)) return
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr)
      if (!value) continue
      let map = originalAttrs.get(el)
      if (!map) { map = new Map(); originalAttrs.set(el, map) }
      if (!map.has(attr)) map.set(attr, value)
      const next = translatePhrase(map.get(attr) || value, lang)
      if (value !== next) el.setAttribute(attr, next)
    }
  })
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const detected = detectLang()
    setActiveLang(detected, false)
    return detected
  })
  const applying = useRef(false)

  const setLang = useCallback((next: Lang) => {
    setActiveLang(next)
    syncLangUrl(next)
    setLangState(next)
  }, [])

  useEffect(() => {
    setActiveLang(lang, false)
    applyMeta(lang)
    if (lang === 'it') return
    const run = () => {
      if (applying.current) return
      applying.current = true
      try { translateTree(document.body, lang) } finally { applying.current = false }
    }
    run()
    const observer = new MutationObserver((mutations) => {
      if (applying.current) return
      // React può riusare nodi già tradotti: se il testo cambia, il nuovo
      // originale va riletto, altrimenti resta la vecchia traduzione.
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') originalText.delete(mutation.target as Text)
        if (mutation.type === 'attributes' && mutation.attributeName) {
          originalAttrs.get(mutation.target as Element)?.delete(mutation.attributeName)
        }
      }
      run()
    })
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: [...ATTRS],
    })
    return () => observer.disconnect()
  }, [lang])

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang])
  // key=lang: date, calendario e testi generati si ricalcolano nella locale.
  return (
    <LanguageContext.Provider value={value}>
      <div key={lang}>{children}</div>
    </LanguageContext.Provider>
  )
}
